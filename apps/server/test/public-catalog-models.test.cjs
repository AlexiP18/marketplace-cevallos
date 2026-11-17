const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { PublicCatalogService, DEFAULT_MODELS_PER_PAGE, MAX_MODELS_PER_PAGE } = require('../src/plugins/footwear-catalog/services/public-catalog.service');

test('el catálogo público pagina por modelo y devuelve todas las variantes de esos modelos (ECOMM-98)', async () => {
    const calls = [];
    const hit = (variantId, productId) => ({ productVariantId: variantId, productId, sku: `S${variantId}`, productName: `M${productId}`, slug: 'm', priceWithTax: { value: 100 } });
    const catalog = {
        getSearchResults: async (_ctx, input) => {
            calls.push(input);
            if (input.groupByProduct) return [hit(7, 20), hit(1, 10)];
            return [hit(1, 10), hit(2, 10), hit(7, 20), hit(8, 20), hit(9, 20)];
        },
        getTotalCount: async (_ctx, input) => (input.groupByProduct ? 15 : 142),
        filterValues: async () => ({}),
    };
    const rows = [1, 2, 7, 8, 9].map(id => ({ id, code: 'nike', workshop: 'Nike', shelves: [], attributes: { talla: ['38'] } }));
    const repository = { query: async sql => (sql.includes('SELECT DISTINCT c.code') ? [] : rows), find: async () => [1, 2, 7, 8, 9].map(id => ({ id, customFields: {} })) };
    const service = new PublicCatalogService(catalog, { getRepository: () => repository }, { getSaleableStockLevel: async () => 5 });
    const result = await service.list({ channelId: 1, currencyCode: 'USD' }, { take: 50, skip: 12, term: 'zapatilla', footwear: { talla: '38' } });
    const [models, variants] = calls;
    assert.deepEqual([models.groupByProduct, models.take, models.skip, models.publicCatalog], [true, MAX_MODELS_PER_PAGE, 12, true], 'página de modelos, con tope');
    assert.deepEqual([variants.groupByProduct, variants.productIds, variants.term, variants.footwear], [false, ['20', '10'], 'zapatilla', { talla: '38' }], 'variantes de esos modelos con los mismos filtros');
    assert.deepEqual(result.items.map(item => item.id), ['7', '8', '9', '1', '2'], 'en el orden de los modelos');
    assert.deepEqual([result.totalModels, result.totalItems], [15, 142]);
    assert.equal(DEFAULT_MODELS_PER_PAGE, 12);
});

test('la búsqueda acepta la lista interna de modelos con un tope propio y GraphQL expone totalModels', () => {
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(service, /if \(input\.productIds\) qb\.andWhere\(input\.productIds\.length \? 'si\.productId IN \(:\.\.\.catalogProductIds\)' : '1=0'/);
    assert.match(service, /Math\.min\(input\.productIds \? 2000 : 100,/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts'), 'utf8');
    assert.match(schema, /totalModels: Int!/);
    assert.doesNotMatch(schema, /productIds/, 'productIds no se expone en la API');
});
