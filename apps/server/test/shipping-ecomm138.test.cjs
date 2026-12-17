const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/shipping/shipping-rules');
const { BASE_CARRIERS } = require('../src/plugins/shipping/base-carriers');
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');
const { CommunityShipmentService } = require('../src/plugins/shipping/services/community-shipment.service');
const { ShippingCarrier } = require('../src/plugins/shipping/entities/shipping-carrier.entity');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const rate = (zone, includedKg, basePrice, extraKgPrice = 0) => ({ zone, includedKg, basePrice, extraKgPrice, days: '1 día' });

test('ECOMM-138: tipos de transportista, cantones de Tungurahua y libras', () => {
    assert.deepEqual(BASE_CARRIERS.map(carrier => carrier.kind), ['COURIER', 'COURIER', 'COURIER', 'COURIER', 'BUS', 'OWN_DELIVERY']);
    assert.equal(rules.TUNGURAHUA_CANTONS.length, 9);
    assert.equal(rules.tungurahuaCanton('  pillaro '), null, 'el nombre debe ser el del cantón');
    assert.equal(rules.tungurahuaCanton('santiago de pillaro'), 'Santiago de Píllaro');
    assert.equal(rules.tungurahuaCanton('Quito'), null);
    assert.equal(rules.kgToLb(1), 2.2);
    assert.equal(rules.kgToLb(rules.lbToKg(2.35)), 2.35, 'ida y vuelta sin perder los dos decimales');
    assert.equal(rules.lbToKg(44) <= 20, true);
});

test('ECOMM-138: tabla referencial por provincia y detalle de la calculadora', () => {
    const carriers = [{ id: '1', rates: [rate('LOCAL', 2, 250), rate('PROVINCIAL', 2, 300, 90), rate('NACIONAL', 2, 550, 140)] }, { id: '2', rates: [rate('GALAPAGOS', 2, 1400)] }];
    const rows = rules.provinceRateTable(carriers, { province: 'Tungurahua', canton: 'Cevallos' }, 2.2);
    assert.equal(rows.length, 25, 'el cantón de origen y las 24 provincias');
    assert.deepEqual(rows[0], { key: 'local', label: 'Cevallos (mismo cantón)', zone: 'LOCAL', costs: { 1: 250, 2: null } });
    const tungurahua = rows.find(row => row.key === 'tungurahua');
    assert.deepEqual([tungurahua.label, tungurahua.zone, tungurahua.costs[1]], ['Tungurahua', 'PROVINCIAL', 390], '2,2 kg: 300 + 1 kg adicional');
    assert.equal(rows.find(row => row.key === 'galapagos').costs[2], 1400);
    assert.equal(rows.find(row => row.key === 'los rios').label, 'Los Ríos');
    assert.equal(rows.find(row => row.key === 'pichincha').costs[1], 690, 'Pichincha no es vecina de Tungurahua: nacional');
    assert.deepEqual(rules.shippingCostDetail(carriers[0].rates, 'NACIONAL', 4.5), { basePrice: 550, includedKg: 2, extraKg: 3, extraKgPrice: 140, days: '1 día', total: 970 });
    assert.equal(rules.shippingCostDetail(carriers[0].rates, 'GALAPAGOS', 1), null);
});

const carrier = values => Object.assign(new ShippingCarrier(), { active: true, logo: null, ...values });
const base = [
    carrier({ id: 1, channelId: null, kind: 'COURIER', name: 'Servientrega', rates: [rate('PROVINCIAL', 2, 300)] }),
    carrier({ id: 2, channelId: null, kind: 'BUS', name: 'Cooperativa', rates: [rate('PROVINCIAL', 5, 200)] }),
    carrier({ id: 3, channelId: null, kind: 'OWN_DELIVERY', name: 'Entrega propia', rates: [rate('LOCAL', 10, 100)] }),
    carrier({ id: 4, channelId: null, kind: 'COURIER', name: 'Sin servicio', active: false, rates: [rate('LOCAL', 2, 100)] }),
];

test('ECOMM-138: el almacén ofrece los transportistas de la lista que no desactivó, y solo su entrega propia tiene su costo', () => {
    const service = Object.create(MarketplaceShippingService.prototype);
    const own = [
        carrier({ id: 10, channelId: 7, baseCarrierId: 2, kind: 'BUS', active: false, rates: [] }),
        carrier({ id: 11, channelId: 7, baseCarrierId: 3, kind: 'OWN_DELIVERY', active: true, rates: [rate('LOCAL', 10, 50)] }),
        carrier({ id: 12, channelId: 7, baseCarrierId: 1, kind: 'COURIER', active: true, rates: [rate('PROVINCIAL', 2, 1)] }),
        carrier({ id: 13, channelId: 7, baseCarrierId: null, kind: 'COURIER', name: 'Propio anterior', rates: [rate('LOCAL', 2, 1)] }),
    ];
    const effective = service.effective(base, own);
    assert.deepEqual(effective.map(item => [item.id, item.offered, item.customRates]), [[1, true, false], [2, false, false], [3, true, true]], 'sin el inactivo ni el propio anterior');
    assert.equal(effective[0].rates[0].basePrice, 300, 'una operadora siempre cobra la tarifa de la lista');
    assert.equal(effective[2].rates[0].basePrice, 50, 'la entrega propia, la del almacén');
    assert.ok(effective[0] instanceof ShippingCarrier);
});

function adminService({ channelId, superAdmin = true, rows = [...base] }) {
    const saved = [];
    const repo = {
        findOne: async ({ where }) => rows.find(row => Object.entries(where).every(([key, value]) => (value && value._type === 'isNull' ? row[key] == null : String(row[key]) === String(value)))) ?? null,
        find: async () => rows,
        count: async () => rows.length,
        save: async value => { saved.push(value); if (!rows.includes(value)) rows.push(Object.assign(value, { id: value.id ?? 100 + rows.length })); return value; },
        update: async () => ({}),
        delete: async () => ({}),
        remove: async value => value,
        findOneOrFail: async () => rows.at(-1),
    };
    const profile = channelId ? { id: 1, allowsCombinedShipping: false } : null;
    const connection = { getRepository: (_ctx, entity) => entity.name === 'SellerProfile' ? { findOne: async () => profile, save: async value => value } : entity.name === 'Asset' ? { findOne: async () => ({ id: 5, type: 'IMAGE' }) } : repo };
    const service = new MarketplaceShippingService(connection, {}, {}, { rotation: async () => ({ round: 1, members: [] }) });
    const ctx = { channelId: channelId ?? 1, channel: { code: channelId ? 'taller' : '__default_channel__' }, userHasPermissions: () => superAdmin };
    return { service, ctx, saved, rows, profile };
}

test('ECOMM-138: solo el superadministrador agrega o edita transportistas', async () => {
    const input = { name: 'Cooperativa Cevallos', kind: 'BUS', logoAssetId: 5, rates: [rate('PROVINCIAL', 5, 200)] };
    const seller = adminService({ channelId: 7 });
    await assert.rejects(seller.service.saveCarrier(seller.ctx, input), /Solo el superadministrador/);
    await assert.rejects(seller.service.deleteCarrier(seller.ctx, 1), /Solo el superadministrador/);
    const admin = adminService({});
    await assert.rejects(admin.service.saveCarrier(admin.ctx, { ...input, kind: 'AVION' }), /operadora de courier/);
    await admin.service.saveCarrier(admin.ctx, input);
    const created = admin.saved.at(-1);
    assert.deepEqual([created.channelId, created.kind, created.logoId, created.name], [null, 'BUS', 5, 'Cooperativa Cevallos']);
    const noRights = adminService({ superAdmin: false });
    await assert.rejects(noRights.service.saveCarrier(noRights.ctx, input), /not currently authorized|Forbidden/i);
});

test('ECOMM-138: el almacén elige qué ofrece y solo edita el costo de la entrega propia', async () => {
    const seller = adminService({ channelId: 7 });
    await seller.service.setCarrierOffered(seller.ctx, 2, false);
    assert.deepEqual([seller.saved[0].channelId, seller.saved[0].baseCarrierId, seller.saved[0].active, seller.saved[0].kind], [7, 2, false, 'BUS']);
    await assert.rejects(seller.service.saveOwnDeliveryRates(seller.ctx, 1, [rate('LOCAL', 2, 1)]), /Solo el superadministrador/);
    await seller.service.saveOwnDeliveryRates(seller.ctx, 3, [rate('LOCAL', 10, 150)]);
    assert.equal(seller.saved.at(-1).rates[0].basePrice, 150);
    await assert.rejects(seller.service.setCarrierOffered(seller.ctx, 4, true), /no está en la lista/, 'un transportista inactivo no se ofrece');
    await assert.rejects(seller.service.saveSettings(seller.ctx, { originCanton: 'Quito', defaultPairWeightKg: 1 }), /cantón de Tungurahua/);
    await assert.rejects(seller.service.saveSettings(seller.ctx, { originCanton: 'Pelileo', defaultPairWeightKg: 1 }), /cantón de Tungurahua/);
    await assert.rejects(seller.service.saveSettings(seller.ctx, { originCanton: 'Ambato', defaultPairWeightKg: 0.01 }), /0,10 y 44 libras/);
    await seller.service.setCommunityShipping(seller.ctx, true);
    assert.equal(seller.profile.allowsCombinedShipping, true);
});

function rotationService(attached, turns = []) {
    const repo = {
        query: async sql => {
            if (sql.startsWith('SELECT pg_advisory_xact_lock')) return [];
            if (sql.includes('FROM seller_profile WHERE status')) return attached.map(([channelId, workshop]) => ({ channelId, workshop }));
            if (sql.includes('max(round)')) return [{ round: turns.length ? Math.max(...turns.map(turn => turn.round)) : null }];
            if (sql.includes('"businessName" AS workshop FROM seller_profile WHERE "channelId"')) return [{ workshop: 'Guardado' }];
            throw new Error(sql);
        },
        findOne: async ({ where }) => turns.find(turn => turn.aggregateOrderId === where.aggregateOrderId) ?? null,
        find: async ({ where }) => turns.filter(turn => turn.round === where.round),
        save: async value => (turns.push(value), value),
    };
    return { service: new CommunityShipmentService({ getRepository: () => repo }), turns };
}

test('ECOMM-138: el envío comunitario rota al azar entre los almacenes adscritos hasta completar el ciclo', async () => {
    const { service, turns } = rotationService([[3, 'GUSMAR'], [4, 'Wonderland'], [9, 'Rossy']]);
    const fallback = { channelId: '3', workshop: 'GUSMAR' };
    const first = [];
    for (const order of [101, 102, 103]) first.push((await service.assignTurn({}, order, fallback)).channelId);
    assert.deepEqual([...first].sort(), ['3', '4', '9'], 'en un ciclo, cada almacén consolida una vez');
    assert.deepEqual(turns.map(turn => turn.round), [1, 1, 1]);
    const again = await service.assignTurn({}, 102, fallback);
    assert.equal(again.channelId, first[1], 'un pedido recalculado conserva su turno');
    assert.equal(turns.length, 3);
    await service.assignTurn({}, 104, fallback);
    assert.equal(turns.at(-1).round, 2, 'cuando todos tuvieron turno empieza otro ciclo');
    const empty = rotationService([]);
    assert.deepEqual(await empty.service.assignTurn({}, 200, fallback), fallback, 'sin adscritos consolida el taller con más peso');
});

test('ECOMM-138: el almacén de turno sin pares en el pedido también participa, sin parte del cobro', async () => {
    const service = Object.create(MarketplaceShippingService.prototype);
    const created = [];
    service.quote = async () => ({ community: { weightKg: 3 }, groups: [{ channelId: '3', workshop: 'GUSMAR', weightKg: 2 }, { channelId: '4', workshop: 'Wonderland', weightKg: 1 }] });
    service.connection = { getRepository: () => ({ findOne: async () => ({ name: 'Servientrega', phone: '', trackingUrl: '' }) }) };
    service.community = { create: async (_ctx, input) => created.push(input) };
    const breakdown = { total: 700, shares: new Map([['3', 467], ['4', 233]]), carriers: new Map([['3', '1'], ['4', '1']]), communityChannels: ['3', '4'], communityTotal: 700 };
    await service.registerCommunityShipment({}, { id: 1, code: 'ABC', shippingAddress: { city: 'Quito', province: 'Pichincha' } }, breakdown, { channelId: '9', workshop: 'Rossy' });
    assert.equal(created[0].consolidatorChannelId, '9');
    assert.deepEqual(created[0].participants.map(item => [item.channelId, item.weightKg, item.share]), [['3', 2, 467], ['4', 1, 233], ['9', 0, 0]]);
    assert.equal(created[0].cost, 700);
});

test('ECOMM-138: migración, API, dashboard y peso del producto en libras', () => {
    const migration = read('src/migrations/1791779100000-shipping-carriers-rotation.ts');
    assert.match(migration, /ADD COLUMN "kind" character varying\(20\) NOT NULL DEFAULT 'COURIER'/);
    assert.match(migration, /FOREIGN KEY \("logoId"\) REFERENCES "asset"\("id"\) ON DELETE SET NULL/);
    assert.match(migration, /CREATE UNIQUE INDEX "IDX_community_shipping_turn_order"/);
    assert.match(migration, /SET "originProvince" = 'Tungurahua'/);
    assert.doesNotMatch(migration, /from '\.\.\/plugins\//);
    const schema = read('src/plugins/shipping/api/shipping.graphql.ts');
    assert.doesNotMatch(schema, /importBaseShippingCarrier/);
    assert.match(schema, /setShippingCarrierOffered\(carrierId: ID!, offered: Boolean!\): WarehouseShipping!/);
    assert.match(schema, /consolidatorChannelId: ID\n/);
    const page = read('src/plugins/shipping/dashboard/shipping-page.tsx');
    // ECOMM-150: el interruptor va en la cabecera con el siguiente turno.
    assert.match(page, /<CommunityHeader enabled=\{settings \? settings\.communityShipping : null\} \/>/, 'interruptor en la cabecera');
    // ECOMM-198: sin el bloque «Tu origen y peso por par»: el cantón se elige en la calculadora y el peso es el del producto.
    assert.doesNotMatch(page, /function SettingsCard|Tu origen y peso por par|<WeightCounter id="pair-weight"/);
    assert.match(page, /\{cantons\.map\(item => <option key=\{item\} value=\{item\}>\{item\}<\/option>\)\}/);
    assert.match(page, /<CalculatorTab carriers=\{offered\}/);
    assert.match(page, /<ShippingCalculator carriers=\{carriers\}/);
    // ECOMM-187: el peso del producto pasó a su propio bloque (kg o lb); su celda de campos personalizados se oculta.
    assert.match(read('src/plugins/shipping/shipping.plugin.ts'), /ui: \{ component: 'pair-weight-hidden-field' \}/);
    assert.match(read('src/plugins/shipping/dashboard/index.tsx'), /\{ id: 'pair-weight-hidden-field', component: HiddenDashboardField \}/);
    assert.match(read('src/plugins/shipping/dashboard/product-pair-weight-block.tsx'), /kgToLb, lbToKg, PAIR_WEIGHT_LIMITS_LB/);
});
