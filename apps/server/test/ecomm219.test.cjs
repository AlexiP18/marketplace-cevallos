const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { copyCode, normalizeProductCode, repeatedCodeMessage } = require('../src/plugins/footwear-catalog/product-code');
const { changedRateName, isValidRate, parseRate, repricedPvp } = require('../src/plugins/footwear-catalog/price-tax');
const { priceBreakdown } = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { heightFor, maxWidth, modeOf, parseSize, presetOf, presetSize } = require('../src/plugins/shared/dashboard/image-size');
const { superadminCanVisit, warehouseCanVisit } = require('../src/plugins/multivendor/dashboard/superadmin-scope');
const { replaceProductDuplicator } = require('../src/plugins/footwear-catalog/product-duplicator');
const { defaultEntityDuplicators } = require('@vendure/core');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-219: dos códigos son iguales sin importar mayúsculas ni espacios', () => {
    assert.equal(normalizeProductCode('  AS-02 '), 'as-02');
    assert.equal(normalizeProductCode('Bota  Caña   Alta'), 'bota caña alta');
    assert.notEqual(normalizeProductCode('AS-02'), normalizeProductCode('AS-2'));
    assert.equal(normalizeProductCode(null), '');
    assert.match(repeatedCodeMessage(' AS-02 ', 'Bota Andina'), /El código AS-02 ya es de «Bota Andina»/);
});

test('ECOMM-219: la copia de un producto recibe un código libre', () => {
    assert.equal(copyCode('AS-02', new Set(['as-02'])), 'AS-02-copia');
    assert.equal(copyCode('AS-02', new Set(['as-02', 'as-02-copia', 'as-02-copia-2'])), 'AS-02-copia-3');
});

test('ECOMM-219: el duplicador de productos marca la petición y los demás siguen igual', () => {
    const config = { entityOptions: { entityDuplicators: [...defaultEntityDuplicators] } };
    replaceProductDuplicator(config);
    const codes = list => list.map(item => item.code);
    assert.deepEqual(codes(config.entityOptions.entityDuplicators), codes(defaultEntityDuplicators));
    const replaced = config.entityOptions.entityDuplicators.filter(item => !defaultEntityDuplicators.includes(item));
    assert.deepEqual(codes(replaced), ['product-duplicator']);
    assert.deepEqual(replaced[0].requiresPermission, defaultEntityDuplicators.find(item => item.code === 'product-duplicator').requiresPermission);
});

test('ECOMM-219: porcentaje del IVA', () => {
    assert.equal(parseRate('12,5'), 12.5);
    assert.equal(parseRate(' 15 '), 15);
    assert.equal(parseRate('0'), 0);
    for (const text of ['', 'quince', '-1', '101', '12,345', '1e1']) assert.equal(parseRate(text), null, text);
    assert.equal(isValidRate(13.33), true);
    assert.equal(isValidRate(13.333), false);
    assert.equal(isValidRate(NaN), false);
    assert.equal(changedRateName('IVA General (15%)', 12), 'IVA General (12%)');
    assert.equal(changedRateName('IVA Ecuador 15 %', 12.5), 'IVA Ecuador 12.5 %');
    assert.equal(changedRateName('Estándar', 12), 'Estándar');
});

test('ECOMM-219: el PVP recalculado es el que da la ficha con el IVA nuevo, y volver a la tasa anterior lo devuelve', () => {
    for (let cost = 1; cost < 12000; cost += 7) {
        const before = priceBreakdown(cost, 3500, 15);
        const after = priceBreakdown(cost, 3500, 12);
        assert.equal(repricedPvp(before.pvp, 15, 12), after.pvp, `costo ${cost}`);
        assert.equal(repricedPvp(after.pvp, 12, 15), before.pvp, `costo ${cost}`);
    }
});

test('ECOMM-219: la página del IVA se ve en los dos tipos de cuenta, y solo el superadministrador la cambia', () => {
    assert.equal(superadminCanVisit('/iva'), true);
    assert.equal(warehouseCanVisit('/iva'), true);
    const resolver = read('footwear-catalog/api/price-tax.resolver.ts');
    assert.match(resolver, /@Mutation\(\)\s*@Transaction\(\)\s*@Allow\(Permission\.SuperAdmin\)\s*updateFootwearPriceTax/);
});

test('ECOMM-219: tamaños de la imagen de la descripción', () => {
    const photo = { width: 3000, height: 2000 };
    assert.equal(maxWidth(photo), 640);
    assert.equal(maxWidth({ width: 300, height: 300 }), 300, 'no amplía una foto pequeña');
    assert.deepEqual(presetSize(photo, 'small'), { width: 160, height: 107 });
    assert.deepEqual(presetSize(photo, 'medium'), { width: 320, height: 213 });
    assert.deepEqual(presetSize(photo, 'large'), { width: 640, height: 427 });
    assert.equal(heightFor(photo, 450), 300);
    assert.equal(presetOf(photo, { width: 320, height: 213 }), 'medium');
    assert.equal(modeOf(photo, { width: 320, height: 213 }), 'preset');
    assert.equal(modeOf(photo, { width: 450, height: 300 }), 'slider');
    assert.equal(modeOf(photo, { width: 300, height: 300 }), 'exact');
    assert.equal(parseSize('320'), 320);
    for (const text of ['', '39', '2001', '3.5', 'abc']) assert.equal(parseSize(text), null, text);
});

test('ECOMM-219: el modal de Vendure usa el control nuevo y el editor respeta la forma elegida', () => {
    const { DASHBOARD_BUNDLE_PATCHES } = require('../src/plugins/shared/dashboard/bundle-patches');
    const ids = DASHBOARD_BUNDLE_PATCHES.map(patch => patch.id);
    assert.ok(ids.includes('rich-text-image-size') && ids.includes('rich-text-image-shape'));
    assert.match(read('shared/dashboard/image-size-field.tsx'), /cevallosImageSize = ImageSizeField/);
    assert.match(read('footwear-catalog/dashboard/index.tsx'), /import '\.\.\/\.\.\/shared\/dashboard\/image-size-field'/);
});
