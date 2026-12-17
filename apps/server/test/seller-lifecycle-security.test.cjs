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

const attempt = (limiter, field, args, req, outcome, now) => {
    const reservation = limiter.reserve(field, args, req, now);
    if (reservation) reservation.settle(outcome);
    return reservation !== null;
};

test('S5: el inicio de sesión cuenta solo fallos, por usuario y origen; otro origen no queda bloqueado', () => {
    const limiter = new RateLimiter();
    const now = Date.now();
    const victim = { username: 'Ana@X.ec' };
    const attacker = { authorization: '', ip: '203.0.113.9' };
    const owner = { authorization: '', ip: '198.51.100.4' };
    for (let i = 0; i < 10; i++) assert.equal(attempt(limiter, 'login', victim, attacker, 'failure', now + i), true);
    assert.equal(limiter.reserve('login', { username: 'ana@x.ec' }, attacker, now + 11), null, 'sin distinguir mayúsculas');
    assert.notEqual(limiter.reserve('login', victim, owner, now + 11), null, 'la dueña de la cuenta entra desde su conexión');
    assert.notEqual(limiter.reserve('login', victim, attacker, now + 16 * 60_000), null, 'la ventana se renueva');
    const ok = new RateLimiter();
    for (let i = 0; i < 30; i++) assert.equal(attempt(ok, 'login', victim, owner, 'success', now), true, 'los inicios de sesión correctos no cuentan');
});

test('S5: una ráfaga en paralelo no supera el límite (reserva antes de ejecutar)', () => {
    const limiter = new RateLimiter();
    const now = Date.now();
    const req = { authorization: '', ip: '203.0.113.9' };
    const reservations = Array.from({ length: 15 }, () => limiter.reserve('login', { username: 'rafaga@x.ec' }, req, now));
    assert.equal(reservations.filter(Boolean).length, 10, 'solo 10 pasan antes de conocer ningún resultado');
    reservations.filter(Boolean).forEach(reservation => reservation.settle('success'));
    assert.notEqual(limiter.reserve('login', { username: 'rafaga@x.ec' }, req, now), null, 'los éxitos liberan su lugar');
});

test('S5: los topes globales de registro cuentan solo registros creados; los intentos por correo, todos', () => {
    const now = Date.now();
    const req = { authorization: '', ip: '' };
    const sellers = new RateLimiter();
    for (let i = 0; i < 500; i++) attempt(sellers, 'registerSeller', { input: { administrator: { emailAddress: `basura${i}@x.ec` } } }, req, 'failure', now);
    assert.notEqual(sellers.reserve('registerSeller', { input: { administrator: { emailAddress: 'real@x.ec' } } }, req, now), null, 'la basura no bloquea los registros reales');
    const created = new RateLimiter();
    for (let i = 0; i < 20; i++) attempt(created, 'registerSeller', { input: { administrator: { emailAddress: `t${i}@x.ec` } } }, req, 'success', now);
    assert.equal(created.reserve('registerSeller', { input: { administrator: { emailAddress: 'nuevo@x.ec' } } }, req, now), null, 'tope global de talleres creados por hora');
    const perEmail = new RateLimiter();
    for (let i = 0; i < 3; i++) attempt(perEmail, 'registerCustomerAccount', { input: { emailAddress: 'a@x.ec' } }, req, 'failure', now);
    assert.equal(perEmail.reserve('registerCustomerAccount', { input: { emailAddress: 'a@x.ec' } }, req, now), null);

    const proofs = new RateLimiter();
    for (let i = 0; i < 20; i++) attempt(proofs, 'submitActiveOrderPaymentProof', {}, { authorization: 'Bearer a', ip: '' }, 'success', now);
    assert.equal(proofs.reserve('submitActiveOrderPaymentProof', {}, { authorization: 'Bearer a', ip: '' }, now), null);
    assert.notEqual(proofs.reserve('submitActiveOrderPaymentProof', {}, { authorization: 'Bearer b', ip: '' }, now), null, 'por sesión');
    assert.notEqual(proofs.reserve('addItemToOrder', {}, req, now), null, 'las demás operaciones no se limitan');
    assert.deepEqual(Object.keys(RATE_LIMIT_RULES).sort(), ['applyWorkshopCoupon', 'authenticate', 'login', 'refreshCustomerVerification', 'registerCustomerAccount', 'registerSeller', 'requestAdministratorPasswordReset', 'requestPasswordReset', 'resetAdministratorPassword', 'submitActiveOrderPaymentProof', 'updateActiveCustomerAvatar'], 'ECOMM-132 agrega las operaciones del dashboard, ECOMM-175 la de cupones, ECOMM-189 el reenvío de la verificación y ECOMM-228 la foto del cliente; ECOMM-176 quita las consultas públicas de cuentas y JNDA');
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

test('S5: las claves solo guardan los intentos de su ventana', () => {
    const limiter = new RateLimiter();
    const req = { authorization: '', ip: '' };
    const start = Date.now();
    for (let hour = 0; hour < 48; hour++) {
        const reservation = limiter.reserve('registerSeller', { input: { administrator: { emailAddress: `t${hour}@x.ec` } } }, req, start + hour * 3_600_000);
        reservation.settle('success');
    }
    assert.equal(limiter.hits.get('seller-all-hour:all').length, 1, 'una hora: solo el último');
    assert.ok(limiter.hits.get('seller-all-day:all').length <= 24, 'un día: no más de 24');
});
