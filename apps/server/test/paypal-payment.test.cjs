const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { verifyPayPalOrder, toPayPalAmount, createPayPalPaymentHandler } = require('../src/plugins/payments');
const { marketplaceOrderProcess } = require('../src/plugins/marketplace/marketplace-strategies');

// La reserva vigente no es objeto de estas pruebas.
marketplaceOrderProcess.init({ get: () => ({ assertNotExpired: async () => {} }) });

const order = { code: 'ORD-1', currencyCode: 'USD', totalWithTax: 5999 };
const completed = (overrides = {}) => ({
    id: 'PAYPALORDER1', status: 'COMPLETED',
    purchase_units: [{ custom_id: 'ORD-1', payments: { captures: [{ id: 'CAP-1', status: 'COMPLETED', amount: { currency_code: 'USD', value: '59.99' } }] } }],
    ...overrides,
});
const expected = { amount: 5999, currencyCode: 'USD', orderCode: 'ORD-1' };

test('convierte unidades menores al formato de PayPal', () => {
    assert.equal(toPayPalAmount(5999, 'USD'), '59.99');
    assert.equal(toPayPalAmount(100, 'USD'), '1.00');
    assert.equal(toPayPalAmount(500, 'JPY'), '500');
    assert.throws(() => toPayPalAmount(0, 'USD'));
    assert.throws(() => toPayPalAmount(10.5, 'USD'));
});

test('solo acepta una captura completada por el mismo importe, moneda y pedido', () => {
    assert.deepEqual(verifyPayPalOrder(completed(), expected), { ok: true, captureId: 'CAP-1', status: 'COMPLETED' });
    const unit = completed().purchase_units[0];
    const capture = unit.payments.captures[0];
    const cases = [
        [completed({ status: 'APPROVED' }), /no completó/],
        [completed({ purchase_units: [{ ...unit, custom_id: 'OTRO' }] }), /no corresponde/],
        [completed({ purchase_units: [{ ...unit, payments: { captures: [{ ...capture, amount: { currency_code: 'USD', value: '0.01' } }] } }] }), /importe/],
        [completed({ purchase_units: [{ ...unit, payments: { captures: [{ ...capture, amount: { currency_code: 'EUR', value: '59.99' } }] } }] }), /moneda/],
        [completed({ purchase_units: [{ ...unit, payments: { captures: [{ ...capture, status: 'PENDING' }] } }] }), /captura/],
        [completed({ purchase_units: [unit, unit] }), /una sola unidad/],
        [null, /no completó/],
    ];
    for (const [response, reason] of cases) {
        const result = verifyPayPalOrder(response, expected);
        assert.equal(result.ok, false);
        assert.match(result.reason, reason);
    }
});

function fakePayPal(responses) {
    const calls = [];
    const fetch = async (url, init) => {
        calls.push({ url, method: init.method });
        if (url.endsWith('/v1/oauth2/token')) return { ok: true, json: async () => ({ access_token: 'TOKEN' }) };
        const next = responses.shift();
        return { ok: next.ok, status: next.ok ? 200 : 422, json: async () => next.body };
    };
    return { fetch, calls };
}
// Vendure pasa los argumentos del método como lista nombre/valor.
const asArgs = values => Object.entries(values).map(([name, value]) => ({ name, value }));
const args = asArgs({ clientId: 'client', clientSecret: 'secret', environment: 'sandbox' });
const pay = (handler, metadata, amount = 5999) => handler.createPayment({}, order, amount, args, metadata, undefined);

test('fuera de desarrollo nunca liquida una simulación ni un pago sin pedido de PayPal', async () => {
    const handler = createPayPalPaymentHandler({ allowSimulation: false, fetch: fakePayPal([]).fetch });
    for (const metadata of [{ simulated: true }, {}, { paypalOrderId: 'bad id!' }]) {
        const result = await pay(handler, metadata);
        assert.equal(result.state, 'Declined', JSON.stringify(metadata));
    }
    const unconfigured = await handler.createPayment({}, order, 5999, asArgs({ clientId: '', clientSecret: '' }), { paypalOrderId: 'PAYPALORDER1' }, undefined);
    assert.equal(unconfigured.state, 'Declined');
});

test('en desarrollo la simulación explícita sigue disponible', async () => {
    const handler = createPayPalPaymentHandler({ allowSimulation: true, fetch: fakePayPal([]).fetch });
    const result = await pay(handler, { simulated: true });
    assert.equal(result.state, 'Settled');
    assert.equal(result.metadata.mode, 'dev_simulation');
});

test('liquida tras capturar y verificar, con el id de la captura como transacción', async () => {
    const paypal = fakePayPal([{ ok: true, body: completed() }]);
    const result = await pay(createPayPalPaymentHandler({ allowSimulation: false, fetch: paypal.fetch }), { paypalOrderId: 'PAYPALORDER1' });
    assert.equal(result.state, 'Settled');
    assert.equal(result.transactionId, 'CAP-1');
    assert.ok(paypal.calls.some(call => call.url.endsWith('/v2/checkout/orders/PAYPALORDER1/capture') && call.method === 'POST'));
    assert.ok(paypal.calls.every(call => call.url.startsWith('https://api-m.sandbox.paypal.com')));
});

test('un pedido ya capturado se consulta y se verifica igualmente', async () => {
    const paypal = fakePayPal([{ ok: false, body: { details: [{ issue: 'ORDER_ALREADY_CAPTURED' }] } }, { ok: true, body: completed() }]);
    const result = await pay(createPayPalPaymentHandler({ allowSimulation: false, fetch: paypal.fetch }), { paypalOrderId: 'PAYPALORDER1' });
    assert.equal(result.state, 'Settled');
    assert.ok(paypal.calls.some(call => call.url.endsWith('/v2/checkout/orders/PAYPALORDER1') && call.method === 'GET'));
});

test('declina si el importe pagado no coincide o PayPal rechaza la captura', async () => {
    let result = await pay(createPayPalPaymentHandler({ allowSimulation: false, fetch: fakePayPal([{ ok: true, body: completed() }]).fetch }), { paypalOrderId: 'PAYPALORDER1' }, 10000);
    assert.equal(result.state, 'Declined');
    assert.match(result.errorMessage, /importe/);
    result = await pay(createPayPalPaymentHandler({ allowSimulation: false, fetch: fakePayPal([{ ok: false, body: { name: 'UNPROCESSABLE_ENTITY' } }]).fetch }), { paypalOrderId: 'PAYPALORDER1' });
    assert.equal(result.state, 'Declined');
});

// Revisión de !13 (ECOMM-60): la respuesta de la captura de PayPal trae `custom_id` en la captura, no en la unidad.
test('acepta la referencia del pedido en la captura o en la unidad, pero no si falta o se contradice', () => {
    const unit = completed().purchase_units[0];
    const capture = unit.payments.captures[0];
    const { custom_id: _omitted, ...unitWithoutReference } = unit;
    const onCapture = completed({ purchase_units: [{ ...unitWithoutReference, payments: { captures: [{ ...capture, custom_id: 'ORD-1' }] } }] });
    assert.deepEqual(verifyPayPalOrder(onCapture, expected), { ok: true, captureId: 'CAP-1', status: 'COMPLETED' });
    const missing = completed({ purchase_units: [{ ...unitWithoutReference, payments: { captures: [capture] } }] });
    const conflicting = completed({ purchase_units: [{ ...unit, payments: { captures: [{ ...capture, custom_id: 'OTRO' }] } }] });
    for (const response of [missing, conflicting]) assert.match(verifyPayPalOrder(response, expected).reason, /no corresponde/);
});

test('cada llamada a PayPal tiene límite de tiempo y la captura pide el pedido completo', async () => {
    const seen = [];
    const fetch = async (url, init) => {
        seen.push({ url, signal: init.signal, prefer: init.headers?.Prefer });
        if (url.endsWith('/v1/oauth2/token')) return { ok: true, json: async () => ({ access_token: 'TOKEN' }) };
        return { ok: true, status: 200, json: async () => completed() };
    };
    const result = await pay(createPayPalPaymentHandler({ allowSimulation: false, fetch }), { paypalOrderId: 'PAYPALORDER1' });
    assert.equal(result.state, 'Settled');
    assert.ok(seen.length >= 2 && seen.every(call => call.signal instanceof AbortSignal), 'todas las llamadas llevan AbortSignal');
    assert.equal(seen.find(call => call.url.endsWith('/capture')).prefer, 'return=representation');
});
