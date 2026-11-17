const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { validateSizeChart, recommendSizeFromChart, REFERENCE_SIZE_CHART } = require('../src/plugins/multivendor/size-chart');
const { WorkshopSizeChartService } = require('../src/plugins/multivendor/services/workshop-size-chart.service');
const { AdminWorkshopSizeChartResolver, ShopWorkshopSizeChartResolver } = require('../src/plugins/multivendor/api/workshop-size-chart.resolver');

test('valida, normaliza y ordena la tabla de tallas (ECOMM-73)', () => {
    assert.deepEqual(validateSizeChart([{ size: '39', lengthMm: 252 }, { size: ' 38,5 ', lengthMm: 248 }, { size: '38', lengthMm: 245 }]).value,
        [{ size: '38', lengthMm: 245 }, { size: '38.5', lengthMm: 248 }, { size: '39', lengthMm: 252 }]);
    assert.match(validateSizeChart([]).error, /al menos un número/);
    for (const [entries, reason] of [
        [[{ size: 'M', lengthMm: 240 }], /no es un número/],
        [[{ size: '38.3', lengthMm: 240 }], /no es un número/],
        [[{ size: '38', lengthMm: 240 }, { size: '38', lengthMm: 245 }], /repetido/],
        [[{ size: '38', lengthMm: 24.5 }], /entre 8 y 35 cm/],
        [[{ size: '38', lengthMm: 40 }], /entre 8 y 35 cm/],
        [[{ size: '38', lengthMm: 245 }, { size: '39', lengthMm: 245 }], /debe medir más que el 38/],
        [Array.from({ length: 41 }, (_, i) => ({ size: String(10 + i), lengthMm: 100 + i })), /hasta 40/],
    ]) assert.match(validateSizeChart(entries).error, reason, JSON.stringify(entries).slice(0, 60));
});

test('la tabla de referencia va del 20 al 45, es válida y crece con el número', () => {
    assert.equal(REFERENCE_SIZE_CHART.length, 26);
    assert.deepEqual([REFERENCE_SIZE_CHART[0], REFERENCE_SIZE_CHART.at(-1)], [{ size: '20', lengthMm: 123 }, { size: '45', lengthMm: 285 }]);
    assert.deepEqual(REFERENCE_SIZE_CHART.find(entry => entry.size === '38'), { size: '38', lengthMm: 240 });
    assert.deepEqual(validateSizeChart(REFERENCE_SIZE_CHART).value, [...REFERENCE_SIZE_CHART]);
});

test('recomienda el menor número cuyo largo alcanza el pie medido', () => {
    const chart = [{ size: '39', lengthMm: 252 }, { size: '38', lengthMm: 245 }, { size: '40', lengthMm: 258 }];
    assert.equal(recommendSizeFromChart(chart, 240), '38');
    assert.equal(recommendSizeFromChart(chart, 245), '38');
    assert.equal(recommendSizeFromChart(chart, 246), '39');
    assert.equal(recommendSizeFromChart(chart, 270), null);
    assert.equal(recommendSizeFromChart([], 240), null);
});

function makeService({ permissions = ['UpdateSeller'], row = null, profile = { id: 5, channel: { id: 6 } }, queries = {} } = {}) {
    const saved = [];
    const removed = [];
    const repos = {
        SellerProfile: { findOne: async ({ where }) => (String(where.channel.id) === '6' ? profile : null), query: async sql => (sql.includes('product_option') ? queries.options ?? [] : queries.charts ?? []) },
        WorkshopSizeChart: { findOne: async () => row, create: value => value, save: async value => { saved.push(value); row = value; return value; }, remove: async value => { removed.push(value); row = null; } },
    };
    const connection = { getRepository: (_ctx, entity) => repos[entity.name] };
    const ctx = { channelId: 6, userHasAllPermissions: perms => perms.every(perm => permissions.includes(perm)) };
    return { service: new WorkshopSizeChartService(connection), saved, removed, ctx };
}

test('sin tabla propia el almacén parte de la referencia; guarda la suya y puede restablecerla', async () => {
    const { service, saved, removed, ctx } = makeService({ queries: { options: [{ name: '40' }, { name: '38' }, { name: 'Pequeno_21_26' }, { name: '38,5' }] } });
    assert.deepEqual(await service.current(ctx), { sizes: [...REFERENCE_SIZE_CHART], productSizes: ['38', '38.5', '40'], configured: false });
    const result = await service.update(ctx, [{ size: '39', lengthMm: 252 }, { size: '38', lengthMm: 245 }]);
    assert.deepEqual(saved[0].sizes, [{ size: '38', lengthMm: 245 }, { size: '39', lengthMm: 252 }]);
    assert.deepEqual(saved[0].sellerProfile, { id: 5 });
    assert.equal(result.configured, true);
    const reset = await service.reset(ctx);
    assert.equal(removed.length, 1);
    assert.equal(reset.configured, false);
    assert.equal(reset.sizes.length, REFERENCE_SIZE_CHART.length);
});

test('rechaza tablas inválidas y usuarios sin UpdateSeller', async () => {
    const invalid = makeService();
    await assert.rejects(invalid.service.update(invalid.ctx, [{ size: '38', lengthMm: 250 }, { size: '39', lengthMm: 240 }]), /debe medir más/);
    assert.equal(invalid.saved.length, 0);
    const staff = makeService({ permissions: ['ReadProduct'] });
    await assert.rejects(staff.service.current(staff.ctx));
    await assert.rejects(staff.service.update(staff.ctx, [{ size: '38', lengthMm: 240 }]));
    await assert.rejects(staff.service.reset(staff.ctx));
});

test('la tienda recibe las tablas en una consulta; sin tabla propia, la de referencia marcada como tal', async () => {
    const { service } = makeService({ queries: { charts: [{ productId: 7, name: 'Nike', sizes: JSON.stringify([{ size: '38', lengthMm: 245 }]) }, { productId: 8, name: 'Roto', sizes: '{x' }, { productId: 9, name: 'Sin tabla', sizes: null }] } });
    const charts = await service.forProducts({ channelId: 1 }, ['7', '8', '9', 'x']);
    assert.deepEqual(charts[0], { productId: '7', workshopName: 'Nike', sizes: [{ size: '38', lengthMm: 245 }], isReference: false });
    for (const chart of charts.slice(1)) {
        assert.equal(chart.isReference, true);
        assert.deepEqual(chart.sizes, [...REFERENCE_SIZE_CHART]);
    }
    assert.deepEqual(await service.forProducts({ channelId: 1 }, ['x']), []);
});

test('permisos: el almacén edita con UpdateSeller y la consulta de la tienda es pública', () => {
    for (const name of ['currentWorkshopSizeChart', 'updateCurrentWorkshopSizeChart', 'resetCurrentWorkshopSizeChart']) assert.deepEqual(Reflect.getMetadata('__permissions__', AdminWorkshopSizeChartResolver.prototype[name]), ['UpdateSeller'], name);
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopWorkshopSizeChartResolver.prototype.productSizeCharts), ['Public']);
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopWorkshopSizeChartResolver.prototype.referenceSizeChart), ['Public']);
    assert.equal(new ShopWorkshopSizeChartResolver({}).referenceSizeChart(), REFERENCE_SIZE_CHART);
});
