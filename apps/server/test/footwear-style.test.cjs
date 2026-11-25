const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { CatalogAttribute, footwearConditions, footwearStyle } = require('../src/plugins/footwear-catalog/services/catalog-attribute');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('el estilo es un filtro del producto, aparte de los atributos de la variante (ECOMM-90)', () => {
    assert.equal(footwearStyle({ estilo: ' Zapatillas ' }), 'Zapatillas');
    assert.equal(footwearStyle({ estilo: '' }), null);
    assert.equal(footwearStyle({}), null);
    assert.equal(footwearStyle(undefined), null);
    assert.throws(() => footwearStyle({ estilo: 'x'.repeat(101) }), /100 caracteres/);
    // ECOMM-117 cambió las contenciones por condiciones (base, tallas y suelas); el estilo sigue fuera de ellas.
    assert.deepEqual(footwearConditions({ estilo: 'Botas', color: 'Negro' }), { base: { color: ['negro'] }, sizes: [], soles: [] }, 'no entra en la contención JSONB');
    const service = read('src/plugins/footwear-catalog/services/catalog-attribute.ts');
    assert.match(service, /qb\.andWhere\('product\."customFieldsEstilo" = :footwearStyle', \{ footwearStyle: style \}\)/, 'parámetro enlazado, sin concatenar');
    assert.match(service, /Boolean\(footwearStyle\(input\.footwear\)\)/, 'con estilo se usa la búsqueda de calzado y no la nativa');
    const schema = read('src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts');
    assert.match(schema, /input FootwearAttributeFilterInput \{[^}]*estilo: String \}/);
    assert.match(schema, /type FootwearFilterValues \{[^}]*estilos: \[String!\]! \}/);
});

test('ofrece solo los estilos con productos en el alcance, en el orden del catálogo', async () => {
    const calls = [];
    const repository = { query: async (sql, params) => {
        calls.push({ sql, params });
        if (sql.includes('customFieldsEstilo')) return [{ value: 'Botas' }, { value: 'Zapatillas' }, { value: 'Otro_Raro' }, { value: 'Casual' }];
        if (sql.includes('jsonb_each')) return [{ key: 'talla', values: ['38'] }];
        return [];
    } };
    const service = new CatalogAttribute({ getRepository: () => repository }, {});
    const values = await service.filterValues({ channelId: 1, languageCode: 'es' }, { collectionSlug: 'calzado-hombre' });
    assert.deepEqual(values.estilos, ['Zapatillas', 'Casual', 'Botas', 'Otro_Raro'], 'orden de FOOTWEAR_ESTILOS; los desconocidos al final');
    assert.deepEqual(values.talla, ['38']);
    const styles = calls.find(call => call.sql.includes('customFieldsEstilo'));
    assert.deepEqual(styles.params, [1, 'calzado-hombre', null], 'mismo alcance (canal, categoría, taller) que los demás valores');
    assert.match(styles.sql, /WITH scope AS MATERIALIZED/);
});
