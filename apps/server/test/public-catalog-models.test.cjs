const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { PublicCatalogService, DEFAULT_MODELS_PER_PAGE, MAX_MODELS_PER_PAGE } = require('../src/plugins/footwear-catalog/services/public-catalog.service');

test('el catálogo público pagina por modelo y devuelve todas las variantes de esos modelos (ECOMM-98)', async () => {
    const calls = [];
    const hit = (variantId, productId) => ({ productVariantId: variantId, productId, sku: `S${variantId}`, productName: `M${productId}`, slug: 'm', priceWithTax: { value: 100 }, productAsset: variantId === 7 ? { preview: 'talleres/nike/preview/3f/m__preview.jpg' } : undefined });
    const catalog = {
        getSearchResults: async (_ctx, input) => {
            calls.push(input);
            if (input.groupByProduct) return [hit(7, 20), hit(1, 10)];
            return [hit(1, 10), hit(2, 10), hit(7, 20), hit(8, 20), hit(9, 20)];
        },
        getTotalCount: async (_ctx, input) => (input.groupByProduct ? 15 : 142),
        // RNF-03: el total de variantes sale de la búsqueda agrupada de la página (misma entrada que la de modelos).
        getVariantCount: async (_ctx, input) => { assert.equal(input.groupByProduct, true); return 142; },
        filterValues: async () => ({}),
    };
    const findOptions = [];
    const rows = [1, 2, 7, 8, 9].map(id => ({ id, code: 'nike', workshop: 'Nike', shelves: [], attributes: { talla: ['38'] } }));
    const repository = { query: async sql => (sql.includes('SELECT DISTINCT c.code') ? [] : rows), find: async options => { findOptions.push(options); return [1, 2, 7, 8, 9].map(id => ({ id, customFields: {} })); } };
    // La URL de la imagen la decide el almacenamiento configurado (disco o Cloudinary, ECOMM-102).
    const config = { assetOptions: { assetStorageStrategy: { toAbsoluteUrl: (_req, id) => `https://cdn.example/${id}` } } };
    const service = new PublicCatalogService(catalog, { getRepository: () => repository }, { getSaleableStockLevel: async () => 5 }, config);
    const result = await service.list({ channelId: 1, currencyCode: 'USD' }, { take: 50, skip: 12, term: 'zapatilla', footwear: { talla: '38' } });
    const [models, variants] = calls;
    assert.deepEqual([models.groupByProduct, models.take, models.skip, models.publicCatalog], [true, MAX_MODELS_PER_PAGE, 12, true], 'página de modelos, con tope');
    assert.deepEqual([variants.groupByProduct, variants.productIds, variants.term, variants.footwear], [false, ['20', '10'], 'zapatilla', { talla: '38' }], 'variantes de esos modelos con los mismos filtros');
    assert.deepEqual(result.items.map(item => item.id), ['7', '8', '9', '1', '2'], 'en el orden de los modelos');
    assert.deepEqual([result.totalModels, result.totalItems], [15, 142]);
    assert.equal(calls.length, 2, 'una búsqueda de modelos y otra de sus variantes: el total no repite la búsqueda');
    // RNF-03: las variantes se leen sin precios ni traducciones (relaciones eager) y solo con los campos que se usan.
    assert.equal(findOptions[0].loadEagerRelations, false);
    assert.deepEqual(findOptions[0].select, { id: true, trackInventory: true, useGlobalOutOfStockThreshold: true, outOfStockThreshold: true, customFields: { colores: true } });
    assert.deepEqual(result.items.map(item => item.image), ['https://cdn.example/talleres/nike/preview/3f/m__preview.jpg', null, null, null, null], 'URL absoluta de la imagen');
    assert.equal(DEFAULT_MODELS_PER_PAGE, 12);
});

test('la búsqueda acepta la lista interna de modelos con un tope propio y GraphQL expone totalModels', () => {
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/services/catalog-attribute.ts'), 'utf8');
    assert.match(service, /if \(input\.productIds\) qb\.andWhere\(input\.productIds\.length \? 'si\.productId IN \(:\.\.\.catalogProductIds\)' : '1=0'/);
    assert.match(service, /Math\.min\(input\.productIds \? 2000 : 100,/);
    // RNF-03: el producto se une también por si.productId; sin esa igualdad el término se evaluaba en un producto cruzado.
    assert.match(service, /product\.id=variant\."productId" AND product\.id=si\.productId/);
    assert.match(service, /addSelect\('count\(\*\)', 'variantCount'\)/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/footwear-catalog/api/footwear-catalog.graphql.ts'), 'utf8');
    assert.match(schema, /totalModels: Int!/);
    assert.doesNotMatch(schema, /productIds/, 'productIds no se expone en la API');
});
