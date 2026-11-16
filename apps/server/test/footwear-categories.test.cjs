const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { footwearCategoryClause, categoryValues } = require('../src/plugins/footwear-catalog/footwear-categories');
const { footwearCategoryFilter } = require('../src/plugins/footwear-catalog/footwear-category.filter');
const { FootwearCategories1791777300000 } = require('../src/migrations/1791777300000-footwear-categories');
const { CatalogAttribute } = require('../src/plugins/footwear-catalog/services/catalog-attribute');
const { FootwearCategorySyncService } = require('../src/plugins/footwear-catalog/services/footwear-category-sync.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const arg = (name, value) => ({ name, value: typeof value === 'string' ? value : JSON.stringify(value) });

test('la categoría filtra por género, tipo y estilo; sin tipo cuenta como Adulto y sin género como Unisex', () => {
    assert.deepEqual(footwearCategoryClause({}, 'x'), { sql: 'SELECT p.id FROM product p WHERE p."deletedAt" IS NULL', params: {} });
    const { sql, params } = footwearCategoryClause({ generos: ['Hombre', ' Unisex ', 'Hombre'], tipos: ['Adulto', 'Teen'], estilos: ['Zapatillas'] }, 'abc');
    assert.match(sql, /coalesce\(nullif\(btrim\(p\."customFieldsGenero"\), ''\), 'Unisex'\) IN \(:\.\.\.abc_generos\)/);
    assert.match(sql, /coalesce\(nullif\(btrim\(p\."customFieldsTipo"\), ''\), 'Adulto'\) IN \(:\.\.\.abc_tipos\)/);
    assert.match(sql, /p\."customFieldsEstilo" IN \(:\.\.\.abc_estilos\)/);
    assert.deepEqual(params, { abc_generos: ['Hombre', 'Unisex'], abc_tipos: ['Adulto', 'Teen'], abc_estilos: ['Zapatillas'] });
    assert.deepEqual(categoryValues('Hombre'), [], 'un texto suelto no es una lista');
    assert.deepEqual(categoryValues([3, '', 'x'.repeat(101), 'Mujer']), ['Mujer']);
});

test('el filtro de colección se aplica con parámetros propios y respeta el modo de combinación', () => {
    const calls = [];
    const qb = { andWhere: (clause, params) => (calls.push(['and', clause, params]), qb), orWhere: (clause, params) => (calls.push(['or', clause, params]), qb) };
    footwearCategoryFilter.apply(qb, [arg('generos', ['Mujer', 'Unisex']), arg('tipos', ['Adulto']), arg('estilos', []), arg('combineWithAnd', 'true')]);
    footwearCategoryFilter.apply(qb, [arg('tipos', ['Nino']), arg('combineWithAnd', 'false')]);
    assert.equal(calls[0][0], 'and');
    assert.match(calls[0][1], /^"productVariant"\."productId" IN \(SELECT p\.id FROM product p WHERE/);
    assert.deepEqual(Object.values(calls[0][2]), [['Mujer', 'Unisex'], ['Adulto']]);
    assert.equal(calls[1][0], 'or');
    assert.notDeepEqual(Object.keys(calls[0][2]), Object.keys(calls[1][2]), 'cada aplicación usa nombres de parámetro distintos');
    assert.equal(footwearCategoryFilter.code, 'footwear-category-filter');
    const plugin = read('src/plugins/footwear-catalog/footwear-catalog.plugin.ts');
    assert.match(plugin, /config\.catalogOptions\.collectionFilters = \[\.\.\.filters, footwearCategoryFilter\]/);
    assert.match(plugin, /FootwearCategorySyncService/);
});

test('la migración pasa las 22 categorías sembradas al filtro nuevo solo si aún usan facetas', async () => {
    const queries = [];
    await new FootwearCategories1791777300000().up({ query: async (sql, params) => { queries.push({ sql, params }); return []; } });
    assert.equal(queries.length, 22);
    for (const { sql } of queries) assert.match(sql, /filters LIKE '%"facet-value-filter"%' AND filters NOT LIKE '%"footwear-category-filter"%'/);
    const rules = Object.fromEntries(queries.map(({ params: [filters, slug] }) => {
        const [filter] = JSON.parse(filters);
        assert.equal(filter.code, 'footwear-category-filter');
        return [slug, Object.fromEntries(filter.args.map(item => [item.name, JSON.parse(item.value)]))];
    }));
    assert.deepEqual(rules.calzado, { generos: [], tipos: [], estilos: [], combineWithAnd: true });
    assert.deepEqual(rules['calzado-hombre'], { generos: ['Hombre', 'Unisex'], tipos: ['Adulto', 'Teen'], estilos: [], combineWithAnd: true });
    assert.deepEqual(rules['calzado-mujer'].generos, ['Mujer', 'Unisex']);
    assert.deepEqual([rules['calzado-ninos'].tipos, rules['calzado-infantil'].tipos], [['Nino'], ['Infantil']]);
    assert.deepEqual(rules['mujer-botas-botines'].estilos, ['Botas_Botines', 'Botas']);
    assert.deepEqual(rules['infantil-primeros-pasos'].estilos, ['Primeros_Pasos']);
    assert.match(read('src/migrations/1791777300000-footwear-categories.ts').match(/^export .*/gm).join('\n'), /^export class FootwearCategories1791777300000/, 'TypeORM instancia todo lo exportado del archivo');
    assert.equal(read('src/migrations/1791777300000-footwear-categories.ts').match(/^export /gm).length, 1);
});

test('deshacer la migración vuelve a las facetas cuando existen', async () => {
    const ids = { 'tipo-calzado/hombre': 66, 'tipo-estilo/zapatillas': 49 };
    const updates = [];
    await new FootwearCategories1791777300000().down({ query: async (sql, params) => {
        if (sql.includes('FROM facet_value')) return ids[`${params[0]}/${params[1]}`] ? [{ id: ids[`${params[0]}/${params[1]}`] }] : [];
        updates.push(params);
        return [];
    } });
    assert.deepEqual(updates.map(([, slug]) => slug), ['calzado-hombre', 'hombre-zapatillas']);
    assert.deepEqual(JSON.parse(updates[1][0])[0].args, [{ name: 'facetValueIds', value: '["66","49"]' }, { name: 'containsAny', value: 'false' }]);
});

test('los valores del bloque se limitan a la categoría o al taller y resumen los colores de los talleres', async () => {
    const queries = [];
    const repository = { query: async (sql, params) => {
        queries.push({ sql, params });
        if (sql.includes('mode() WITHIN GROUP')) return [{ value: 'negro', name: 'Negro', hex: '#000000' }, { value: 'azul marino', name: 'Azul marino', hex: null }];
        return [{ key: 'talla', values: ['38', '39'] }, { key: 'color', values: ['#000000', 'negro'] }];
    } };
    const catalog = new CatalogAttribute({ getRepository: () => repository }, {});
    const ctx = { channelId: 1, languageCode: 'es' };
    const values = await catalog.filterValues(ctx, { collectionSlug: ' calzado-hombre ', workshop: '' });
    assert.deepEqual(values.talla, ['38', '39']);
    assert.deepEqual(values.suela, []);
    assert.deepEqual(values.colors, [{ value: 'negro', name: 'Negro', hex: '#000000' }, { value: 'azul marino', name: 'Azul marino', hex: null }]);
    assert.deepEqual(queries[0].params, [1, 'calzado-hombre', null]);
    assert.deepEqual(queries[1].params, [1, 'calzado-hombre', null, 'es']);
    for (const { sql } of queries) {
        assert.match(sql, /ct\.slug=\$2/);
        assert.match(sql, /workshop\.code=\$3/);
        assert.match(sql, /sp\.status='ACTIVE'/);
        assert.match(sql, /v\.enabled AND p\.enabled AND v\."deletedAt" IS NULL AND p\."deletedAt" IS NULL/);
    }
    assert.match(queries[1].sql, /footwear_normalize\(name\) AS value/, 'el valor del color es el mismo que guarda el índice');
    assert.match(queries[1].sql, /~\* '\^#\(\[0-9a-f\]\{3\}\|\[0-9a-f\]\{6\}\)\$'/, 'solo códigos hexadecimales válidos');
    await assert.rejects(catalog.filterValues(ctx, { workshop: 'x'.repeat(201) }), /Taller inválido/);
    assert.deepEqual((await catalog.filterValues(ctx)).talla, ['38', '39']);
    assert.deepEqual(queries.at(-1).params.slice(0, 3), [1, null, null]);
});

test('al arrancar, el servidor recalcula solo las categorías de calzado', async () => {
    const triggered = [];
    const collections = { triggerApplyFiltersJob: async (ctx, options) => triggered.push({ channel: ctx.channel.code, ...options }) };
    const channels = { getDefaultChannel: async () => ({ code: '__default_channel__', token: 't', defaultLanguageCode: 'es' }) };
    const connection = { rawConnection: { getRepository: () => ({ query: async (sql, params) => {
        assert.match(sql, /filters LIKE \$1/);
        assert.equal(params[0], '%"footwear-category-filter"%');
        return [{ id: 11 }, { id: '12' }];
    } }) } };
    await new FootwearCategorySyncService({ isServer: false }, connection, channels, collections).onApplicationBootstrap();
    assert.equal(triggered.length, 0, 'el worker no encola el trabajo');
    await new FootwearCategorySyncService({ isServer: true }, connection, channels, collections).onApplicationBootstrap();
    assert.deepEqual(triggered, [{ channel: '__default_channel__', collectionIds: [11, 12] }]);
});

test('la API acepta la categoría o el taller y expone los colores', () => {
    const schema = read('src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts');
    assert.match(schema, /type FootwearColorSwatch \{ value: String! name: String! hex: String \}/);
    assert.match(schema, /colors: \[FootwearColorSwatch!\]!/);
    assert.match(schema, /footwearFilterValues\(collectionSlug: String, workshop: String\): FootwearFilterValues!/);
    assert.match(read('src/plugins/footwear-catalog/api/footwear-filters.resolver.ts'), /filterValues\(ctx, \{ collectionSlug: args\.collectionSlug, workshop: args\.workshop \}\)/);
});
