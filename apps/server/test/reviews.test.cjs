const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const rules = require('../src/plugins/reviews/review-rules');
const { ReviewService } = require('../src/plugins/reviews/services/review.service');
const { ShopReviewResolver, AdminReviewResolver } = require('../src/plugins/reviews/api/review.resolver');

const PURCHASE_SQL = /FROM "order" o/;

/** Repositorio en memoria: reseñas guardadas y si la consulta de compra encuentra un pedido. */
function fakeService({ reviews = [], purchased = false, ownerOfProduct = { id: 7, channel: { id: 3 } }, ownProfile = { id: 7 } } = {}) {
    const store = reviews.map(review => ({ ...review }));
    const queries = [];
    let nextId = 100;
    const matches = (review, where) => Object.entries(where).every(([key, value]) => review[key] === value);
    const repo = {
        findOne: async ({ where }) => store.find(review => matches(review, where)) ?? null,
        create: value => ({ ...value }),
        save: async value => {
            const saved = { ...value, id: value.id ?? nextId++ };
            const index = store.findIndex(review => review.id === saved.id);
            if (index >= 0) store[index] = saved; else store.push(saved);
            return saved;
        },
        remove: async value => { store.splice(store.findIndex(review => review.id === value.id), 1); },
        query: async (sql, params) => {
            queries.push({ sql, params });
            if (PURCHASE_SQL.test(sql)) return purchased ? [{ '?column?': 1 }] : [];
            if (/count\(\*\)::int AS total/.test(sql)) return [{ total: 0 }];
            return [];
        },
    };
    const connection = { getRepository: () => repo };
    const customers = { findOneByUserId: async (_ctx, userId) => (userId === 'u-maria' ? { id: 11 } : userId === 'u-luis' ? { id: 12 } : null) };
    const sellerProfiles = {
        findActiveOwnerOfProduct: async () => ownerOfProduct,
        findActiveBySlug: async (_ctx, slug) => (slug === 'nike' ? { id: 7, channel: { id: 3 } } : null),
        findByChannel: async () => ownProfile,
    };
    return { service: new ReviewService(connection, customers, sellerProfiles), store, queries };
}

const shopper = userId => ({ activeUserId: userId, languageCode: 'es', userHasAllPermissions: () => false });
const warehouse = { channelId: 3, languageCode: 'es', userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
const superadmin = { channelId: 1, languageCode: 'es', userHasAllPermissions: () => true };
const body = 'Muy cómodos, la talla exacta y buen acabado.';

test('limpia y valida la reseña: calificación entera, título solo en productos y largo del comentario', () => {
    assert.equal(rules.cleanReviewText('  Hola\u0007   mundo \n\n\n\n otra   línea ', true), 'Hola mundo\n\notra línea');
    assert.equal(rules.cleanReviewText('Título\ncon salto', false), 'Título con salto');
    assert.equal(rules.cleanReviewText(42, true), '');
    assert.match(rules.validateReviewInput({ rating: 0, body }, 'PRODUCT').error, /1 a 5/);
    assert.match(rules.validateReviewInput({ rating: 4.5, body }, 'PRODUCT').error, /1 a 5/);
    assert.match(rules.validateReviewInput({ rating: 5, body: 'corto' }, 'PRODUCT').error, /al menos 10/);
    assert.match(rules.validateReviewInput({ rating: 5, body: 'x'.repeat(2001) }, 'PRODUCT').error, /2000/);
    assert.match(rules.validateReviewInput({ rating: 5, title: 'x'.repeat(121), body }, 'PRODUCT').error, /120/);
    assert.deepEqual(rules.validateReviewInput({ rating: '4', title: ' Buenos ', body }, 'PRODUCT').value, { rating: 4, title: 'Buenos', body });
    assert.equal(rules.validateReviewInput({ rating: 4, title: 'Ignorado', body }, 'WORKSHOP').value.title, '');
});

test('publica el autor como «Nombre I.» y resume las calificaciones', () => {
    assert.equal(rules.authorDisplayName('María José', 'sánchez'), 'María S.');
    assert.equal(rules.authorDisplayName('Luis', ''), 'Luis');
    assert.equal(rules.authorDisplayName('', 'Guamán'), 'Cliente');
    assert.deepEqual(rules.summarizeRatings([{ rating: 5, count: 2 }, { rating: 4, count: '1' }, { rating: 9, count: 3 }]), { count: 3, average: 4.7, distribution: [0, 0, 0, 1, 2] });
    assert.deepEqual(rules.summarizeRatings([]), { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] });
});

test('solo opina quien inició sesión y compró el producto o en el taller', async () => {
    const { service, queries } = fakeService();
    assert.deepEqual(await service.eligibility(shopper('u-maria'), 'PRODUCT', 'abc'), { canReview: false, reason: 'UNAVAILABLE', myReview: null });
    assert.equal((await service.eligibility(shopper(undefined), 'PRODUCT', '88')).reason, 'LOGIN_REQUIRED');
    assert.equal((await service.eligibility(shopper('u-maria'), 'PRODUCT', '88')).reason, 'NOT_PURCHASED');
    assert.equal((await service.eligibility(shopper('u-maria'), 'WORKSHOP', 'otro')).reason, 'UNAVAILABLE');
    const purchase = queries.filter(entry => PURCHASE_SQL.test(entry.sql));
    assert.match(purchase[0].sql, /o\.type <> 'Aggregate'/);
    assert.match(purchase[0].sql, /v\."productId" = \$3/);
    assert.deepEqual(purchase[0].params, [11, [...rules.PURCHASED_ORDER_STATES], 88]);
    assert.ok(!rules.PURCHASED_ORDER_STATES.includes('ArrangingPayment'));
    await service.eligibility(shopper('u-maria'), 'WORKSHOP', 'nike');
    const workshop = queries.filter(entry => PURCHASE_SQL.test(entry.sql)).at(-1);
    assert.match(workshop.sql, /l\."sellerChannelId" = \$3/);
    assert.equal(workshop.params[2], 3);

    const buyer = fakeService({ purchased: true }).service;
    assert.deepEqual(await buyer.eligibility(shopper('u-maria'), 'PRODUCT', '88'), { canReview: true, reason: null, myReview: null });
});

test('rechaza a quien no compró y guarda una sola reseña editable por cliente', async () => {
    const outsider = fakeService().service;
    await assert.rejects(outsider.submit(shopper('u-maria'), 'PRODUCT', '88', { rating: 5, body }), /Solo quienes compraron este producto/);
    await assert.rejects(outsider.submit(shopper(undefined), 'PRODUCT', '88', { rating: 5, body }), /not currently authorized|Forbidden/i);
    await assert.rejects(outsider.submit(shopper('u-maria'), 'PRODUCT', '88', { rating: 7, body }), /1 a 5/);

    const { service, store } = fakeService({ purchased: true });
    const created = await service.submit(shopper('u-maria'), 'PRODUCT', '88', { rating: 4, title: 'Buenos', body });
    assert.equal(created.status, 'PUBLISHED');
    assert.equal(created.sellerProfileId, 7);
    const edited = await service.submit(shopper('u-maria'), 'PRODUCT', '88', { rating: 5, title: 'Excelentes', body });
    assert.equal(edited.id, created.id);
    assert.equal(store.length, 1);
    assert.equal(store[0].rating, 5);
});

test('editar una reseña oculta no la vuelve a publicar y solo su autor la elimina', async () => {
    const hidden = { id: 1, kind: 'PRODUCT', productId: 88, sellerProfileId: 7, customerId: 11, rating: 2, title: '', body, status: 'HIDDEN', hiddenReason: 'Datos personales' };
    const { service, store } = fakeService({ reviews: [hidden] });
    const edited = await service.submit(shopper('u-maria'), 'PRODUCT', '88', { rating: 3, body });
    assert.equal(edited.status, 'HIDDEN');
    assert.equal(edited.hiddenReason, 'Datos personales');
    await assert.rejects(service.deleteOwn(shopper('u-luis'), '1'), /not currently authorized|Forbidden/i);
    assert.equal(await service.deleteOwn(shopper('u-maria'), '1'), true);
    assert.equal(store.length, 0);
});

test('la lista pública y el resumen solo cuentan reseñas publicadas', async () => {
    const { service, queries } = fakeService();
    await service.publicList(shopper(undefined), 'WORKSHOP', 'nike', { take: 500, skip: -3 });
    await service.summary(shopper(undefined), 'PRODUCT', '88');
    for (const entry of queries) assert.match(entry.sql, /r\.status = 'PUBLISHED'/);
    assert.deepEqual(queries[0].params.slice(-2), [rules.REVIEW_LIMITS.pageMax, 0]);
    assert.deepEqual(await service.publicList(shopper(undefined), 'WORKSHOP', 'otro'), { items: [], totalItems: 0 });
});

test('el almacén ve, responde y modera solo las suyas; el superadministrador modera todas pero no responde', async () => {
    const review = { id: 1, kind: 'WORKSHOP', productId: null, sellerProfileId: 7, customerId: 11, rating: 5, title: '', body, status: 'PUBLISHED', hiddenReason: null };
    const { service, queries, store } = fakeService({ reviews: [review] });
    await service.adminList(warehouse, { status: 'HIDDEN' });
    assert.match(queries.at(-1).sql, /r\."sellerProfileId" = \$1 AND r\.status = \$2/);
    await service.adminList(superadmin, {});
    assert.match(queries.at(-1).sql, /WHERE TRUE/);

    await assert.rejects(service.setStatus(warehouse, '1', 'HIDDEN', '  '), /por qué se oculta/);
    await service.setStatus(warehouse, '1', 'HIDDEN', 'Lenguaje ofensivo');
    assert.deepEqual([store[0].status, store[0].hiddenReason], ['HIDDEN', 'Lenguaje ofensivo']);
    await service.setStatus(superadmin, '1', 'PUBLISHED');
    assert.deepEqual([store[0].status, store[0].hiddenReason], ['PUBLISHED', null]);
    await service.respond(warehouse, '1', '  Gracias por tu compra.  ');
    assert.equal(store[0].response, 'Gracias por tu compra.');
    assert.ok(store[0].respondedAt instanceof Date);
    await service.respond(warehouse, '1', '');
    assert.deepEqual([store[0].response, store[0].respondedAt], [null, null]);
    await assert.rejects(fakeService({ reviews: [review], ownProfile: null }).service.respond(superadmin, '1', 'Hola'), /Solo el taller/);

    const other = fakeService({ reviews: [{ ...review, sellerProfileId: 9 }] }).service;
    await assert.rejects(other.respond(warehouse, '1', 'Hola'), /not currently authorized|Forbidden/i);
    await assert.rejects(other.setStatus(warehouse, '1', 'HIDDEN', 'Spam'), /not currently authorized|Forbidden/i);
});

test('lectura pública, escritura con sesión y moderación con UpdateSeller', () => {
    const permissions = (resolver, name) => Reflect.getMetadata('__permissions__', resolver.prototype[name]);
    for (const name of ['productReviews', 'productReviewSummary', 'productReviewEligibility', 'workshopReviews', 'workshopReviewSummary', 'workshopReviewEligibility']) {
        assert.deepEqual(permissions(ShopReviewResolver, name), ['Public'], name);
    }
    for (const name of ['submitProductReview', 'submitWorkshopReview', 'deleteMyReview']) assert.deepEqual(permissions(ShopReviewResolver, name), ['Authenticated'], name);
    for (const name of ['marketplaceReviews', 'respondToReview', 'setReviewStatus']) assert.deepEqual(permissions(AdminReviewResolver, name), ['UpdateSeller'], name);
});
