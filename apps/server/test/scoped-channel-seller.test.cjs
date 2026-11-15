const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { ScopedChannelSellerResolver } = require('../src/plugins/multivendor/api/scoped-channel-seller.resolver');

const nike = { id: 6, seller: { id: 6 } };
function makeResolver() {
    const calls = [];
    const channelService = {
        findAll: async (ctx, options, relations) => relations
            ? (calls.push(['channelSellers', options.filter.id.in, relations]), { items: [nike], totalItems: 1 })
            : (calls.push(['channels', options]), { items: [], totalItems: 0 }),
        findOne: async (ctx, id) => ({ id }),
    };
    const sellerService = { findAll: async (ctx, options) => (calls.push(['sellers', options]), { items: [], totalItems: 0 }), findOne: async (ctx, id) => ({ id }) };
    return { resolver: new ScopedChannelSellerResolver(channelService, sellerService), calls };
}
const ctx = (superadmin, channelIds = []) => ({
    userHasAllPermissions: perms => superadmin && perms.includes('SuperAdmin'),
    session: { user: { channelPermissions: channelIds.map(id => ({ id, permissions: [] })) } },
});

test('un almacén solo lista su canal y su vendedor aunque pida otros filtros u OR', async () => {
    const { resolver, calls } = makeResolver();
    await resolver.channels(ctx(false, [6]), { options: { filter: { code: { eq: 'wonderland' } }, filterOperator: 'OR', take: 5 } });
    await resolver.sellers(ctx(false, [6]), { options: { filter: { id: { in: ['1', '4'] } }, filterOperator: 'OR' } });
    assert.deepEqual(calls[0], ['channels', { filter: { code: { eq: 'wonderland' }, id: { in: ['6'] } }, filterOperator: 'AND', take: 5 }]);
    assert.deepEqual(calls[1], ['channelSellers', ['6'], ['seller']]);
    assert.deepEqual(calls[2], ['sellers', { filter: { id: { in: ['6'] } }, filterOperator: 'AND' }]);
});

test('un usuario sin canales no recibe ningún canal ni vendedor', async () => {
    const { resolver, calls } = makeResolver();
    await resolver.channels(ctx(false), {});
    await resolver.sellers(ctx(false), {});
    assert.deepEqual(calls.map(([name, options]) => [name, options.filter.id.in]), [['channels', ['-1']], ['sellers', ['-1']]]);
});

test('el detalle de otro canal o vendedor devuelve null; el propio y el superadministrador sí lo obtienen', async () => {
    const { resolver } = makeResolver();
    assert.equal(await resolver.channel(ctx(false, [6]), { id: '4' }), null);
    assert.equal(await resolver.seller(ctx(false, [6]), { id: '4' }), null);
    assert.deepEqual(await resolver.channel(ctx(false, [6]), { id: '6' }), { id: '6' });
    assert.deepEqual(await resolver.seller(ctx(false, [6]), { id: '6' }), { id: '6' });
    assert.deepEqual(await resolver.seller(ctx(true, [1]), { id: '4' }), { id: '4' });
});

test('el superadministrador conserva las consultas sin restricción', async () => {
    const { resolver, calls } = makeResolver();
    const options = { filter: { code: { eq: 'wonderland' } }, filterOperator: 'OR' };
    await resolver.channels(ctx(true, [1]), { options });
    await resolver.sellers(ctx(true, [1]), { options });
    assert.equal(calls[0][1], options);
    assert.equal(calls[1][1], options);
});

test('las consultas mantienen los permisos de Vendure', () => {
    const proto = ScopedChannelSellerResolver.prototype;
    for (const name of ['channels', 'channel']) assert.deepEqual(Reflect.getMetadata('__permissions__', proto[name]), ['ReadSettings', 'ReadChannel'], name);
    for (const name of ['sellers', 'seller']) assert.deepEqual(Reflect.getMetadata('__permissions__', proto[name]), ['ReadSeller'], name);
});
