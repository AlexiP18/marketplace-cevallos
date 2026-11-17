const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { ShopSellerRegistrationResolver } = require('../src/plugins/multivendor/api/shop-seller-registration.resolver');

test('la tienda recibe solo los nombres de las instituciones activas, limpios (ECOMM-92)', async () => {
    let options;
    const repository = { find: async value => { options = value; return [
        { id: 1, name: 'ASOCIACION MUTUALISTA   DE AHORRO        MUTUALISTA' }, { id: 2, name: ' Banco Pichincha ' }, { id: 3, name: 'Banco Pichincha' }, { id: 4, name: '   ' },
    ]; } };
    const service = new SellerProfileService({ getRepository: () => repository }, {}, {}, {}, {}, {}, {});
    assert.deepEqual(await service.activeFinancialInstitutionNames({}), ['ASOCIACION MUTUALISTA DE AHORRO MUTUALISTA', 'Banco Pichincha']);
    assert.deepEqual(options.where, { active: true }, 'solo activas');
    assert.deepEqual(options.select, { id: true, name: true }, 'sin RUC ni otros datos');
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopSellerRegistrationResolver.prototype.financialInstitutionNames), ['Public']);
});
