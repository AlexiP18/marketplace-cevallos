const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const { CustomerReputationAuthenticationStrategy } = require('../src/plugins/reputation/customer-reputation-authentication');
const { CustomerPasswordSessionsInterceptor, PASSWORD_RESET_REQUEST } = require('../src/plugins/security/api/customer-password-sessions.interceptor');
const { RateLimiter } = require('../src/plugins/security/rate-limit');
const { PurchaseStateService } = require('../src/plugins/marketplace/purchase-state.service');
const rules = require('../src/plugins/reputation/reputation-rules');

/** Estrategia con una base simulada: `admin` si el usuario es administrador; `strikes` y `suspended` del cliente. */
function strategy({ admin = false, strikes = 0, suspended = false } = {}) {
    const instance = new CustomerReputationAuthenticationStrategy();
    instance.native = { authenticate: async (_ctx, data) => (data.password === 'ok' ? { id: 12 } : false) };
    instance.connection = { getRepository: () => ({ query: async sql => /FROM administrator/.test(sql) ? (admin ? [{ '?column?': 1 }] : []) : [{ strikes, suspended }] }) };
    return instance;
}

test('ECOMM-175 (N1): la tienda no abre sesión a administradores ni a usuarios de talleres', async () => {
    assert.equal(await strategy({ admin: true }).authenticate({}, { username: 'taller@test', password: 'ok' }), false, 'error genérico, sin sesión');
    assert.deepEqual(await strategy().authenticate({}, { username: 'ana@test', password: 'ok' }), { id: 12 }, 'un cliente entra');
    assert.equal(await strategy({ admin: true }).authenticate({}, { username: 'taller@test', password: 'mal' }), false);
});

test('ECOMM-175 (B8): un cliente bloqueado o suspendido guarda su contraseña nueva al restablecerla', async () => {
    const req = { [PASSWORD_RESET_REQUEST]: true };
    assert.deepEqual(await strategy({ strikes: 3 }).authenticate({ req }, { username: 'ana@test', password: 'ok' }), { id: 12 }, 'Vendure no revierte el cambio');
    assert.deepEqual(await strategy({ suspended: true }).authenticate({ req }, { username: 'ana@test', password: 'ok' }), { id: 12 });
    assert.equal(await strategy({ strikes: 3 }).authenticate({ req: {} }, { username: 'ana@test', password: 'ok' }), rules.CUSTOMER_BLOCKED_CODE, 'al ingresar sigue bloqueado');
    assert.equal(await strategy({ suspended: true }).authenticate({}, { username: 'ana@test', password: 'ok' }), rules.CUSTOMER_SUSPENDED_CODE);
    assert.equal(await strategy({ admin: true }).authenticate({ req }, { username: 'taller@test', password: 'ok' }), false, 'la marca no abre la tienda a un taller');
});

test('ECOMM-175 (B4): al cambiar la contraseña se cierran las sesiones (todas al restablecer, las demás desde el perfil)', async () => {
    const sessions = [{ id: 1, token: 'a' }, { id: 2, token: 'b' }, { id: 3, token: 'actual' }];
    const removed = [], uncached = [];
    const interceptor = Object.create(CustomerPasswordSessionsInterceptor.prototype);
    interceptor.connection = { rawConnection: { getRepository: () => ({
        find: async ({ where }) => sessions.filter(session => !where.token || session.token !== where.token._value),
        delete: async ({ id }) => removed.push(...id._value),
    }) } };
    interceptor.config = { authOptions: { sessionCacheStrategy: { delete: async token => uncached.push(token) } } };
    await interceptor.closeSessions(12);
    assert.deepEqual([removed, uncached], [[1, 2, 3], ['a', 'b', 'actual']]);
    removed.length = 0; uncached.length = 0;
    await interceptor.closeSessions(12, 'actual');
    assert.deepEqual([removed, uncached], [[1, 2], ['a', 'b']], 'quien la cambió sigue con su sesión');
    const source = read('src/plugins/security/api/customer-password-sessions.interceptor.ts');
    assert.match(source, /\['resetPassword', 'updateCustomerPassword'\]\.includes\(info\.fieldName\)/);
    assert.match(source, /getFields\(\)\.registerCustomerAccount\) return next\.handle\(\)/, 'solo la Shop API');
    assert.match(read('src/plugins/security/security.plugin.ts'), /\{ provide: APP_INTERCEPTOR, useClass: CustomerPasswordSessionsInterceptor \}/);
});

test('ECOMM-175 (B1): probar cupones tiene un límite de fallos por sesión y el mensaje no dice si el código existe', () => {
    const limiter = new RateLimiter();
    const request = { authorization: 'Bearer cliente', ip: '10.0.0.1' };
    for (let attempt = 0; attempt < 10; attempt++) limiter.reserve('applyWorkshopCoupon', {}, request).settle('failure');
    assert.equal(limiter.reserve('applyWorkshopCoupon', {}, request), null, 'el undécimo fallo se frena');
    assert.ok(limiter.reserve('applyWorkshopCoupon', {}, { ...request, authorization: 'Bearer otra' }), 'otra sesión no se ve afectada');
    const ok = new RateLimiter();
    for (let attempt = 0; attempt < 15; attempt++) ok.reserve('applyWorkshopCoupon', {}, request).settle('success');
    assert.ok(ok.reserve('applyWorkshopCoupon', {}, request), 'aplicar cupones válidos no cuenta');
    const service = read('src/plugins/coupons/services/coupon.service.ts');
    assert.doesNotMatch(service, /o no existe|no se aplica a los productos/);
    assert.equal((service.match(/throw invalid\(\)/g) ?? []).length, 2, 'mismo mensaje si no existe o si no aplica');
});

test('ECOMM-175 (B5): los estados de los pedidos de una página salen de una sola consulta', async () => {
    const queries = [];
    const service = new PurchaseStateService({ getRepository: () => ({ query: async (sql, params) => {
        queries.push(params[0]);
        return [{ parent: 1, state: 'Shipped' }, { parent: 1, state: 'Cancelled' }, { parent: 2, state: 'Cancelled' }];
    } }) });
    const ctx = { req: {} };
    const states = await Promise.all([1, 2, 3].map(id => service.effectiveState(ctx, { id, state: 'ArrangingPayment' })));
    assert.equal(queries.length, 1);
    assert.deepEqual(queries[0], [1, 2, 3]);
    assert.deepEqual(states.map(item => item.state), ['Shipped', 'Cancelled', 'ArrangingPayment']);
    assert.deepEqual(states[0], { state: 'Shipped', cancelled: 1, total: 2 });
    await service.effectiveState({ req: {} }, { id: 4, state: 'PaymentSettled' });
    assert.equal(queries.length, 2, 'cada petición tiene su propia consulta');
});

test('ECOMM-175 (B2): reporta solo el administrador del taller y con un strike vigente por taller y cliente', () => {
    const service = read('src/plugins/reputation/services/reputation-case.service.ts');
    assert.match(service, /String\(owner\.userId\) !== String\(ctx\.activeUserId\)\) throw new UserInputError\(REPORT_OWNER_ONLY\)/);
    assert.ok(service.indexOf('assertNoActiveStrikeFromWorkshop(') < service.indexOf('createCustomerStrike('), 'se comprueba antes de registrar el strike');
    assert.match(read('src/plugins/reputation/services/reputation.service.ts'), /ya tiene 3 strikes y su cuenta está bloqueada\.'\);\n\s+await this\.assertNoActiveStrikeFromWorkshop\(ctx, profileId, order\.customerId\);/, 'ECOMM-176: también los strikes manuales');
    const permissions = Reflect.getMetadata('__permissions__', require('../src/plugins/reputation/api/reputation.resolver').AdminReputationResolver.prototype.reportCustomerFromPayment);
    assert.deepEqual(permissions, ['UpdateSeller'], 'el despachador (ManageWarehouseDispatch) no tiene acceso');
});
