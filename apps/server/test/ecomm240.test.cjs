const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const pricing = require('../src/plugins/footwear-catalog/pricing');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const rules = ranges => ({
    precioBase: 1000, margenGanancia: 0, extrasPrecio: [],
    ajustesRangoTalla: ranges,
    ajustesCapellada: [{ capellada: 'Cuero', ajuste: 800 }], ajustesSuela: [{ suela: 'PVC', ajuste: 300 }],
});
const choice = range => ({ range, upper: 'Cuero', sole: 'PVC' });

test('ECOMM-240: el ajuste del rango es un monto fijo; capellada y suela suman lo mismo en todos los rangos', () => {
    const ranges = [{ rangoTalla: 'Pequeno_21_26', ajuste: 200 }, { rangoTalla: 'Grande_37_45', ajuste: 500 }];
    assert.equal(pricing.variantCost(rules(ranges), choice('Pequeno_21_26')), 2300);
    assert.equal(pricing.variantCost(rules(ranges), choice('Grande_37_45')), 2600);
    assert.equal(pricing.variantCost(rules(ranges), choice('Mediano_27_36')), 2100, 'rango sin ajuste guardado: suma 0');
});

test('ECOMM-240: un porcentaje de material que quedara guardado no cambia el precio', () => {
    const saved = [{ rangoTalla: 'Pequeno_21_26', ajuste: 200, factorMaterial: 8000 }];
    assert.equal(pricing.variantCost(rules(saved), choice('Pequeno_21_26')), 2300);
    assert.equal(grid.variantPrice({ ...rules(saved), margenGanancia: 500 }, choice('Pequeno_21_26'), { ratePercent: 15, pricesIncludeTax: true }), 2777);
});

test('ECOMM-240: sin porcentaje en el esquema, el cálculo ni la ficha', () => {
    const ranges = footwearCustomFields.Product.find(field => field.name === 'ajustesRangoTalla');
    assert.deepEqual(ranges.fields.map(field => field.name), ['rangoTalla', 'ajuste']);
    for (const name of ['MATERIAL_FULL', 'MATERIAL_LIMITS', 'configurationCost']) assert.equal(pricing[name], undefined, name);
    const sources = [
        'src/plugins/footwear-catalog/pricing.ts',
        'src/plugins/footwear-catalog/catalog-custom-fields.ts',
        'src/plugins/footwear-catalog/dashboard/components/price-adjusted-multi-input.tsx',
        'src/plugins/footwear-catalog/dashboard/components/product-pricing-input.tsx',
        'src/plugins/footwear-catalog/dashboard/components/variant-matrix-model.ts',
    ];
    for (const file of sources) assert.doesNotMatch(read(file), /factorMaterial|materialFactor|MATERIAL_FULL|data-material-factor/, file);
    const input = read('src/plugins/footwear-catalog/dashboard/components/price-adjusted-multi-input.tsx');
    assert.doesNotMatch(input, /Ajuste fijo/);
    assert.match(input, /Ajuste de precio/);
    assert.match(read('src/plugins/footwear-catalog/dashboard/components/variant-matrix-model.ts'), /ajustesRangoTalla \{ rangoTalla ajuste \}/);
});
