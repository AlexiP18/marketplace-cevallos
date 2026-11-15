const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { CredentialsCipher } = require('../src/plugins/payments');
const { SellerPayPalService, SELLER_PAYPAL_METHOD } = require('../src/plugins/marketplace/seller-paypal.service');

const CLIENT_ID = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
const SECRET = 'EFgHiJkLmNoPqRsTuVwXyZ0123456789abcdef';

test('el cifrado de credenciales es reversible, autenticado y depende de la clave', () => {
    const cipher = CredentialsCipher.fromSetting('a'.repeat(64));
    const sealed = cipher.encrypt(SECRET);
    assert.notEqual(sealed, SECRET);
    assert.ok(!sealed.includes(SECRET));
    assert.notEqual(cipher.encrypt(SECRET), sealed, 'IV aleatorio');
    assert.equal(cipher.decrypt(sealed), SECRET);
    const parts = sealed.split(':'); parts[3] = Buffer.from('manipulado').toString('base64');
    assert.throws(() => cipher.decrypt(parts.join(':')));
    assert.throws(() => CredentialsCipher.fromSetting('b'.repeat(64)).decrypt(sealed));
    assert.equal(CredentialsCipher.fromSetting(Buffer.alloc(32, 7).toString('base64')).decrypt(CredentialsCipher.fromSetting(Buffer.alloc(32, 7).toString('base64')).encrypt('x')), 'x');
    assert.throws(() => CredentialsCipher.fromSetting('corta'));
});

function fakePayPal({ oauth = true, responses = [] } = {}) {
    const calls = [];
    const fetch = async (url, init) => {
        calls.push({ url, method: init.method, body: init.body });
        if (url.endsWith('/v1/oauth2/token')) return { ok: oauth, json: async () => (oauth ? { access_token: 'TOKEN' } : {}) };
        const next = responses.shift();
        return { ok: next.ok, status: next.ok ? 200 : 422, json: async () => next.body };
    };
    return { fetch, calls };
}

function fixture({ key = true, paypal = fakePayPal(), account = null, childPayments = [], childState = 'ArrangingPayment', owner = 7 } = {}) {
    const cipher = CredentialsCipher.fromSetting('c'.repeat(64));
    const state = { account: account && { ...account, secretCiphertext: cipher.encrypt(SECRET) }, manual: [] };
    const tx = { tx: true };
    const parent = { id: 10, state: 'ArrangingPayment', customer: { user: { id: owner } } };
    const child = { id: 11, code: 'HIJO-11', state: childState, totalWithTax: 5999, currencyCode: 'USD', payments: childPayments };
    const repos = {
        SellerProfile: { findOne: async ({ where }) => (where.channel.id === 2 || where.channel.code === 'taller-dos' ? { status: 'ACTIVE', channel: { id: 2, code: 'taller-dos' } } : null) },
        Order: {
            findOne: async () => parent,
            findOneOrFail: async () => child,
            query: async sql => (sql.includes('"aggregateOrderId"') ? [{ id: 11 }] : []),
        },
        SellerPayPalAccount: {
            findOneBy: async () => state.account,
            save: async value => { state.account = value; return value; },
            delete: async () => { state.account = null; },
            createQueryBuilder: () => ({ addSelect() { return this; }, where() { return this; }, getOne: async () => state.account }),
        },
    };
    const connection = { withTransaction: async (_ctx, fn) => fn(tx), getRepository: (_ctx, type) => repos[type.name] };
    const orders = { addManualPaymentToOrder: async (_ctx, input) => { state.manual.push(input); return { id: 99 }; } };
    const service = new SellerPayPalService(connection, orders, { paymentCredentials: key ? cipher : undefined, fetch: paypal.fetch });
    const admin = { channelId: 2, userHasAllPermissions: () => true };
    const shopper = { channelId: 1, activeUserId: 7, session: { activeOrderId: 10 } };
    return { service, state, cipher, admin, shopper, paypal };
}

test('el taller solo guarda credenciales que PayPal acepta, y el secreto queda cifrado', async () => {
    let f = fixture();
    for (const input of [
        { clientId: CLIENT_ID, clientSecret: SECRET, environment: 'produccion' },
        { clientId: 'corto', clientSecret: SECRET, environment: 'sandbox' },
        { clientId: CLIENT_ID, clientSecret: 'x y', environment: 'sandbox' },
    ]) await assert.rejects(f.service.save(f.admin, input));
    f = fixture({ paypal: fakePayPal({ oauth: false }) });
    await assert.rejects(f.service.save(f.admin, { clientId: CLIENT_ID, clientSecret: SECRET, environment: 'sandbox' }), /rechazó/);
    assert.equal(f.state.account, null);
    f = fixture();
    const status = await f.service.save(f.admin, { clientId: ` ${CLIENT_ID} `, clientSecret: SECRET, environment: 'live' });
    assert.deepEqual({ ...status, verifiedAt: Boolean(status.verifiedAt) }, { available: true, configured: true, clientId: CLIENT_ID, environment: 'live', verifiedAt: true });
    assert.ok(!f.state.account.secretCiphertext.includes(SECRET));
    assert.equal(f.cipher.decrypt(f.state.account.secretCiphertext), SECRET);
    assert.ok(f.paypal.calls[0].url.startsWith('https://api-m.paypal.com'), 'live usa la API de producción de PayPal');
    assert.equal((await f.service.remove(f.admin)).configured, false);
    const denied = { channelId: 2, userHasAllPermissions: () => false };
    await assert.rejects(f.service.status(denied));
});

test('sin clave del servidor el PayPal por taller queda deshabilitado', async () => {
    const f = fixture({ key: false });
    assert.equal((await f.service.status(f.admin)).available, false);
    await assert.rejects(f.service.save(f.admin, { clientId: CLIENT_ID, clientSecret: SECRET, environment: 'sandbox' }), /PAYMENT_CREDENTIALS_KEY/);
    assert.equal(await f.service.publicConfig(f.admin, 2), null);
});

const account = { channelId: 2, clientId: CLIENT_ID, environment: 'sandbox' };
const completed = (value = '59.99', customId = 'HIJO-11') => ({
    status: 'COMPLETED',
    purchase_units: [{ custom_id: customId, payments: { captures: [{ id: 'CAP-9', status: 'COMPLETED', amount: { currency_code: 'USD', value } }] } }],
});

test('el pedido de PayPal se crea por el importe del taller con sus propias credenciales', async () => {
    const paypal = fakePayPal({ responses: [{ ok: true, body: { id: 'PAYPALORDER123' } }] });
    const f = fixture({ account, paypal });
    assert.equal(await f.service.createOrder(f.shopper, 'taller-dos'), 'PAYPALORDER123');
    const create = paypal.calls.find(call => call.url.endsWith('/v2/checkout/orders'));
    const body = JSON.parse(create.body);
    assert.equal(body.purchase_units[0].amount.value, '59.99');
    assert.equal(body.purchase_units[0].custom_id, 'HIJO-11');
    await assert.rejects(fixture({ account, owner: 99 }).service.createOrder(f.shopper, 'taller-dos'));
    await assert.rejects(fixture({ account: null }).service.createOrder(f.shopper, 'taller-dos'), /no tiene PayPal/);
});

test('la captura solo registra el pago si PayPal confirma importe, moneda y pedido del taller', async () => {
    let f = fixture({ account, paypal: fakePayPal({ responses: [{ ok: true, body: completed('1.00') }] }) });
    await assert.rejects(f.service.capture(f.shopper, 'taller-dos', 'PAYPALORDER123'), /importe/);
    assert.equal(f.state.manual.length, 0);
    f = fixture({ account, paypal: fakePayPal({ responses: [{ ok: true, body: completed('59.99', 'OTRO') }] }) });
    await assert.rejects(f.service.capture(f.shopper, 'taller-dos', 'PAYPALORDER123'), /no corresponde/);
    f = fixture({ account, paypal: fakePayPal({ responses: [{ ok: true, body: completed() }] }) });
    assert.equal(await f.service.capture(f.shopper, 'taller-dos', 'PAYPALORDER123'), true);
    assert.deepEqual(f.state.manual, [{ orderId: 11, method: SELLER_PAYPAL_METHOD, transactionId: 'CAP-9', metadata: { paypalOrderId: 'PAYPALORDER123', environment: 'sandbox' } }]);
});

test('la captura es idempotente y no paga dos veces la parte de un taller', async () => {
    let f = fixture({ account, childPayments: [{ state: 'Settled', metadata: { paypalOrderId: 'PAYPALORDER123' } }] });
    assert.equal(await f.service.capture(f.shopper, 'taller-dos', 'PAYPALORDER123'), true);
    assert.equal(f.state.manual.length, 0);
    f = fixture({ account, childPayments: [{ state: 'Settled', metadata: {} }] });
    await assert.rejects(f.service.capture(f.shopper, 'taller-dos', 'PAYPALORDER999'), /ya está pagada/);
});

// Revisión de !13 (ECOMM-60): sin clave del servidor no hay botón de PayPal, así que el taller no debe contar como
// «acepta PayPal» (el comprador reservaría stock sin ninguna forma de pago disponible).
test('sin PAYMENT_CREDENTIALS_KEY el taller no se considera con PayPal al elegir la forma de pago', async () => {
    const { ReservationService } = require('../src/plugins/marketplace/reservation.service');
    const row = { code: 'nike', name: 'Nike', acceptsManualPayment: false, acceptsPayPal: true };
    const connection = { getRepository: () => ({ query: async () => [row] }) };
    const service = options => new ReservationService(connection, null, null, null, null, null, null, null, options, null, null, null);
    const line = { sellerChannelId: 6 };
    assert.equal((await service({}).workshopForLine({}, line)).acceptsPayPal, false);
    assert.equal((await service({ paymentCredentials: { key: 'x' } }).workshopForLine({}, line)).acceptsPayPal, true);
    assert.equal(await service({}).workshopForLine({}, { sellerChannelId: null }), null);
});
