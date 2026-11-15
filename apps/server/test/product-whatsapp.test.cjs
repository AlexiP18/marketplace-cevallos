const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { ShopSellerRegistrationResolver } = require('../src/plugins/multivendor/api/shop-seller-registration.resolver');

function makeService(rows) {
    const calls = [];
    const connection = { getRepository: () => ({ query: async (sql, params) => (calls.push({ sql, params }), rows) }) };
    const service = new SellerProfileService(connection, {}, {}, {}, {}, {}, {});
    return { service, calls };
}
const row = (productId, values) => ({ productId, slug: 'nike', name: 'Nike', socialLinks: null, contactPhone: '', showWhatsapp: true, ...values });

test('elige el WhatsApp del taller o su celular, y respeta si lo ocultó (ECOMM-72)', async () => {
    const { service, calls } = makeService([
        row(1, { socialLinks: JSON.stringify({ whatsapp: '097 897 8465' }), contactPhone: '096 264 6958' }),
        row(2, { contactPhone: '096 264 6958' }),
        row(3, { contactPhone: '096 264 6958', showWhatsapp: false }),
        row(4, { socialLinks: '{no es json', contactPhone: '032 345 678' }),
    ]);
    const contacts = await service.productWorkshopContacts({ channelId: 1 }, ['1', '2', '3', '4', '2']);
    assert.deepEqual(contacts, [
        { productId: '1', workshopSlug: 'nike', workshopName: 'Nike', whatsapp: '593978978465' },
        { productId: '2', workshopSlug: 'nike', workshopName: 'Nike', whatsapp: '593962646958' },
    ]);
    assert.deepEqual(calls[0].params, [[1, 2, 3, 4], 1], 'ids únicos y canal de la tienda');
    assert.match(calls[0].sql, /sp\.status = 'ACTIVE'/);
    assert.match(calls[0].sql, /count\(\*\)[\s\S]*= 1/, 'exige un único taller dueño');
});

test('ignora ids inválidos, limita a 100 y no consulta sin ids', async () => {
    const { service, calls } = makeService([]);
    assert.deepEqual(await service.productWorkshopContacts({ channelId: 1 }, ['x', '1;drop', '']), []);
    assert.equal(calls.length, 0);
    await service.productWorkshopContacts({ channelId: 1 }, Array.from({ length: 150 }, (_, i) => String(i + 1)));
    assert.equal(calls[0].params[0].length, 100);
});

test('la consulta es pública', () => {
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopSellerRegistrationResolver.prototype.productWorkshopContacts), ['Public']);
});
