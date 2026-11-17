const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const terms = require('../src/plugins/footwear-catalog/footwear-search-terms');

test('el término se normaliza sin tildes ni mayúsculas, en singular y con comodines escapados (ECOMM-94)', () => {
    assert.deepEqual(terms.searchWords('Mocasín Clásico'), ['mocasin', 'clasico']);
    assert.deepEqual(terms.searchWords('  ZAPATILLAS   niños '), ['zapatilla', 'nino']);
    assert.deepEqual(terms.searchWords('escolares botines flats'), ['escolar', 'botin', 'flat']);
    assert.deepEqual(terms.searchWords('OX-10'), ['ox-10'], 'el código conserva el guion');
    assert.deepEqual(terms.searchWords('100%_off \\'), ['100\\%\\_off'], 'LIKE no interpreta % ni _ del usuario');
    assert.deepEqual(terms.searchWords('a 38 de'), ['38', 'de'], 'se ignoran palabras de una letra');
    assert.deepEqual(terms.searchWords('"(bota)" | & !'), ['bota']);
    assert.deepEqual(terms.searchWords(''), []);
    assert.deepEqual(terms.searchWords(null), []);
    assert.equal(terms.searchWords(Array.from({ length: 20 }, (_, i) => `palabra${i}`).join(' ')).length, terms.MAX_SEARCH_WORDS);
    assert.deepEqual(terms.searchWords('bota bota botas'), ['bota'], 'sin repetidas');
    assert.equal(terms.normalizeSearchText('ÑANDÚ Ü'), 'nandu u', 'igual que footwear_normalize');
});

test('cada palabra debe aparecer en nombre, variante, SKU, código, estilo, tipo, género o descripción', () => {
    const { sql, params } = terms.searchCondition(['zapatilla', 'nino']);
    assert.deepEqual(params, { searchWord0: '%zapatilla%', searchWord1: '%nino%' });
    assert.equal((sql.match(/ LIKE :searchWord\d ESCAPE '\\'/g) || []).length, 2);
    assert.match(sql, /\) LIKE :searchWord0 ESCAPE '\\' AND footwear_normalize/, 'todas las palabras (AND)');
    const document = terms.SEARCH_DOCUMENT;
    for (const field of ['si.productName', 'si.productVariantName', 'si.sku', "replace(si.sku,'-','')", 'product."customFieldsCodigo"', "replace(coalesce(product.\"customFieldsCodigo\",''),'-','')", "replace(coalesce(product.\"customFieldsEstilo\",''),'_',' ')", 'si.description']) {
        assert.ok(document.includes(field), field);
    }
    assert.match(document, /WHEN 'Nino' THEN 'nino ninos nina ninas kids'/);
    assert.match(document, /coalesce\(product\."customFieldsTipo",'Adulto'\)/, 'sin tipo cuenta como Adulto');
    assert.match(document, /ELSE 'unisex hombre caballero mujer dama' END/, 'Unisex cuenta para hombre y mujer, como las categorías');
});

test('/search y Mayorista B2B usan la misma búsqueda cuando hay término', () => {
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(service, /searchWords\(input\.term\)\.length > 0 \|\| Boolean\(input\.workshop\)/, 'un término ya no cae en la búsqueda nativa');
    assert.match(service, /const condition = searchCondition\(words\);\s*qb\.andWhere\(`\(\$\{condition\.sql\}\)`, condition\.params\);/, 'parámetros enlazados');
    assert.doesNotMatch(service, /to_tsquery/, 'sin la búsqueda anterior con tildes');
});
