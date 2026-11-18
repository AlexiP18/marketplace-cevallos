const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');
const { footwearKeys, normalizedFootwearFilters } = require('../src/plugins/footwear-catalog/services/catalog-attribute');

// ECOMM-109: la propiedad «Horma» se quitó del producto.
test('el producto ya no tiene la propiedad Horma y el filtro antiguo se ignora', () => {
    assert.ok(!footwearCustomFields.Product.some(field => field.name === 'horma'), 'sin campo en la ficha del producto');
    assert.deepEqual([...footwearKeys], ['talla', 'color', 'capellada', 'suela']);
    assert.deepEqual(normalizedFootwearFilters({ horma: 'Anatómica', suela: 'TR' }), { suela: ['tr'] }, 'un enlace antiguo con horma no filtra');
});

test('la API conserva horma como obsoleto (compatibilidad) y la tienda deja de pedirlo', () => {
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts'), 'utf8');
    assert.match(schema, /horma: String @deprecated/);
    assert.match(schema, /horma: \[String!\]! @deprecated/);
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(service, /horma: \[\] as string\[\]/, 'siempre vacío');
    const storefront = fs.readFileSync(path.join(__dirname, '../../storefront/src/features/catalog/data.ts'), 'utf8');
    assert.match(storefront, /filters\{talla color capellada suela\}/);
});

test('la migración quita la horma del índice, del trigger y de la tabla', () => {
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791778000000-remove-product-horma.ts'), 'utf8');
    const up = migration.slice(migration.indexOf('async up('), migration.indexOf('async down('));
    const withoutHorma = /const WITHOUT_HORMA = `([\s\S]*?)`;/.exec(migration)[1];
    assert.doesNotMatch(withoutHorma, /horma/i, 'la función nueva no la menciona');
    assert.match(up, /AFTER UPDATE OF "customFieldsCapellada","customFieldsSuela" ON product/);
    assert.match(up, /attributes - 'horma'/);
    assert.match(up, /DROP COLUMN IF EXISTS "customFieldsHorma"/);
    assert.ok(up.indexOf('WITHOUT_HORMA') < up.indexOf('DROP COLUMN'), 'la función se redefine antes de borrar la columna');
});
