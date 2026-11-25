const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { sellerLoginBlock, SellerStatusAuthenticationStrategy } = require('../src/plugins/multivendor/seller-status-authentication');
const { RateLimiter, RATE_LIMIT_RULES, isErrorResult } = require('../src/plugins/security/rate-limit');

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

test('S5: el inicio de sesión cuenta solo fallos, por usuario y origen; otro origen no queda bloqueado', () => {
    const limiter = new RateLimiter();
    const now = Date.now();
    const victim = { username: 'Ana@X.ec' };
    const attacker = { authorization: '', ip: '203.0.113.9' };
    const owner = { authorization: '', ip: '198.51.100.4' };
    for (let i = 0; i < 10; i++) limiter.record('login', victim, attacker, 'failure', now + i);
    assert.equal(limiter.blocked('login', { username: 'ana@x.ec' }, attacker, now + 11), true, 'sin distinguir mayúsculas');
    assert.equal(limiter.blocked('login', victim, owner, now + 11), false, 'la dueña de la cuenta entra desde su conexión');
    assert.equal(limiter.blocked('login', victim, attacker, now + 16 * 60_000), false, 'la ventana se renueva');
    const ok = new RateLimiter();
    for (let i = 0; i < 30; i++) ok.record('login', victim, owner, 'success', now);
    assert.equal(ok.blocked('login', victim, owner, now), false, 'los inicios de sesión correctos no cuentan');
});

test('S5: los topes globales de registro cuentan solo registros creados; los intentos por correo, todos', () => {
    const now = Date.now();
    const req = { authorization: '', ip: '' };
    const sellers = new RateLimiter();
    for (let i = 0; i < 500; i++) sellers.record('registerSeller', { input: { administrator: { emailAddress: `basura${i}@x.ec` } } }, req, 'failure', now);
    assert.equal(sellers.blocked('registerSeller', { input: { administrator: { emailAddress: 'real@x.ec' } } }, req, now), false, 'la basura no bloquea los registros reales');
    for (let i = 0; i < 20; i++) sellers.record('registerSeller', { input: { administrator: { emailAddress: `t${i}@x.ec` } } }, req, 'success', now);
    assert.equal(sellers.blocked('registerSeller', { input: { administrator: { emailAddress: 'nuevo@x.ec' } } }, req, now), true, 'tope global de talleres creados por hora');
    const perEmail = new RateLimiter();
    for (let i = 0; i < 3; i++) perEmail.record('registerCustomerAccount', { input: { emailAddress: 'a@x.ec' } }, req, 'failure', now);
    assert.equal(perEmail.blocked('registerCustomerAccount', { input: { emailAddress: 'a@x.ec' } }, req, now), true);

    const proofs = new RateLimiter();
    for (let i = 0; i < 20; i++) proofs.record('submitActiveOrderPaymentProof', {}, { authorization: 'Bearer a', ip: '' }, 'success', now);
    assert.equal(proofs.blocked('submitActiveOrderPaymentProof', {}, { authorization: 'Bearer a', ip: '' }, now), true);
    assert.equal(proofs.blocked('submitActiveOrderPaymentProof', {}, { authorization: 'Bearer b', ip: '' }, now), false, 'por sesión');
    assert.equal(proofs.blocked('addItemToOrder', {}, req, now), false, 'las demás operaciones no se limitan');
    assert.deepEqual(Object.keys(RATE_LIMIT_RULES).sort(), ['authenticate', 'login', 'registerCustomerAccount', 'registerSeller', 'requestPasswordReset', 'submitActiveOrderPaymentProof']);
    assert.equal(isErrorResult({ errorCode: 'INVALID_CREDENTIALS_ERROR' }), true);
    assert.equal(isErrorResult({ __typename: 'CurrentUser', id: '1' }), false);
    assert.match(read('plugins/security/security.plugin.ts'), /\{ provide: APP_INTERCEPTOR, useClass: RateLimitInterceptor \}/);
    assert.match(read('plugins/multivendor/seller-status-authentication.ts'), /return this\.native\.verifyUserPassword\(ctx, userId, password\);/);
});

test('S5: el interceptor espera la promesa del resolver antes de contar el resultado', async () => {
    const { RateLimitInterceptor } = require('../src/plugins/security/api/rate-limit.interceptor');
    const { of, lastValueFrom } = require('rxjs');
    const graphql = require('@nestjs/graphql');
    const original = graphql.GqlExecutionContext.create;
    graphql.GqlExecutionContext.create = () => ({
        getInfo: () => ({ fieldName: 'login', parentType: { name: 'Mutation' } }),
        getContext: () => ({ req: { headers: {}, ip: '203.0.113.7' } }),
        getArgs: () => ({ username: 'promesa@x.ec', password: 'mal' }),
    });
    try {
        const interceptor = new RateLimitInterceptor();
        const context = { getType: () => 'graphql' };
        const failed = { errorCode: 'INVALID_CREDENTIALS_ERROR' };
        for (let i = 0; i < 10; i++) await lastValueFrom(interceptor.intercept(context, { handle: () => of(Promise.resolve(failed)) }));
        await assert.rejects(lastValueFrom(interceptor.intercept(context, { handle: () => of(Promise.resolve(failed)) })), /Demasiados intentos/);
    } finally {
        graphql.GqlExecutionContext.create = original;
    }
});
