const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { footwearContainments, MAX_FOOTWEAR_SIZES, MAX_FOOTWEAR_SOLES } = require('../src/plugins/footwear-catalog/services/catalog-attribute');

test('varias tallas se buscan como una contención por talla, con los demás atributos en cada una (ECOMM-81)', () => {
    assert.deepEqual(footwearContainments({}), [{}]);
    assert.deepEqual(footwearContainments({ talla: '38', color: 'Rojo' }), [{ talla: ['38'], color: ['rojo'] }]);
    assert.deepEqual(footwearContainments({ tallas: ['38', '40', '38'], capellada: 'Sintético' }), [
        { capellada: ['sintetico'], talla: ['38'] },
        { capellada: ['sintetico'], talla: ['40'] },
    ]);
    assert.deepEqual(footwearContainments({ talla: '37', tallas: ['40'] }).map(item => item.talla[0]), ['37', '40'], 'un enlace antiguo con una sola talla se suma a la lista');
    assert.deepEqual(footwearContainments({ tallas: [' ', ''] }), [{}]);
    assert.throws(() => footwearContainments({ tallas: Array.from({ length: MAX_FOOTWEAR_SIZES + 1 }, (_, index) => String(index)) }), /hasta 30 tallas/);
    assert.throws(() => footwearContainments({ tallas: ['x'.repeat(101)] }), /100 caracteres/);
    assert.throws(() => footwearContainments({ tallas: '38' }), /lista/);
});

test('varias suelas se combinan con las tallas elegidas (ECOMM-117)', () => {
    assert.deepEqual(footwearContainments({ suelas: ['Caucho', 'TR'] }), [{ suela: ['caucho'] }, { suela: ['tr'] }]);
    assert.deepEqual(footwearContainments({ tallas: ['38', '40'], suelas: ['caucho', 'tr'], color: 'Negro' }), [
        { color: ['negro'], talla: ['38'], suela: ['caucho'] },
        { color: ['negro'], talla: ['38'], suela: ['tr'] },
        { color: ['negro'], talla: ['40'], suela: ['caucho'] },
        { color: ['negro'], talla: ['40'], suela: ['tr'] },
    ]);
    assert.deepEqual(footwearContainments({ suela: 'EVA', suelas: ['eva', 'pu'] }).map(item => item.suela[0]), ['eva', 'pu'], 'un enlace antiguo con una sola suela se suma');
    assert.throws(() => footwearContainments({ suelas: Array.from({ length: MAX_FOOTWEAR_SOLES + 1 }, (_, index) => `s${index}`) }), /hasta 10 suelas/);
    assert.throws(() => footwearContainments({ suelas: 'caucho' }), /lista/);
});

test('la búsqueda une las contenciones con OR para seguir usando el índice GIN', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(source, /containments\.map\(\(_, index\) => `fa\.attributes @> CAST\(:footwear\$\{index\} AS jsonb\)`\)\.join\(' OR '\)/);
    assert.match(source, /footwearContainments\(input\.footwear\)\.some\(item => Object\.keys\(item\)\.length > 0\)/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts'), 'utf8');
    assert.match(schema, /input FootwearAttributeFilterInput \{ talla: String tallas: \[String!\] color: String/);
});
