const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { communityDispatchPlan, communityOrderStatus, handoverBlocker } = require('../src/plugins/warehouse/services/community-dispatch-rules');
const { CommunityDispatchService } = require('../src/plugins/warehouse/services/community-dispatch.service');

const pdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 prueba').toString('base64')}`;
const row = (workshop, values = {}) => ({ orderId: workshop === 'Wonderland' ? '10' : '11', code: `C-${workshop}`, channelId: workshop === 'Wonderland' ? '4' : '3', workshop,
    state: 'PaymentSettled', pairs: 2, scanned: 2, invoice: true, handedOver: true, ...values });

test('ECOMM-190: situación de cada pedido de taller en el envío comunitario', () => {
    assert.equal(communityOrderStatus(row('GUSMAR', { state: 'Cancelled' })), 'CANCELLED');
    assert.equal(communityOrderStatus(row('GUSMAR', { state: 'ArrangingPayment', handedOver: false })), 'AWAITING_PAYMENT');
    assert.equal(communityOrderStatus(row('GUSMAR', { handedOver: false, scanned: 1 })), 'PICKING');
    assert.equal(communityOrderStatus(row('GUSMAR', { handedOver: false, invoice: false })), 'NO_INVOICE');
    assert.equal(communityOrderStatus(row('GUSMAR', { handedOver: false })), 'READY_TO_HAND_OVER');
    assert.equal(communityOrderStatus(row('GUSMAR')), 'HANDED_OVER');
    assert.equal(communityOrderStatus(row('GUSMAR', { state: 'Shipped' })), 'SHIPPED');
});

test('ECOMM-190: la entrega al turno exige pago, alistamiento y la factura del taller', () => {
    assert.match(handoverBlocker({ state: 'ArrangingPayment', pairs: 2, scanned: 2, invoice: true }), /pago debe estar confirmado/);
    assert.match(handoverBlocker({ state: 'PaymentSettled', pairs: 2, scanned: 1, invoice: true }), /Faltan pares/);
    assert.match(handoverBlocker({ state: 'PaymentSettled', pairs: 2, scanned: 2, invoice: false }), /Adjunta tu factura electrónica/);
    assert.equal(handoverBlocker({ state: 'PaymentSettled', pairs: 2, scanned: 2, invoice: true }), null);
});

test('ECOMM-190: el turno despacha los pagados y entregados; los cancelados quedan fuera y un pago pendiente bloquea', () => {
    const all = communityDispatchPlan([row('Wonderland'), row('GUSMAR')]);
    assert.equal(all.blocker, null);
    assert.deepEqual(all.included.map(item => item.workshop), ['Wonderland', 'GUSMAR']);
    const cancelled = communityDispatchPlan([row('Wonderland', { state: 'Cancelled', handedOver: false }), row('GUSMAR')]);
    assert.equal(cancelled.blocker, null);
    assert.deepEqual(cancelled.included.map(item => item.workshop), ['GUSMAR'], 'un taller cancelado queda fuera');
    assert.equal(communityDispatchPlan([row('Wonderland'), row('GUSMAR', { handedOver: false })]).blocker, 'Falta la entrega de GUSMAR.');
    assert.equal(communityDispatchPlan([row('Wonderland', { state: 'ArrangingPayment', handedOver: false }), row('GUSMAR')]).blocker, 'Espera a que Wonderland confirme o cancele su pago.');
    assert.equal(communityDispatchPlan([row('Wonderland', { state: 'Cancelled' })]).blocker, 'Ningún taller del envío tiene el pago confirmado.');
});

function fakeService({ rows, docs, shipment }) {
    // La entrega al turno se guarda en los participantes del envío.
    shipment.participants = rows.map(item => ({ channelId: item.channelId, workshop: item.workshop, handedOver: item.handedOver }));
    const calls = { fulfillments: [], operations: [], events: [], recorded: null, handover: null, channels: [] };
    const repos = {
        Order: { query: async (sql, params) => {
            if (/pg_advisory_xact_lock/.test(sql)) return [];
            if (/SELECT id FROM "order" WHERE "aggregateOrderId"/.test(sql)) return rows.map(item => ({ id: Number(item.orderId) }));
            if (/FROM order_line WHERE "orderId" = \$1 AND quantity > 0/.test(sql)) return [{ id: Number(params[0]) * 10, quantity: 2 }];
            if (/WHERE o\."aggregateOrderId" = \$1/.test(sql)) return rows.map(({ handedOver, ...item }) => item);
            if (/AS invoice`?$/.test(sql.trim()) || /AS invoice/.test(sql)) return [{ pairs: 2, scanned: 2, invoice: true }];
            throw new Error(`consulta inesperada: ${sql}`);
        } },
        WarehouseDispatchDocument: {
            find: async () => docs,
            count: async ({ where }) => docs.filter(doc => doc.kind === where.kind).length,
            save: async value => (docs.push({ ...value, id: docs.length + 1, createdAt: new Date() }), docs.at(-1)),
            createQueryBuilder: () => { const q = { addSelect: () => q, where: () => q, orderBy: () => q, getMany: async () => docs.map(doc => ({ ...doc, data: pdf })) }; return q; },
        },
        WarehouseOrderOperation: { findOne: async () => null, save: async value => (calls.operations.push(value), value) },
    };
    const community = {
        lockConsolidated: async (ctx) => { if (ctx.channelId !== '4') throw new Error('Forbidden'); return shipment; },
        consolidatorName: async () => 'Wonderland',
        recordDispatched: async (_ctx, value, code, workshops) => { calls.recorded = { code, workshops }; value.status = 'SHIPPED'; },
        forSellerOrder: async () => shipment,
        recordHandover: async (_ctx, id, channelId, handedOver) => { calls.handover = { id, channelId, handedOver }; },
    };
    const warehouse = { assertDispatchActor: async () => undefined, lockedDispatchOrder: async () => ({ id: 11, state: 'PaymentSettled', totalWithTax: 5000, payments: [{ state: 'Settled', amount: 5000 }] }) };
    const service = new CommunityDispatchService({ getRepository: (_ctx, type) => repos[type.name] }, warehouse, community,
        { createFulfillment: async (ctx, input) => (calls.fulfillments.push({ channel: ctx.channelId, input }), { id: calls.fulfillments.length }) },
        { transitionToState: async () => ({}) },
        { findOne: async (_ctx, id) => (calls.channels.push(String(id)), { id: String(id) }) },
        { publish: async event => calls.events.push(event) });
    return { service, calls };
}

const ctx = channelId => ({ channelId, activeUserId: '1', copy(channel) { return { ...this, channelId: channel.id }; } });

test('ECOMM-190: el almacén de turno despacha a la vez los pedidos de cada taller en su canal, con la guía del envío', async () => {
    const shipment = { id: 1, aggregateOrderId: 9, orderCode: 'AGG', status: 'PENDING', carrierName: 'Servientrega', trackingUrl: 'https://rastreo.example/{guia}', participants: [] };
    const docs = [{ id: 1, kind: 'GUIA_REMISION', fileName: 'remision.pdf', mimeType: 'application/pdf' }, { id: 2, kind: 'GUIA_ENVIO', fileName: 'envio.pdf', mimeType: 'application/pdf' }];
    const { service, calls } = fakeService({ rows: [row('Wonderland'), row('GUSMAR')], docs, shipment });
    await assert.rejects(service.dispatch(ctx('3'), 1, 'SRV-1', true), /Forbidden/, 'solo el almacén de turno despacha');
    await assert.rejects(service.dispatch(ctx('4'), 1, 'SRV-1', true), /Adjunta la factura electrónica antes de confirmar el despacho\./, 'faltan documentos del turno');
    docs.push({ id: 3, kind: 'FACTURA', fileName: 'factura-turno.pdf', mimeType: 'application/pdf' });
    await assert.rejects(service.dispatch(ctx('4'), 1, ' ', true), /número de guía/);
    assert.equal(await service.dispatch(ctx('4'), 1, 'SRV-1', true), true);
    assert.deepEqual(calls.fulfillments.map(item => item.channel), ['4', '3'], 'cada pedido se despacha en el canal de su taller');
    assert.deepEqual(calls.fulfillments[1].input.handler.arguments, [{ name: 'method', value: 'Servientrega' }, { name: 'trackingCode', value: 'SRV-1' }]);
    const delivery = calls.operations[0].details.delivery;
    assert.deepEqual([delivery.carrier, delivery.trackingCode, delivery.trackingUrl, delivery.communityShipmentId, delivery.consolidator, delivery.code], ['Servientrega', 'SRV-1', 'https://rastreo.example/SRV-1', '1', 'Wonderland', 'NE-4-C-Wonderland']);
    assert.deepEqual(calls.recorded, { code: 'SRV-1', workshops: ['Wonderland', 'GUSMAR'] });
    assert.equal(calls.events.length, 2, 'un correo por pedido de taller');
    assert.equal(shipment.status, 'SHIPPED');
    await assert.rejects(service.dispatch(ctx('4'), 1, 'SRV-2', true), /ya no está pendiente/);
});

test('ECOMM-190: sin la entrega de un taller pagado no se despacha ningún pedido', async () => {
    const shipment = { id: 1, aggregateOrderId: 9, orderCode: 'AGG', status: 'PENDING', carrierName: 'Servientrega', trackingUrl: '', participants: [] };
    const docs = ['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'].map((kind, index) => ({ id: index + 1, kind, fileName: `${kind}.pdf`, mimeType: 'application/pdf' }));
    const { service, calls } = fakeService({ rows: [row('Wonderland'), row('GUSMAR', { handedOver: false })], docs, shipment });
    await assert.rejects(service.dispatch(ctx('4'), 1, 'SRV-1', false), /Falta la entrega de GUSMAR\./);
    assert.equal(calls.fulfillments.length, 0);
});

test('ECOMM-190: el taller entrega al turno solo con el envío pendiente, y queda constancia en su pedido', async () => {
    const shipment = { id: 1, aggregateOrderId: 9, status: 'PENDING', participants: [] };
    const { service, calls } = fakeService({ rows: [], docs: [], shipment });
    assert.equal(await service.handOver(ctx('3'), 11, true), true);
    assert.deepEqual(calls.handover, { id: 1, channelId: '3', handedOver: true });
    assert.deepEqual([calls.operations[0].details.handover.shipmentId, calls.operations[0].details.handover.consolidator], ['1', 'Wonderland']);
    assert.equal(await service.handOver(ctx('3'), 11, false), true);
    assert.equal(calls.operations[1].details.handover, undefined, 'deshacer quita la constancia');
    shipment.status = 'SHIPPED';
    await assert.rejects(service.handOver(ctx('3'), 11, true), /no está en un envío comunitario pendiente/);
});

test('ECOMM-190: «Pagos y despacho» y «Notificaciones» siguen el flujo nuevo', () => {
    const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
    assert.doesNotMatch(read('shipping/api/shipping.graphql.ts'), /setCommunityShipmentHandover|markCommunityShipmentShipped/, 'ya no se marca el envío sin despachar los pedidos');
    assert.doesNotMatch(read('shipping/dashboard/notifications-page.tsx'), /setCommunityShipmentHandover|markCommunityShipmentShipped/);
    assert.match(read('warehouse/services/warehouse.service.ts'), /AND \(op\.details -> 'handover'\) IS NULL/, 'lo entregado al turno no cuenta como por despachar');
    assert.match(read('shipping/shipping.plugin.ts'), /exports: \[MarketplaceShippingService, CommunityShipmentService\]/);
});
