const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { ShopProductWorkshopResolver, ShopSellerRegistrationResolver } = require('../src/plugins/multivendor/api/shop-seller-registration.resolver');

const profiles = [
    { id: '1', slug: 'nike', previousSlugs: ['nike-ecuador'], status: 'ACTIVE', channel: { id: '6' } },
    { id: '2', slug: 'pendiente', status: 'PENDING_APPROVAL', channel: { id: '7' } },
    { id: '3', slug: 'suspendido', status: 'SUSPENDED', channel: { id: '8' } },
];
const products = { '10': ['1', '6'], '11': ['1', '8'], '12': ['1'], '13': ['1', '6', '7'] };

/** Repositorios en memoria que aplican los filtros `where` que usa el servicio. */
function makeService() {
    const queries = [];
    const connection = { getRepository: (_ctx, entity) => ({
        findOne: async options => {
            queries.push(options);
            if (entity.name === 'Product') return products[options.where.id] ? { id: options.where.id, channels: products[options.where.id].map(id => ({ id })) } : null;
            return profiles.find(p => p.slug === options.where.slug && (!options.where.status || p.status === options.where.status)) ?? null;
        },
        // ECOMM-184: un slug anterior del taller también lo encuentra (la tienda redirige al actual).
        createQueryBuilder: () => {
            let slugs = [];
            const chain = { leftJoinAndSelect: () => chain, where: () => chain, andWhere: (_sql, params) => { slugs = JSON.parse(params.slugs); return chain; },
                getOne: async () => profiles.find(p => p.status === 'ACTIVE' && (p.previousSlugs ?? []).some(old => slugs.includes(old))) ?? null };
            return chain;
        },
        find: async options => {
            queries.push(options);
            const ids = options.where.channel.id._value.map(String);
            return profiles.filter(p => ids.includes(p.channel.id));
        },
    }) };
    return { service: new SellerProfileService(connection, {}, {}, {}, {}, {}, {}), queries };
}

test('el perfil público por slug solo responde con talleres activos', async () => {
    const { service, queries } = makeService();
    assert.equal((await service.findActiveBySlug({}, ' NIKE ')).id, '1');
    assert.equal(queries[0].where.status, 'ACTIVE');
    assert.equal(await service.findActiveBySlug({}, 'pendiente'), null);
    assert.equal(await service.findActiveBySlug({}, 'suspendido'), null);
    assert.equal(await service.findActiveBySlug({}, ''), null);
    assert.equal(await service.findActiveBySlug({}, 'x'.repeat(300)), null);
    assert.equal((await service.findActiveBySlug({}, 'nike-ecuador'))?.slug, 'nike', 'slug anterior: devuelve el taller con su slug actual');
    // Solo se cargan las relaciones públicas: ni la cuenta del administrador ni el vendedor.
    assert.deepEqual(queries[0].relations, ['channel', 'logo']);
});

test('el taller de un producto exige un único dueño activo', async () => {
    const { service } = makeService();
    assert.equal((await service.findActiveOwnerOfProduct({}, '10')).slug, 'nike');
    assert.equal(await service.findActiveOwnerOfProduct({}, '11'), null, 'dueño suspendido');
    assert.equal(await service.findActiveOwnerOfProduct({}, '12'), null, 'solo en el canal por defecto');
    assert.equal(await service.findActiveOwnerOfProduct({}, '13'), null, 'más de un taller dueño');
    assert.equal(await service.findActiveOwnerOfProduct({}, '99'), null, 'producto inexistente');
});

test('las consultas públicas de la Shop API usan las variantes que filtran por estado', async () => {
    const calls = [];
    const sellerProfileService = {
        findActiveBySlug: async (_ctx, slug) => { calls.push(['slug', slug]); return null; },
        findActiveOwnerOfProduct: async (_ctx, id) => { calls.push(['product', id]); return null; },
    };
    await new ShopSellerRegistrationResolver({}, sellerProfileService).sellerProfileBySlug({}, 'nike');
    await new ShopProductWorkshopResolver(sellerProfileService).workshop({}, { id: '10' });
    assert.deepEqual(calls, [['slug', 'nike'], ['product', '10']]);
});
