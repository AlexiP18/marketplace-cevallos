const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { footwearConditions, footwearConditionsSql, hasFootwearConditions, MAX_FOOTWEAR_SIZES, MAX_FOOTWEAR_SOLES } = require('../src/plugins/footwear-catalog/services/catalog-attribute');

test('varias tallas: una condición por talla unida con OR, y los demás atributos en una sola contención (ECOMM-81)', () => {
    assert.deepEqual(footwearConditions({}), { base: {}, sizes: [], soles: [] });
    assert.deepEqual(footwearConditions({ talla: '38', color: 'Rojo' }), { base: { color: ['rojo'] }, sizes: ['38'], soles: [] });
    assert.deepEqual(footwearConditions({ tallas: ['38', '40', '38'], capellada: 'Sintético' }), { base: { capellada: ['sintetico'] }, sizes: ['38', '40'], soles: [] });
    assert.deepEqual(footwearConditions({ talla: '37', tallas: ['40'] }).sizes, ['37', '40'], 'un enlace antiguo con una sola talla se suma a la lista');
    assert.deepEqual(footwearConditions({ tallas: [' ', ''] }).sizes, []);
    assert.equal(hasFootwearConditions({ tallas: [' '] }), false);
    assert.equal(hasFootwearConditions({ suelas: ['tr'] }), true);
    assert.throws(() => footwearConditions({ tallas: Array.from({ length: MAX_FOOTWEAR_SIZES + 1 }, (_, index) => String(index)) }), /hasta 30 tallas/);
    assert.throws(() => footwearConditions({ tallas: ['x'.repeat(101)] }), /100 caracteres/);
    assert.throws(() => footwearConditions({ tallas: '38' }), /lista/);
});

test('varias suelas: otro grupo OR; tallas y suelas se combinan con AND en la misma variante (ECOMM-117)', () => {
    assert.deepEqual(footwearConditions({ suelas: ['Caucho', 'TR'] }).soles, ['caucho', 'tr']);
    assert.deepEqual(footwearConditions({ suela: 'EVA', suelas: ['eva', 'pu'] }).soles, ['eva', 'pu'], 'un enlace antiguo con una sola suela se suma');
    assert.throws(() => footwearConditions({ suelas: Array.from({ length: MAX_FOOTWEAR_SOLES + 1 }, (_, index) => `s${index}`) }), /hasta 10 suelas/);
    assert.throws(() => footwearConditions({ suelas: 'caucho' }), /lista/);
    const { sql, params } = footwearConditionsSql({ tallas: ['38', '40'], suelas: ['caucho', 'tr'], color: 'Negro' });
    assert.equal(sql, 'fa.attributes @> CAST(:footwearBase AS jsonb) AND (fa.attributes @> CAST(:footwear_talla_0 AS jsonb) OR fa.attributes @> CAST(:footwear_talla_1 AS jsonb)) AND (fa.attributes @> CAST(:footwear_suela_0 AS jsonb) OR fa.attributes @> CAST(:footwear_suela_1 AS jsonb))');
    assert.deepEqual(JSON.parse(params.footwearBase), { color: ['negro'] });
    assert.deepEqual(JSON.parse(params.footwear_suela_1), { suela: ['tr'] });
    // Revisión de la MR: en el máximo (30 tallas y 10 suelas) son 41 condiciones, no 300.
    const max = footwearConditionsSql({ tallas: Array.from({ length: 30 }, (_, index) => String(20 + index)), suelas: Array.from({ length: 10 }, (_, index) => `s${index}`) });
    assert.equal((max.sql.match(/@>/g) || []).length, 41);
});

test('la búsqueda usa esas condiciones sobre la fila de cada variante', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(source, /const footwear = footwearConditionsSql\(input\.footwear\);/);
    assert.match(source, /\.where\(`\(\$\{footwear\.sql\}\)`, footwear\.params\)/);
    assert.match(source, /hasFootwearConditions\(input\.footwear\) \|\|/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts'), 'utf8');
    assert.match(schema, /input FootwearAttributeFilterInput \{ talla: String tallas: \[String!\] color: String capellada: String suela: String suelas: \[String!\]/);
});
