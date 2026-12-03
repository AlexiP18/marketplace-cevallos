const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { PublicCatalogService, DEFAULT_MODELS_PER_PAGE, MAX_MODELS_PER_PAGE, PUBLIC_CATALOG_CACHE_TTL_MS, PUBLIC_CATALOG_INVALIDATING_EVENTS } = require('../src/plugins/footwear-catalog/services/public-catalog.service');
const { ProductEvent, StockMovementEvent } = require('@vendure/core');
const { SellerProfileStatusChangedEvent } = require('../src/plugins/multivendor/events/seller-profile-status-changed.event');

/** CacheService en memoria, como InMemoryCacheStrategy: devuelve el mismo objeto guardado. */
function fakeCache() {
    const store = new Map(), sets = [];
    return { store, sets, get: async key => store.get(key), set: async (key, value, options) => { sets.push({ key, options }); store.set(key, value); }, invalidateTags: async () => store.clear() };
}
function fakeEvents() {
    const subscriptions = [];
    return { subscriptions, ofType: type => ({ subscribe: handler => subscriptions.push({ type, handler }) }), emit: type => subscriptions.filter(entry => entry.type === type).forEach(entry => entry.handler()) };
}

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
    const service = new PublicCatalogService(catalog, { getRepository: () => repository }, { getSaleableStockLevel: async () => 5 }, config, fakeCache(), fakeEvents());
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

test('RNF-03: la página sin stock se guarda 10 s; stock, perchas y estado del taller se leen en cada solicitud', async () => {
    const count = { search: 0, filters: 0, workshops: 0, rows: 0, find: 0, stock: 0 };
    let release, stock = 5;
    const hit = (variantId, productId) => ({ productVariantId: variantId, productId, sku: `S${variantId}`, productName: `M${productId}`, slug: 'm', priceWithTax: { value: 100 } });
    const catalog = {
        getSearchResults: async (_ctx, input) => {
            count.search++;
            if (release) await release;
            return input.groupByProduct ? [hit(2, 20), hit(1, 10)] : [hit(1, 10), hit(2, 20)];
        },
        getTotalCount: async () => 2,
        getVariantCount: async () => 2,
        filterValues: async () => { count.filters++; return { talla: ['38'] }; },
    };
    const repository = {
        query: async sql => {
            if (sql.includes('SELECT DISTINCT c.code')) { count.workshops++; return [{ code: 'nike', name: 'Nike' }]; }
            count.rows++;
            return [1, 2].map(id => ({ id, code: 'nike', workshop: 'Nike', shelves: stock ? ['A1'] : [], attributes: {} }));
        },
        find: async () => { count.find++; return [1, 2].map(id => ({ id, customFields: {} })); },
    };
    const cache = fakeCache(), events = fakeEvents();
    const service = new PublicCatalogService(catalog, { getRepository: () => repository }, { getSaleableStockLevel: async () => { count.stock++; return stock; } }, { assetOptions: { assetStorageStrategy: {} } }, cache, events);
    const ctx = { channelId: 1, languageCode: 'es', currencyCode: 'USD' };

    const first = await service.list(ctx, { take: 24, footwear: { talla: '38', color: 'NEGRO' } });
    assert.deepEqual(first.items.map(item => item.id), ['2', '1'], 'en el orden de los modelos');
    assert.deepEqual(cache.sets.map(entry => entry.options), [{ ttl: PUBLIC_CATALOG_CACHE_TTL_MS, tags: ['calzarte-public-catalog'] }]);
    assert.equal(PUBLIC_CATALOG_CACHE_TTL_MS, 10000);
    stock = 0;
    // Misma entrada con otro orden de claves: misma página guardada.
    const second = await service.list(ctx, { footwear: { color: 'NEGRO', talla: '38' }, take: 24 });
    assert.deepEqual([count.search, count.filters, count.workshops], [2, 1, 1], 'la búsqueda, los filtros y los talleres no se repiten');
    assert.deepEqual([count.rows, count.find, count.stock], [2, 2, 4], 'perchas, umbrales y stock se leen en cada solicitud');
    assert.deepEqual(second.items.map(item => [item.id, item.stockAvailable, item.shelves]), [['2', 0, []], ['1', 0, []]], 'sin stock desactualizado');
    assert.deepEqual(second.filters, { talla: ['38'] });
    assert.deepEqual(second.workshops, [{ code: 'nike', name: 'Nike' }]);
    assert.deepEqual([...cache.store.values()][0].hits.map(h => h.productVariantId), [2, 1], 'la página guardada no se modifica');

    // Otro idioma, otro canal u otro filtro: otra página.
    await service.list({ ...ctx, languageCode: 'en' }, { take: 24, footwear: { talla: '38', color: 'NEGRO' } });
    await service.list({ ...ctx, channelId: 2 }, { take: 24, footwear: { talla: '38', color: 'NEGRO' } });
    await service.list(ctx, { take: 24, footwear: { talla: '39', color: 'NEGRO' } });
    assert.equal(count.search, 8);

    // Con inStock (true o false) el resultado depende del saldo: nunca se guarda.
    const sets = cache.sets.length;
    for (const inStock of [true, true, false]) await service.list(ctx, { take: 24, inStock });
    assert.equal(count.search, 14);
    assert.equal(cache.sets.length, sets);

    // Un cambio de producto o del estado del taller invalida la página.
    service.onApplicationBootstrap();
    assert.deepEqual(events.subscriptions.map(entry => entry.type), PUBLIC_CATALOG_INVALIDATING_EVENTS);
    assert.ok(PUBLIC_CATALOG_INVALIDATING_EVENTS.includes(ProductEvent) && PUBLIC_CATALOG_INVALIDATING_EVENTS.includes(SellerProfileStatusChangedEvent));
    assert.ok(!PUBLIC_CATALOG_INVALIDATING_EVENTS.includes(StockMovementEvent), 'el stock no se guarda: no hace falta invalidar por movimientos');
    for (const type of [ProductEvent, SellerProfileStatusChangedEvent]) {
        const before = count.search;
        events.emit(type);
        await service.list(ctx, { take: 24, footwear: { talla: '38', color: 'NEGRO' } });
        assert.equal(count.search, before + 2, `${type.name} invalida la página`);
    }

    // Solicitudes simultáneas comparten una lectura; una página calculada antes de un cambio no se reutiliza después.
    events.emit(ProductEvent);
    let open; release = new Promise(resolve => { open = resolve; });
    const before = count.search;
    const together = [service.list(ctx, { take: 12 }), service.list(ctx, { take: 12 })];
    await new Promise(resolve => setImmediate(resolve));
    events.emit(ProductEvent);
    open(); release = undefined;
    await Promise.all(together);
    assert.equal(count.search, before + 2, 'dos solicitudes simultáneas, una sola búsqueda');
    await service.list(ctx, { take: 12 });
    assert.equal(count.search, before + 4, 'la página leída antes del cambio no se sirve después');
});

test('RNF-03: un fallo del almacenamiento de la caché no corta el catálogo ni el proceso', async () => {
    const hit = (variantId, productId) => ({ productVariantId: variantId, productId, sku: `S${variantId}`, productName: `M${productId}`, slug: 'm', priceWithTax: { value: 100 } });
    let searches = 0;
    const catalog = {
        getSearchResults: async () => { searches++; return [hit(1, 10)]; },
        getTotalCount: async () => 1,
        getVariantCount: async () => 1,
        filterValues: async () => ({}),
    };
    const repository = {
        query: async sql => sql.includes('SELECT DISTINCT c.code') ? [] : [{ id: 1, code: 'nike', workshop: 'Nike', shelves: ['A1'], attributes: {} }],
        find: async () => [{ id: 1, customFields: {} }],
    };
    const down = () => Promise.reject(new Error('redis caído'));
    const cache = { get: down, set: down, invalidateTags: down };
    const events = fakeEvents();
    const service = new PublicCatalogService(catalog, { getRepository: () => repository }, { getSaleableStockLevel: async () => 5 }, { assetOptions: { assetStorageStrategy: {} } }, cache, events);
    const ctx = { channelId: 1, languageCode: 'es', currencyCode: 'USD' };

    const unhandled = [];
    const onUnhandled = reason => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
        service.onApplicationBootstrap();
        for (let i = 0; i < 2; i++) {
            const page = await service.list(ctx, { take: 24 });
            assert.deepEqual(page.items.map(item => item.id), ['1'], 'la página se lee de la base');
        }
        assert.equal(searches, 4, 'sin caché, cada solicitud busca modelos y variantes');
        events.emit(ProductEvent);
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(unhandled, [], 'la invalidación fallida no deja un rechazo sin capturar');
    } finally {
        process.off('unhandledRejection', onUnhandled);
    }
});
