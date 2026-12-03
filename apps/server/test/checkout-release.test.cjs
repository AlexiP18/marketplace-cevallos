// ECOMM-131: seguir comprando mientras el taller revisa el comprobante.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const { ReservationService } = require('../src/plugins/marketplace/reservation.service');
const { MarketplaceCheckoutResolver } = require('../src/plugins/marketplace/marketplace.resolver');

/** Pedido 10 con dos talleres; `parts` da, por taller, el estado del pedido hijo, si está pagado y el del comprobante. */
function warehouse(parts, { owner = 7 } = {}) {
    const tx = { channelId: 1 };
    const parent = { id: 10, state: 'ArrangingPayment', customer: { user: { id: owner } } };
    const children = parts.map((part, index) => ({ id: 11 + index, state: part.state ?? 'ArrangingPayment', totalWithTax: 500, payments: part.paid ? [{ state: 'Settled' }] : [], lines: [{ sellerChannelId: 2 + index }] }));
    const proofs = Object.fromEntries(parts.map((part, index) => [11 + index, part.proof ? { details: { status: part.proof } } : null]));
    const connection = {
        withTransaction: async (_ctx, fn) => fn(tx),
        findOneInChannel: async (_tx, _type, id) => (Number(id) === 10 ? parent : null),
        getRepository: (_context, type) => {
            if (type.name === 'Order') return { query: async sql => (sql.startsWith('SELECT id FROM "order" WHERE "aggregateOrderId"') ? children.map(({ id }) => ({ id })) : []), find: async () => children };
            if (type.name === 'SellerProfile') return { findOne: async ({ where }) => ({ status: 'ACTIVE', channel: { id: where.channel.id, code: `taller-${where.channel.id}` } }) };
            if (type.name === 'WarehouseOrderOperation') return { findOneBy: async ({ orderId }) => proofs[orderId] };
            throw Error(type.name);
        },
    };
    return new WarehouseService(connection, {}, {}, {}, {}, {}, {}, {}, {}, { publish: async () => {} });
}
// Sesión sin carrito: el pedido indicado reemplaza al de la sesión (el comprador ya abrió otro carrito).
const buyer = { channelId: 1, activeUserId: 7, session: {} };

test('el carrito se libera solo cuando cada parte vigente está pagada o tiene comprobante enviado', async () => {
    assert.equal(await warehouse([{ proof: 'PENDING' }, { paid: true }]).allPartsSubmitted(buyer, 10), true);
    assert.equal(await warehouse([{ proof: 'APPROVED' }, { state: 'Cancelled' }]).allPartsSubmitted(buyer, 10), true, 'una parte vencida no se espera');
    assert.equal(await warehouse([{ proof: 'PENDING' }, {}]).allPartsSubmitted(buyer, 10), false, 'falta pagar a un taller');
    assert.equal(await warehouse([{ proof: 'PENDING' }, { proof: 'REJECTED' }]).allPartsSubmitted(buyer, 10), false, 'un comprobante rechazado se debe reenviar');
    assert.equal(await warehouse([{ state: 'Cancelled' }]).allPartsSubmitted(buyer, 10), false, 'sin partes vigentes no hay nada que esperar');
    await assert.rejects(warehouse([{ proof: 'PENDING' }], { owner: 99 }).allPartsSubmitted(buyer, 10), 'solo el dueño del pedido');
});

function lookup(rows) {
    const calls = [];
    const self = { connection: { getRepository: () => ({ query: async (sql, args) => { calls.push({ sql, args }); return rows; } }) } };
    return { calls, find: (ctx, code) => ReservationService.prototype.customerCheckoutOrderId.call(self, ctx, code), release: (ctx, id) => ReservationService.prototype.releaseCart.call(self, ctx, id) };
}

test('un pedido por código solo lo usa su dueño, en el mismo canal, y solo si es el agregado', async () => {
    let db = lookup([]);
    assert.equal(await db.find({ session: { activeOrderId: 5 } }), 5, 'sin código, el carrito de la sesión');
    await assert.rejects(db.find({ session: {} }), /carrito activo/);
    await assert.rejects(db.find({ session: {}, channelId: 1 }, 'ABC'), /Forbidden/i, 'sin sesión de cliente');
    await assert.rejects(db.find({ activeUserId: 7, channelId: 1 }, 'ABC'), /Forbidden/i, 'mismo error si no existe o es ajeno');
    db = lookup([{ id: 10 }]);
    assert.equal(await db.find({ activeUserId: 7, channelId: 1 }, 'ABC'), 10);
    assert.deepEqual(db.calls[0].args, ['ABC', 7, 1]);
    assert.match(db.calls[0].sql, /c\."userId" = \$2/);
    assert.match(db.calls[0].sql, /o\.type = 'Aggregate'/);
    assert.match(db.calls[0].sql, /oc\."channelId" = \$3/);
    await db.release({}, 10);
    assert.match(db.calls[1].sql, /SET active = false/);
    assert.match(db.calls[1].sql, /state = 'ArrangingPayment'/, 'nunca reabre ni toca pedidos ya pagados o cancelados');
});

function resolver({ submitted }) {
    const calls = [];
    const later = new Date(Date.now() + 3600000).toISOString();
    const reservations = {
        customerCheckoutOrderId: async (_ctx, code) => { calls.push(['order', code ?? null]); return code ? 20 : 10; },
        forOrder: async () => [{ status: 'PENDING', expiresAt: later, channelId: 2 }],
        channelIdForCode: async () => 2,
        releaseCart: async (_ctx, id) => { calls.push(['release', id]); },
    };
    const warehouse = {
        saveCustomerProof: async (_ctx, _input, _expiresAt, id) => { calls.push(['proof', id]); return true; },
        allPartsSubmitted: async (_ctx, id) => { calls.push(['check', id]); return submitted; },
        paymentInstructions: async (_ctx, id) => { calls.push(['instructions', id]); return []; },
    };
    const paypal = { capture: async (_ctx, _channel, _paypal, id) => { calls.push(['capture', id]); return true; }, createOrder: async (_ctx, _channel, id) => { calls.push(['paypal', id]); return 'PP'; } };
    return { calls, api: new MarketplaceCheckoutResolver(reservations, warehouse, paypal, {}) };
}

test('enviar el último comprobante o pagar con PayPal libera el carrito; si falta algo, no', async () => {
    let r = resolver({ submitted: true });
    assert.equal(await r.api.submitActiveOrderPaymentProof({}, 'taller-2', 'REF-1', 'Banco', 500, 'data:', null), true);
    assert.deepEqual(r.calls, [['order', null], ['proof', 10], ['check', 10], ['release', 10]]);
    r = resolver({ submitted: false });
    await r.api.captureSellerPayPalOrder({}, 'taller-2', 'PAYPAL-1', 'ABC');
    assert.deepEqual(r.calls, [['order', 'ABC'], ['capture', 20], ['check', 20]], 'con código, todo usa ese pedido; sin liberar');
    r = resolver({ submitted: false });
    await r.api.activeOrderPaymentInstructions({}, 'ABC');
    await r.api.createSellerPayPalOrder({}, 'taller-2', 'ABC');
    assert.deepEqual(r.calls, [['order', 'ABC'], ['instructions', 20], ['order', 'ABC'], ['paypal', 20]]);
});

test('si liberar el carrito falla, el comprobante o el pago ya guardado no se informa como error', async () => {
    const r = resolver({ submitted: true });
    r.api.warehouse.allPartsSubmitted = async () => { throw new Error('Forbidden'); };
    assert.equal(await r.api.submitActiveOrderPaymentProof({}, 'taller-2', 'REF-1', 'Banco', 500, 'data:', null), true);
    assert.equal(await r.api.captureSellerPayPalOrder({}, 'taller-2', 'PAYPAL-1', 'ABC'), true);
    assert.equal(r.calls.some(([kind]) => kind === 'release'), false);
});
