const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { phoneKey, sellerPhones } = require('../src/plugins/multivendor/bank-accounts');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');

const profiles = [
    { id: 1, status: 'ACTIVE', contactPhone: '096 111 1111', taxContactPhone: '096 111 1111', adminPhone: '098 222 2222', socialLinks: { whatsapp: '099 333 3333' } },
    { id: 2, status: 'REJECTED', contactPhone: '097 444 4444', taxContactPhone: '097 444 4444', adminPhone: '097 444 4444', socialLinks: {} },
    { id: 3, status: 'PENDING_APPROVAL', contactPhone: '095 555 5555', taxContactPhone: '095 555 5555', adminPhone: '095 666 6666', socialLinks: null },
];

function registration() {
    const service = Object.create(SellerRegistrationService.prototype);
    service.connection = { getRepository: () => ({ find: async () => profiles }) };
    return service;
}

test('ECOMM-183: los celulares se comparan solo por sus dígitos', () => {
    assert.equal(phoneKey('096 111 1111'), phoneKey('0961111111'));
    assert.equal(phoneKey(null), '');
    assert.deepEqual(sellerPhones(profiles[0]), ['096 111 1111', '096 111 1111', '098 222 2222', '099 333 3333']);
    assert.deepEqual(sellerPhones(profiles[2]), ['095 555 5555', '095 555 5555', '095 666 6666']);
});

test('ECOMM-183: un celular de otro taller (negocio, tributario, administrador o WhatsApp) no se acepta', async () => {
    const service = registration();
    for (const phone of ['0961111111', '098 222 2222', '099 333 3333', '095 666 6666']) {
        await assert.rejects(service.assertPhonesAvailable({}, [phone]), /ya está registrado para otro taller/, phone);
    }
    await service.assertPhonesAvailable({}, ['097 444 4444'], undefined);
    await service.assertPhonesAvailable({}, ['096 111 1111', '098 222 2222'], 1);
    await service.assertPhonesAvailable({}, ['090 000 0000', '090 000 0000', null, '']);
});

test('ECOMM-183: el registro valida los celulares antes de crear nada', () => {
    const source = require('node:fs').readFileSync(path.join(__dirname, '../src/plugins/multivendor/services/seller-registration.service.ts'), 'utf8');
    assert.match(source, /await this\.assertPhonesAvailable\(ctx, \[input\.business\.contactPhone, input\.tax\.contactPhone, input\.administrator\.contactPhone, input\.business\.socialLinks\?\.whatsapp\]\)/);
});

test('ECOMM-183: al editar solo se comprueban los celulares nuevos o cambiados', async () => {
    const profile = { id: '3', seller: { id: '2' }, channel: { id: '3' }, administrator: { id: '4' }, businessName: 'Taller', ...profiles[2], socialLinks: {} };
    const saved = [];
    const connection = { getRepository: () => ({ findOne: async () => profile, find: async () => profiles, save: async value => { saved.push(value); return value; }, query: async () => [{ count: 0 }] }) };
    const reg = registration();
    reg.connection = connection;
    const service = new SellerProfileService(connection, {}, reg, {}, {}, {}, {});
    const ctx = { channelId: '3', activeUserId: 'u1', userHasAllPermissions: () => true };
    await assert.rejects(service.update(ctx, { id: '3', business: { contactPhone: '0981111111'.replace('098', '096') } }), /096 111 1111 ya está registrado para otro taller/);
    await assert.rejects(service.update(ctx, { id: '3', business: { socialLinks: { whatsapp: '0993333333' } } }), /ya está registrado/);
    await service.update(ctx, { id: '3', business: { contactPhone: '0955555555' } });
    await service.update(ctx, { id: '3', tax: { contactPhone: '0957777777' } });
    assert.equal(saved.at(-1).taxContactPhone, '095 777 7777');
});
