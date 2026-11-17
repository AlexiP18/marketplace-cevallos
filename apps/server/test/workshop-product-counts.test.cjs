const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { ShopSellerRegistrationResolver } = require('../src/plugins/multivendor/api/shop-seller-registration.resolver');

test('cuenta los productos publicados de cada taller con las reglas de la tienda (ECOMM-89)', async () => {
    const calls = [];
    const connection = { getRepository: () => ({ query: async (sql, params) => (calls.push({ sql, params }), [{ workshopSlug: 'nike', products: '5' }, { workshopSlug: 'wonderland', products: 3 }]) }) };
    const service = new SellerProfileService(connection, {}, {}, {}, {}, {}, {});
    assert.deepEqual(await service.workshopProductCounts({ channelId: 1 }), [{ workshopSlug: 'nike', products: 5 }, { workshopSlug: 'wonderland', products: 3 }]);
    const { sql, params } = calls[0];
    assert.deepEqual(params, [1], 'solo el canal de la tienda');
    assert.match(sql, /count\(DISTINCT p\.id\)/, 'productos, no variantes');
    assert.match(sql, /sp\.status = 'ACTIVE'/);
    assert.match(sql, /p\."deletedAt" IS NULL AND p\.enabled/);
    assert.match(sql, /visible\."channelId" = \$1/, 'visible en la tienda');
    assert.match(sql, /v\.enabled AND v\."deletedAt" IS NULL/, 'con alguna variante activa en la tienda');
    assert.match(sql, /WHERE o\."productId" = p\.id\) = 1/, 'de un único taller, como el catálogo público');
});

test('la tienda lee el conteo sin sesión', () => {
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopSellerRegistrationResolver.prototype.workshopProductCounts), ['Public']);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/api/shop.graphql.ts'), 'utf8');
    assert.match(schema, /workshopProductCounts: \[WorkshopProductCount!\]!/);
    assert.match(schema, /type WorkshopProductCount \{\s*workshopSlug: String!\s*products: Int!\s*\}/);
});
