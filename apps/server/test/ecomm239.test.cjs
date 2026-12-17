const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const pricing = require('../src/plugins/footwear-catalog/pricing');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');
const { VariantPricingService } = require('../src/plugins/footwear-catalog/services/variant-pricing.service');
const { PriceTaxService } = require('../src/plugins/footwear-catalog/services/price-tax.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const rules = manual => ({
    precioBase: 1000, margenGanancia: 500, extrasPrecio: [{ ajuste: 500 }],
    ajustesRangoTalla: [{ rangoTalla: 'Pequeno_21_26', ajuste: 200, factorMaterial: 8000 }, { rangoTalla: 'Grande_37_45', ajuste: 500 }],
    ajustesCapellada: [{ capellada: 'Cuero', ajuste: 400 }], ajustesSuela: [{ suela: 'PVC', ajuste: 200 }],
    preciosManuales: manual,
});
const small = { range: 'Pequeno_21_26', upper: 'Cuero', sole: 'PVC' };
const large = { range: 'Grande_37_45', upper: 'Cuero', sole: 'PVC' };

test('ECOMM-239: un precio manual manda sobre la sugerencia solo en su configuración', () => {
    const manual = [{ rangoTalla: 'Pequeno_21_26', capellada: 'Cuero', suela: 'PVC', precio: 2900 }];
    assert.deepEqual(pricing.configurationPrice(rules([]), small, 15), { cost: 2180, net: 2289, tax: 343, pvp: 2632, suggested: 2632, manual: false }, 'sugerencia de ECOMM-238');
    assert.deepEqual(pricing.configurationPrice(rules(manual), small, 15), { cost: 2180, net: 2522, tax: 378, pvp: 2900, suggested: 2632, manual: true });
    assert.equal(pricing.configurationPrice(rules(manual), large, 15).manual, false, 'otra configuración sigue con la sugerencia');
    assert.equal(grid.variantPrice(rules(manual), small, { ratePercent: 15, pricesIncludeTax: true }), 2900, 'canal con IVA incluido: se guarda el PVP manual');
    assert.equal(grid.variantPrice(rules(manual), small, { ratePercent: 15, pricesIncludeTax: false }), 2522, 'canal sin IVA incluido: el precio sin IVA de ese PVP');
    assert.equal(grid.variantPrice(rules(manual), large, { ratePercent: 15, pricesIncludeTax: true }), 3140);
});

test('ECOMM-239: un precio manual inválido o de otra configuración no cuenta', () => {
    for (const precio of [0, -100, 12.5, '2900', null]) {
        assert.equal(pricing.manualPrice(rules([{ rangoTalla: 'Pequeno_21_26', capellada: 'Cuero', suela: 'PVC', precio }]), small), null, String(precio));
    }
    assert.equal(pricing.manualPrice(rules([{ rangoTalla: 'Pequeno_21_26', capellada: 'Cuero', suela: 'TR', precio: 2900 }]), small), null);
    assert.equal(pricing.manualPrice(rules({}), small), null, 'un valor que no es lista se ignora');
    assert.equal(pricing.manualPrice(rules(undefined), small), null);
    assert.notEqual(pricing.configurationKey({ range: 'a', upper: 'b c', sole: 'd' }), pricing.configurationKey({ range: 'a b', upper: 'c', sole: 'd' }));
    assert.equal(pricing.netFromPvp(2900, 15), 2522);
});

test('ECOMM-239: el servidor acepta precios manuales de $0,01 a $10.000 y uno por configuración', () => {
    const names = footwearCustomFields.Product.map(field => field.name);
    assert.equal(names.at(-1), 'preciosManuales');
    const field = footwearCustomFields.Product.find(item => item.name === 'preciosManuales');
    assert.deepEqual(field.fields.map(item => item.name), ['rangoTalla', 'capellada', 'suela', 'precio']);
    assert.equal(field.ui.component, 'hidden-dashboard-field');
    const precio = field.fields.find(item => item.name === 'precio');
    for (const value of [1, 2900, 1_000_000]) assert.equal(precio.validate(value), undefined, String(value));
    for (const value of [0, -1, 1_000_001, 10.5, null]) assert.match(precio.validate(value), /entre \$0,01 y \$10\.000/, String(value));
    const entry = (suela, value) => ({ rangoTalla: 'Pequeno_21_26', capellada: 'Cuero', suela, precio: value });
    assert.equal(field.validate([entry('PVC', 2900), entry('TR', 3000)]), undefined);
    assert.equal(field.validate(null), undefined);
    assert.match(field.validate([entry('PVC', 2900), entry('PVC', 3000)]), /dos precios manuales para la misma configuración/);
    assert.match(read('src/migrations/1791781900000-add-product-manual-prices.ts'), /ADD COLUMN IF NOT EXISTS "customFieldsPreciosmanuales" jsonb/);
});

function pricingService({ rows, manual = [], ranges = ['Pequeno_21_26', 'Grande_37_45'], tax = { ratePercent: 15, pricesIncludeTax: true } }) {
    const updates = [];
    const product = { id: 93, deletedAt: null, customFields: { ...rules(manual), rangoTallas: ranges } };
    const connection = {
        findOneInChannel: async (_ctx, _entity, id) => String(id) === '93' ? product : undefined,
        getRepository: () => ({ query: async (_sql, params) => { assert.deepEqual(params, [93, 16, 'USD', 'es']); return rows; } }),
    };
    const vocabulary = { vocabulary: async () => ({ ranges: [
        { value: 'Pequeno_21_26', label: 'Pequeño', from: 21, to: 26 }, { value: 'Mediano_27_36', label: 'Mediano', from: 27, to: 36 }, { value: 'Grande_37_45', label: 'Grande', from: 37, to: 45 },
    ] }) };
    const service = new VariantPricingService(connection, { update: async (_ctx, input) => { updates.push(input); return []; } }, { forChannel: async () => tax }, vocabulary);
    return { service, updates };
}
const ctx = { channelId: 16, channel: { defaultCurrencyCode: 'USD' }, languageCode: 'es' };
const row = (id, size, upper, price, sole = 'PVC') => ({ id, sku: `URB-${id}`, price, options: [
    { group: 'calzado-color-93', name: 'Negro' }, { group: 'calzado-talla-93', name: size }, { group: 'calzado-capellada-93', name: upper }, { group: 'calzado-suela-93', name: sole },
] });

test('ECOMM-239: la revisión cuenta qué variantes cambian de precio sin tocar nada', async () => {
    const rows = [row(1, '21', 'Cuero', 2632), row(2, '22', 'Cuero', 3000), row(3, '40', 'Cuero', 3140), row(4, '30', 'Cuero', 2900), { id: 5, sku: 'SIN-OPC', price: 100, options: null }];
    const { service, updates } = pricingService({ rows });
    const preview = await service.preview(ctx, '93');
    assert.deepEqual(preview, { changed: 1, unchanged: 2, skipped: 2, examples: [{ variantId: '2', sku: 'URB-2', current: 3000, next: 2632 }] }, 'la talla 30 no está en los rangos del producto');
    assert.equal(updates.length, 0);
    await assert.rejects(service.preview(ctx, '94'), /no pertenece a este almacén/);
});

test('ECOMM-239: aplicar pone el precio manual o el sugerido, en tandas de 50', async () => {
    const rows = Array.from({ length: 120 }, (_, index) => row(index + 1, index % 2 ? '40' : '21', 'Cuero', 1000));
    const manual = [{ rangoTalla: 'Pequeno_21_26', capellada: 'Cuero', suela: 'PVC', precio: 2900 }];
    const { service, updates } = pricingService({ rows, manual });
    const result = await service.apply(ctx, '93');
    assert.equal(result.changed, 120);
    assert.deepEqual(updates.map(batch => batch.length), [50, 50, 20]);
    assert.ok(updates.flat().every(item => typeof item.id === 'number'), 'ids numéricos: con texto, TypeORM inserta una variante nueva');
    const prices = new Map(updates.flat().map(item => [item.id, item.price]));
    assert.equal(prices.get(1), 2900, 'talla 21: precio manual de Pequeño');
    assert.equal(prices.get(2), 3140, 'talla 40: sugerencia de Grande');
    const net = pricingService({ rows: [row(1, '21', 'Cuero', 1000)], manual, tax: { ratePercent: 15, pricesIncludeTax: false } });
    await net.service.apply(ctx, '93');
    assert.deepEqual(net.updates, [[{ id: 1, price: 2522 }]], 'canal sin IVA incluido: precio sin IVA del PVP manual');
});

test('ECOMM-239: al cambiar el IVA, los precios manuales siguen al precio de las variantes', async () => {
    const run = async (recalculatePrices, channels) => {
        const queries = [];
        const repo = {
            findOne: async () => ({ id: 1, name: 'IVA General (15%)', isDefault: true }),
            findOneOrFail: async () => ({ id: 3, value: 15, name: 'IVA 15%' }),
            find: async () => channels,
            update: async () => undefined,
            query: async (sql, params) => { queries.push({ sql, params }); },
            createQueryBuilder: () => ({ where() { return this; }, getOne: async () => ({ id: 3 }) }),
        };
        const service = new PriceTaxService({ getRepository: () => repo }, { update: async () => undefined, getApplicableTaxRate: async () => ({ value: 12 }) });
        await service.update({ channel: { defaultTaxZone: { id: 6 }, pricesIncludeTax: true } }, { ratePercent: 12, recalculatePrices });
        return queries;
    };
    const gross = [{ id: 1, code: '__default_channel__', pricesIncludeTax: true }, { id: 16, code: 'taller', pricesIncludeTax: true }];
    const recalculated = await run(true, gross);
    assert.equal(recalculated.length, 2);
    assert.match(recalculated[1].sql, /UPDATE product SET "customFieldsPreciosmanuales"/);
    assert.match(recalculated[1].sql, /round\(round\(\(item ->> 'precio'\)::numeric \* 100 \/ \(100 \+ \$1::numeric\)\) \* \(100 \+ \$2::numeric\) \/ 100\)/, 'la misma cuenta que el precio de la variante');
    assert.deepEqual(recalculated[1].params, [15, 12, [1, 16]]);
    assert.deepEqual(await run(false, gross), [], 'se mantiene el PVP: no cambia nada');
    const mixed = await run(false, [...gross, { id: 20, code: 'neto', pricesIncludeTax: false }]);
    assert.deepEqual(mixed.map(item => item.params[2]), [[20]], 'un canal sin IVA incluido guarda el precio sin IVA: su PVP manual cambia');
});

test('ECOMM-239: la ficha edita la tabla, marca los precios manuales y revisa las variantes', () => {
    const block = read('src/plugins/footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.match(block, /configurationPrice\(rules, \{ range: range\.value, upper: upper\.value, sole: sole\.value \}, ratePercent\)/);
    assert.match(block, /<PriceCell price=\{item\.price\}/);
    assert.match(block, /<th scope="row"/);
    assert.match(block, /<ManualPricesBar visible=\{visibleManual\} total=\{manualPrices\.length\}/);
    assert.match(block, /\{productId && <VariantPriceSync productId=\{productId\} dirty=\{form\.formState\.isDirty\} \/>\}/);
    assert.match(block, /sale del PVP manual; .*ganancia .*pérdida/);
    const table = read('src/plugins/footwear-catalog/dashboard/components/price-table.tsx');
    assert.match(table, /onCommit\(cents === price\.suggested \? null : cents\)/, 'escribir la sugerencia vuelve a la sugerencia');
    assert.match(table, /aria-label=\{`PVP de \$\{label\}/);
    assert.match(table, />Manual<\/span><span>sugerido \{money\(price\.suggested\)\}/);
    assert.match(table, /Desliza la tabla hacia los lados para ver todas las columnas\./, 'la tabla que no cabe lo dice a la vista');
    assert.match(block, /<ScrollTable label=/);
    assert.match(table, /aria-label=\{`Volver a la sugerencia de/);
    assert.match(table, /className="inline-flex size-6/, 'el botón de volver mide 24 px');
    assert.match(table, /disabled=\{dirty\}/);
    assert.match(table, /aria-busy=\{state === 'checking'/);
    assert.doesNotMatch(table, /animate-spin/, 'sin animaciones en bucle');
    assert.match(table, /role="alert"/);
    assert.match(read('src/plugins/footwear-catalog/dashboard/components/variant-matrix-model.ts'), /preciosManuales \{ rangoTalla capellada suela precio \}/);
    assert.match(read('src/plugins/footwear-catalog/dashboard/price-tax-page.tsx'), /los precios escritos a mano en la ficha también cambian/);
    const resolver = read('src/plugins/footwear-catalog/api/variant-pricing.resolver.ts');
    assert.match(resolver, /@Allow\(Permission\.ReadCatalog, Permission\.ReadProduct\)\s+footwearVariantPricePreview/);
    assert.match(resolver, /@Transaction\(\)\s+@Allow\(Permission\.UpdateCatalog, Permission\.UpdateProduct\)\s+applyFootwearVariantPrices/);
});
