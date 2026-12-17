const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const rules = ranges => ({
    precioBase: 1000,
    margenGanancia: 0,
    ajustesRangoTalla: ranges,
    ajustesCapellada: [{ capellada: 'Cuero', ajuste: 800 }, { capellada: 'Sintetico', ajuste: 300 }],
    ajustesSuela: [{ suela: 'Caucho', ajuste: 300 }, { suela: 'PVC', ajuste: 100 }],
    extrasPrecio: [],
});

test('ECOMM-238: el porcentaje de material del rango escala solo la capellada y la suela', () => {
    const product = rules([{ rangoTalla: 'Grande', ajuste: 0, factorMaterial: 10000 }, { rangoTalla: 'Pequeno', ajuste: 0, factorMaterial: 8000 }]);
    const cost = (range, upper, sole) => grid.variantCost(product, { range, upper, sole });
    assert.equal(cost('Grande', 'Cuero', 'Caucho'), 2100, '10 + (8 + 3) × 100 %');
    assert.equal(cost('Pequeno', 'Cuero', 'Caucho'), 1880, '10 + (8 + 3) × 80 %');
    assert.equal(cost('Grande', 'Sintetico', 'PVC'), 1400, '10 + (3 + 1) × 100 %');
    assert.equal(cost('Pequeno', 'Sintetico', 'PVC'), 1320, '10 + (3 + 1) × 80 %');
    assert.equal(cost('Grande', 'Cuero', 'Caucho') - cost('Pequeno', 'Cuero', 'Caucho'), 220, 'el cuero sube más con la talla');
    assert.equal(cost('Grande', 'Sintetico', 'PVC') - cost('Pequeno', 'Sintetico', 'PVC'), 80, 'el sintético sube menos');
});

test('ECOMM-238: sin porcentaje guardado el rango vale 100 % y el precio es el de antes', () => {
    const before = (product, choice) => {
        const range = product.ajustesRangoTalla.find(item => item.rangoTalla === choice.range)?.ajuste ?? 0;
        const upper = product.ajustesCapellada.find(item => item.capellada === choice.upper)?.ajuste ?? 0;
        const sole = product.ajustesSuela.find(item => item.suela === choice.sole)?.ajuste ?? 0;
        return product.precioBase + range + upper + sole + product.extrasPrecio.reduce((total, item) => total + item.ajuste, 0);
    };
    const old = { ...rules([{ rangoTalla: 'Grande', ajuste: 200 }, { rangoTalla: 'Pequeno', ajuste: -150 }]), extrasPrecio: [{ ajuste: 150 }, { ajuste: 200 }] };
    for (const range of ['Grande', 'Pequeno', 'Otro']) for (const upper of ['Cuero', 'Sintetico']) for (const sole of ['Caucho', 'PVC']) {
        assert.equal(grid.variantCost(old, { range, upper, sole }), before(old, { range, upper, sole }), `${range} ${upper} ${sole}`);
    }
    for (const factorMaterial of [null, undefined, '8000']) {
        assert.equal(grid.variantCost(rules([{ rangoTalla: 'Grande', ajuste: 0, factorMaterial }]), { range: 'Grande', upper: 'Cuero', sole: 'Caucho' }), 2100, `${factorMaterial} vale 100 %`);
    }
});

test('ECOMM-238: el ajuste fijo, los extras y el margen siguen igual; el material escalado se redondea al centavo', () => {
    const product = { ...rules([{ rangoTalla: 'Pequeno', ajuste: 50, factorMaterial: 8000 }]), extrasPrecio: [{ ajuste: 200 }], margenGanancia: 2500 };
    const choice = { range: 'Pequeno', upper: 'Cuero', sole: 'Caucho' };
    assert.equal(grid.variantCost(product, choice), 1000 + 50 + 880 + 200);
    assert.equal(grid.variantPrice(product, choice), Math.round(2130 * 1.25));
    assert.equal(grid.variantPrice(product, choice, { ratePercent: 15, pricesIncludeTax: true }), grid.priceBreakdown(2130, 2500, 15).pvp);
    assert.equal(grid.configurationCost({ base: 0, rangeAdjustment: 0, materialFactor: 3333, upper: 333, sole: 0, extras: 0 }), 111, '333 × 33,33 % = 110,99');
    assert.equal(grid.configurationCost({ base: 1000, rangeAdjustment: 0, materialFactor: 8000, upper: -200, sole: 0, extras: 0 }), 840, 'un ajuste negativo también se escala');
});

test('ECOMM-238: el servidor acepta porcentajes de material de 10 % a 300 %', () => {
    const ranges = footwearCustomFields.Product.find(field => field.name === 'ajustesRangoTalla');
    assert.deepEqual(ranges.fields.map(field => field.name), ['rangoTalla', 'ajuste', 'factorMaterial']);
    const factor = ranges.fields.find(field => field.name === 'factorMaterial');
    assert.equal(factor.type, 'int');
    for (const value of [null, undefined, 1000, 8000, 10000, 30000]) assert.equal(factor.validate(value), undefined, String(value));
    for (const value of [999, 0, -100, 30001, 1500.5]) assert.match(factor.validate(value), /entre 10 % y 300 %/, String(value));
    assert.deepEqual([grid.MATERIAL_FULL, grid.MATERIAL_LIMITS.min, grid.MATERIAL_LIMITS.max], [10000, 1000, 30000]);
});

test('ECOMM-238: la ficha edita el porcentaje por rango y estima con el mismo cálculo que la variante', () => {
    const input = read('src/plugins/footwear-catalog/dashboard/components/price-adjusted-multi-input.tsx');
    assert.match(input, /\{ ajuste: 0, \.\.\.current, \.\.\.change, \[optionField\]: option \}/, 'cambiar el ajuste conserva el porcentaje y al revés');
    assert.match(input, /changeAdjustment\(option\.value, \{ factorMaterial: basis \}\)/);
    assert.match(input, /ariaLabel=\{`Porcentaje de material de \$\{option\.label\}`\}/);
    assert.match(input, /max=\{MATERIAL_LIMITS\.max \/ 100\}/);
    assert.match(input, /data-material-factor-hint/);
    const pricing = read('src/plugins/footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.match(pricing, /materialFactor=\{field === 'rangoTallas'\}/);
    assert.match(pricing, /configurationPrice\(rules, \{ range: range\.value, upper: upper\.value, sole: sole\.value \}, ratePercent\)/, 'ECOMM-239: la ficha calcula con configurationPrice, que usa configurationCost');
    assert.match(pricing, /ajustesRangoTalla: form\.watch\(`\$\{prefix\}\.ajustesRangoTalla`\)/, 'el porcentaje del rango llega al cálculo con los ajustes del formulario');
    assert.match(pricing, /data-material-factor-applied/);
    assert.match(read('src/plugins/footwear-catalog/dashboard/components/variant-matrix-model.ts'), /ajustesRangoTalla \{ rangoTalla ajuste factorMaterial \}/);
});
