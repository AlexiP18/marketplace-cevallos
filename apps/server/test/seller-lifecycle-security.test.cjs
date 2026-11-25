const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { sellerLoginBlock, SellerStatusAuthenticationStrategy } = require('../src/plugins/multivendor/seller-status-authentication');
const { RateLimiter, RATE_LIMIT_RULES } = require('../src/plugins/security/rate-limit');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

test('S1: solo un taller activo inicia sesión; los usuarios que no son de un taller no cambian', async () => {
    assert.equal(sellerLoginBlock([]), null, 'superadministrador o administrador de la plataforma');
    assert.equal(sellerLoginBlock(['ACTIVE']), null);
    assert.equal(sellerLoginBlock(['SUSPENDED', 'ACTIVE']), null, 'personal de otro taller activo');
    assert.match(sellerLoginBlock(['PENDING_APPROVAL']), /en revisión/);
    assert.match(sellerLoginBlock(['REJECTED']), /no fue aprobada/);
    assert.match(sellerLoginBlock(['SUSPENDED']), /suspendido/);

    const strategy = new SellerStatusAuthenticationStrategy();
    assert.equal(strategy.name, 'native', 'reemplaza al inicio de sesión de Vendure');
    const user = { id: 9 };
    strategy.native = { authenticate: async () => user };
    strategy.connection = { getRepository: () => ({ query: async () => [{ status: 'PENDING_APPROVAL' }] }) };
    await assert.rejects(strategy.authenticate({}, { username: 'taller@x.ec', password: 'x' }), /en revisión/);
    strategy.connection = { getRepository: () => ({ query: async () => [{ status: 'ACTIVE' }] }) };
    assert.equal(await strategy.authenticate({}, { username: 'taller@x.ec', password: 'x' }), user);
    strategy.native = { authenticate: async () => false };
    assert.equal(await strategy.authenticate({}, { username: 'taller@x.ec', password: 'mal' }), false);
});

test('S1: rechazar o suspender cierra las sesiones, y la bodega exige un taller activo', () => {
    const profiles = read('plugins/multivendor/services/seller-profile.service.ts');
    for (const method of ['async reject', 'async suspend']) {
        const body = profiles.slice(profiles.indexOf(method), profiles.indexOf('return profile;', profiles.indexOf(method)));
        assert.match(body, /await this\.revokeSellerSessions\(ctx, profile\);/, method);
    }
    assert.match(read('plugins/warehouse/services/warehouse.service.ts'), /if \(profile\.status !== 'ACTIVE' && !ctx\.userHasAllPermissions\(\[Permission\.SuperAdmin\]\)\) throw new ForbiddenError\(\);/);
    assert.match(read('plugins/multivendor/multivendor.plugin.ts'), /new SellerStatusAuthenticationStrategy\(\),\s*\.\.\.config\.authOptions\.adminAuthenticationStrategy\.filter\(strategy => strategy\.name !== 'native'\)/);
    assert.match(read('migrations/1791778600000-revoke-inactive-seller-sessions.ts'), /HAVING bool_and\(status <> 'ACTIVE'\)/);
});

test('S7 y S8: el registro público no toma assets existentes ni confirma si el correo existe', () => {
    const registration = read('plugins/multivendor/services/seller-registration.service.ts');
    assert.match(registration, /if \(input\.business\?\.logoAssetId && ctx\.apiType !== 'admin'\)/);
    assert.match(registration, /ctx\.apiType === 'admin'\s*\? 'Este correo ya está registrado\./);
    assert.match(registration, /: 'No pudimos registrar el taller con ese correo\./);
});

test('S5: límite de intentos por identificador y topes globales de registro', () => {
    const limiter = new RateLimiter();
    const now = Date.now();
    for (let i = 0; i < 10; i++) assert.equal(limiter.allow('login', { username: 'Ana@X.ec' }, '', now + i), true);
    assert.equal(limiter.allow('login', { username: 'ana@x.ec' }, '', now + 11), false, 'sin distinguir mayúsculas');
    assert.equal(limiter.allow('login', { username: 'otra@x.ec' }, '', now + 12), true, 'otra cuenta no se afecta');
    assert.equal(limiter.allow('login', { username: 'ana@x.ec' }, '', now + 16 * 60_000), true, 'la ventana se renueva');

    const sellers = new RateLimiter();
    for (let i = 0; i < 20; i++) assert.equal(sellers.allow('registerSeller', { input: { administrator: { emailAddress: `t${i}@x.ec` } } }, '', now), true);
    assert.equal(sellers.allow('registerSeller', { input: { administrator: { emailAddress: 'nuevo@x.ec' } } }, '', now), false, 'tope global por hora');

    const proofs = new RateLimiter();
    for (let i = 0; i < 20; i++) proofs.allow('submitActiveOrderPaymentProof', {}, 'Bearer a', now);
    assert.equal(proofs.allow('submitActiveOrderPaymentProof', {}, 'Bearer a', now), false);
    assert.equal(proofs.allow('submitActiveOrderPaymentProof', {}, 'Bearer b', now), true, 'por sesión');
    assert.equal(limiter.allow('addItemToOrder', {}, '', now), true, 'las demás operaciones no se limitan');
    assert.deepEqual(Object.keys(RATE_LIMIT_RULES).sort(), ['authenticate', 'login', 'registerCustomerAccount', 'registerSeller', 'requestPasswordReset', 'submitActiveOrderPaymentProof']);
    assert.match(read('plugins/security/security.plugin.ts'), /\{ provide: APP_GUARD, useClass: RateLimitGuard \}/);
});
