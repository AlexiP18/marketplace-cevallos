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
    assert.deepEqual(options.select, { id: true, name: true, kind: true, ruc: true }, 'el tipo y el RUC solo ordenan (ECOMM-95); la respuesta son nombres');
    assert.deepEqual(Reflect.getMetadata('__permissions__', ShopSellerRegistrationResolver.prototype.financialInstitutionNames), ['Public']);
});

test('los bancos van primero, luego las cooperativas del segmento 1 y después el resto (ECOMM-95)', async () => {
    const { segmentOneCooperativeRucs } = require('../src/plugins/multivendor/segment-one-cooperatives');
    const segmentOne = [...segmentOneCooperativeRucs][0];
    const repository = { find: async () => [
        { id: 1, name: 'ASOCIACION MUTUALISTA AMBATO', kind: 'MUTUALISTA', ruc: null },
        { id: 2, name: 'BANCO PICHINCHA C.A.', kind: 'BANCO_PRIVADO', ruc: null },
        { id: 3, name: 'COOPERATIVA PEQUEÑA', kind: 'COOPERATIVA', ruc: '1790000000001' },
        { id: 4, name: 'COOPERATIVA GRANDE', kind: 'COOPERATIVA', ruc: segmentOne },
        { id: 5, name: 'BANECUADOR B.P.', kind: 'BANCO_PUBLICO', ruc: null },
    ] };
    const service = new SellerProfileService({ getRepository: () => repository }, {}, {}, {}, {}, {}, {});
    assert.deepEqual(await service.activeFinancialInstitutionNames({}), ['BANCO PICHINCHA C.A.', 'BANECUADOR B.P.', 'COOPERATIVA GRANDE', 'ASOCIACION MUTUALISTA AMBATO', 'COOPERATIVA PEQUEÑA']);
});
