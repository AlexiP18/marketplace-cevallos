const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { jndaKey } = require('../src/plugins/multivendor/bank-accounts');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');

const profiles = [
    { id: 1, status: 'ACTIVE', calificacionArtesanalJnda: 'JNDA-0123 45' },
    { id: 2, status: 'REJECTED', calificacionArtesanalJnda: 'JNDA-777' },
    { id: 3, status: 'PENDING_APPROVAL', calificacionArtesanalJnda: 'A-55' },
];

function registration() {
    const service = Object.create(SellerRegistrationService.prototype);
    service.connection = { getRepository: () => ({ find: async () => profiles }) };
    return service;
}

test('ECOMM-136: la calificación JNDA se compara sin mayúsculas, espacios ni separadores', () => {
    assert.equal(jndaKey('jnda 0123-45'), jndaKey('JNDA-0123 45'));
    assert.equal(jndaKey('  '), '');
    assert.equal(jndaKey(null), '');
    assert.notEqual(jndaKey('A-55'), jndaKey('A-56'));
});

test('ECOMM-136: una calificación de otro taller no se acepta; las de talleres rechazados y la propia sí', async () => {
    const service = registration();
    assert.equal(await service.isJndaAvailable({}, 'jnda012345'), false);
    assert.equal(await service.isJndaAvailable({}, 'a 55'), false, 'un taller pendiente también la ocupa');
    assert.equal(await service.isJndaAvailable({}, 'JNDA-777'), true, 'el taller rechazado no cuenta');
    assert.equal(await service.isJndaAvailable({}, 'JNDA-0123-45', 1), true, 'el propio taller puede guardarla otra vez');
    assert.equal(await service.isJndaAvailable({}, ''), true, 'es opcional');
    await assert.rejects(service.assertJndaAvailable({}, 'JNDA 012345'), /ya está registrado para otro taller/);
});

test('ECOMM-136: al editar el taller tampoco se puede usar la calificación de otro', async () => {
    const profile = { id: '3', seller: { id: '2' }, channel: { id: '3' }, administrator: { id: '4' }, businessName: 'Taller', calificacionArtesanalJnda: 'A-55' };
    const saved = [];
    // ECOMM-162: sin ventas en curso, el superadministrador puede editar.
    const connection = { getRepository: () => ({ findOne: async () => profile, find: async () => profiles, save: async value => { saved.push(value); return value; }, query: async () => [{ count: 0 }] }) };
    const reg = registration();
    reg.connection = connection;
    const service = new SellerProfileService(connection, {}, reg, {}, {}, {}, {});
    const ctx = { channelId: '3', activeUserId: 'u1', userHasAllPermissions: () => true };
    await assert.rejects(service.update(ctx, { id: '3', tax: { calificacionArtesanalJnda: 'jnda-012345' } }), /ya está registrado para otro taller/);
    await service.update(ctx, { id: '3', tax: { calificacionArtesanalJnda: '  B-1  ' } });
    assert.equal(saved.at(-1).calificacionArtesanalJnda, 'B-1');
    await service.update(ctx, { id: '3', tax: { calificacionArtesanalJnda: '' } });
    assert.equal(saved.at(-1).calificacionArtesanalJnda, null);
});

test('ECOMM-136: el registro valida la calificación; ECOMM-176 (B3): sin consulta pública que revele números ajenos', () => {
    const fs = require('node:fs');
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/services/seller-registration.service.ts'), 'utf8');
    assert.match(source, /await this\.assertJndaAvailable\(ctx, input\.tax\.calificacionArtesanalJnda\)/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/api/shop.graphql.ts'), 'utf8');
    assert.doesNotMatch(schema, /sellerJndaAvailable|sellerBankAccountAvailable/);
    const { RATE_LIMIT_RULES } = require('../src/plugins/security/rate-limit');
    assert.equal(RATE_LIMIT_RULES.sellerJndaAvailable, undefined);
    assert.equal(RATE_LIMIT_RULES.sellerBankAccountAvailable, undefined);
});
