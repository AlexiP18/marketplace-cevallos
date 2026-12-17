const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const { validateDispatchDocument } = require('../src/plugins/warehouse/services/dispatch-document');
const { DispatchDocumentsSentEvent } = require('../src/plugins/warehouse/events/dispatch-documents-sent.event');
const handlers = require('../src/plugins/notifications/email-handlers');
const { reviewTab, dispatchTab, sortForTab } = require('../src/plugins/warehouse/dashboard/dispatch-tabs');

const pdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 guía').toString('base64')}`;
const xml = `data:text/xml;base64,${Buffer.from('﻿<?xml version="1.0"?><factura/>').toString('base64')}`;
const ctx = { channelId: 2, activeUserId: 8 };

test('ECOMM-141: guía en PDF o imagen y factura en PDF o XML del SRI, con contenido real y hasta 1 MB', () => {
    assert.deepEqual(validateDispatchDocument({ kind: 'GUIA_REMISION', fileName: 'Guía 001.pdf', file: pdf }), { kind: 'GUIA_REMISION', mimeType: 'application/pdf', size: 14, fileName: 'Guía 001.pdf' });
    assert.equal(validateDispatchDocument({ kind: 'FACTURA', fileName: '../../factura.xml', file: xml }).fileName, '..-..-factura.xml', 'sin rutas en el nombre');
    assert.throws(() => validateDispatchDocument({ kind: 'FACTURA', fileName: 'f.png', file: 'data:image/png;base64,AAAA' }), /PDF o el XML/);
    assert.throws(() => validateDispatchDocument({ kind: 'GUIA_REMISION', fileName: 'g.pdf', file: 'data:application/pdf;base64,SG9sYQ==' }), /contenido/);
    assert.throws(() => validateDispatchDocument({ kind: 'OTRO', fileName: 'g.pdf', file: pdf }), /guía de remisión, guía de envío o factura/);
    const big = `data:application/pdf;base64,${Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(1024 * 1024)]).toString('base64')}`;
    assert.throws(() => validateDispatchDocument({ kind: 'GUIA_REMISION', fileName: 'g.pdf', file: big }), /1 MB/);
});

function dispatchService({ record = { details: {} }, docs = [], community = null } = {}) {
    const calls = [], events = [];
    const repos = {
        WarehousePickScan: { count: async () => 2 },
        WarehouseOrderOperation: { findOne: async () => record, save: async value => { calls.push(['save', value]); return value; } },
        WarehouseDispatchDocument: {
            count: async ({ where } = {}) => docs.filter(doc => !where?.kind || doc.kind === where.kind).length,
            find: async () => docs.map(doc => ({ kind: doc.kind })),
            save: async value => { docs.push({ ...value, id: docs.length + 1, createdAt: new Date() }); return docs.at(-1); },
            createQueryBuilder: () => { const q = { addSelect: () => q, where: () => q, orderBy: () => q, getMany: async () => docs }; return q; },
        },
    };
    const service = new WarehouseService({ getRepository: (_ctx, type) => repos[type.name] }, {}, {}, {}, {
        createFulfillment: async () => ({ id: 7 }),
    }, { transitionToState: async () => ({}) }, {}, {}, {}, { publish: async event => events.push(event) }, {
        offeredCarriers: async () => [{ id: '1', name: 'Servientrega', kind: 'COURIER', trackingUrl: 'https://rastreo.example/{guia}' }],
    }, { forSellerOrder: async () => community });
    service.operationalOrder = async () => ({ id: 5, code: 'ABC', state: 'PaymentSettled', payments: [{ state: 'Settled', amount: 5000 }], totalWithTax: 5000, lines: [{ id: 1, quantity: 2 }], customer: { emailAddress: 'cliente@example.com' } });
    return { service, record, calls, events, docs };
}

test('ECOMM-141: el despacho guarda transportista de la lista, costo, peso y valor, y envía los documentos al cliente', async () => {
    // ECOMM-180: los tres documentos son obligatorios para despachar.
    const { service, record, events, docs } = dispatchService({ docs: [{ id: 1, kind: 'GUIA_REMISION', fileName: 'guia.pdf', mimeType: 'application/pdf', data: pdf }] });
    await assert.rejects(service.dispatch(ctx, 5, 'Servientrega', 'G-1', {}), /Adjunta los documentos que faltan: guía de envío y factura electrónica antes de confirmar el despacho\./);
    docs.push({ id: 2, kind: 'GUIA_ENVIO', fileName: 'envio.pdf', mimeType: 'application/pdf', data: pdf }, { id: 3, kind: 'FACTURA', fileName: 'factura.xml', mimeType: 'text/xml', data: xml });
    await assert.rejects(service.dispatch(ctx, 5, 'Servientrega', 'G-1', { carrierId: '99' }), /no está en la lista/);
    await assert.rejects(service.dispatch(ctx, 5, 'Servientrega', 'G-1', { weightKg: 500 }), /peso/);
    await service.dispatch(ctx, 5, 'Servientrega', 'SRV 1', { carrierId: '1', shippingCost: 690, packageValue: 4500, weightKg: 1.2, sendToCustomer: true });
    const delivery = record.details.delivery;
    assert.deepEqual([delivery.carrierId, delivery.shippingCost, delivery.packageValue, delivery.weightKg, delivery.trackingUrl], ['1', 690, 4500, 1.2, 'https://rastreo.example/SRV%201']);
    assert.ok(delivery.sentToCustomerAt, 'queda constancia del envío al cliente');
    assert.equal(events.length, 1);
    assert.ok(events[0] instanceof DispatchDocumentsSentEvent);
    assert.deepEqual(events[0].documents.map(document => document.fileName), ['guia.pdf', 'envio.pdf', 'factura.xml']);
    assert.deepEqual(events[0].documents[0], { fileName: 'guia.pdf', mimeType: 'application/pdf', base64: pdf.split(',')[1] });
});

test('ECOMM-190: el pedido de un envío comunitario pendiente no se despacha por separado', async () => {
    const docs = ['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'].map((kind, index) => ({ id: index + 1, kind, fileName: `${kind}.pdf`, mimeType: 'application/pdf', data: pdf }));
    const pending = dispatchService({ docs, community: { status: 'PENDING', participants: [] } });
    await assert.rejects(pending.service.dispatch(ctx, 5, 'Servientrega', 'G-1', {}), /Este pedido va en el envío comunitario: entrégalo al almacén de turno con tu factura electrónica\./);
    const shipped = dispatchService({ docs, community: { status: 'SHIPPED', participants: [] } });
    assert.equal(await shipped.service.dispatch(ctx, 5, 'Servientrega', 'G-1', {}), true, 'fuera de un envío pendiente sigue el despacho normal');
});

test('ECOMM-141/148: documentos solo con el pago confirmado, uno de cada tipo, y el envío exige el despacho', async () => {
    const { service, docs } = dispatchService();
    const saved = await service.addDispatchDocument(ctx, { orderId: 5, kind: 'FACTURA', fileName: 'factura.xml', file: xml });
    assert.deepEqual([saved.kind, saved.fileName, saved.mimeType], ['FACTURA', 'factura.xml', 'text/xml']);
    await assert.rejects(service.addDispatchDocument(ctx, { orderId: 5, kind: 'FACTURA', fileName: 'otra.xml', file: xml }), /Ya adjuntaste la factura electrónica de este pedido\. Quítala para adjuntar otra\./);
    assert.equal((await service.addDispatchDocument(ctx, { orderId: 5, kind: 'GUIA_REMISION', fileName: 'guia.pdf', file: pdf })).kind, 'GUIA_REMISION', 'otro tipo sí');
    await assert.rejects(service.sendDispatchDocuments(ctx, 5), /Primero confirma el despacho/);
    service.operationalOrder = async () => ({ id: 5, state: 'ArrangingPayment' });
    await assert.rejects(service.addDispatchDocument(ctx, { orderId: 5, kind: 'FACTURA', fileName: 'f.xml', file: xml }), /pago confirmado/);
});

test('ECOMM-141: el correo al cliente adjunta los documentos', () => {
    const handler = handlers.calzarteEmailHandlers.find(item => item.type === 'dispatch-documents');
    assert.ok(handler);
    const attachments = handler.setAttachmentsFn({ documents: [{ fileName: 'guia.pdf', mimeType: 'application/pdf', base64: 'QUJD' }] });
    assert.deepEqual(attachments, [{ filename: 'guia.pdf', content: 'QUJD', encoding: 'base64', contentType: 'application/pdf' }]);
    const template = fs.readFileSync(path.join(__dirname, '../static/email/templates/dispatch-documents/body.hbs'), 'utf8');
    assert.match(template, /\{\{documentsSummary\}\}/);
});

test('ECOMM-141: pestañas de revisión y despacho, en orden de llegada', () => {
    const order = (state, operation = {}, placedAt = '2026-11-20T10:00:00Z') => ({ state, operation, placedAt });
    assert.equal(reviewTab(order('ArrangingPayment', { status: 'PENDING' })), 'PENDING');
    assert.equal(reviewTab(order('ArrangingPayment')), 'PENDING', 'sin comprobante también espera el pago');
    assert.equal(reviewTab(order('PaymentSettled', { status: 'APPROVED' })), 'REVIEWED');
    assert.equal(reviewTab(order('Cancelled', { status: 'REJECTED' })), 'CANCELLED');
    assert.equal(reviewTab(order('Cancelled')), null, 'una reserva vencida sin comprobante no es un comprobante');
    assert.equal(reviewTab(order('PaymentSettled')), null, 'pagado con PayPal: no hay comprobante');
    assert.equal(dispatchTab(order('PaymentSettled', { status: 'APPROVED' })), 'READY');
    assert.equal(dispatchTab(order('Shipped', { delivery: { date: '2026-11-21T00:00:00Z' } })), 'SHIPPED');
    const a = order('ArrangingPayment', { status: 'PENDING', uploadedAt: '2026-11-20T12:00:00Z' });
    const b = order('ArrangingPayment', { status: 'PENDING', uploadedAt: '2026-11-20T09:00:00Z' });
    const c = order('ArrangingPayment', {}, '2026-11-19T00:00:00Z');
    assert.deepEqual(sortForTab([a, c, b], 'PENDING'), [b, a, c], 'primero los comprobantes, el que llegó antes arriba');
    const old = order('PaymentSettled', { status: 'APPROVED', reviewedAt: '2026-11-01T00:00:00Z' });
    const recent = order('PaymentSettled', { status: 'APPROVED', reviewedAt: '2026-11-25T00:00:00Z' });
    assert.deepEqual(sortForTab([old, recent], 'REVIEWED'), [recent, old]);
});

test('ECOMM-141: aviso al iniciar sesión y API del despacho', () => {
    const index = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/dashboard/index.tsx'), 'utf8');
    assert.match(index, /customProviders: \[\{ id: 'warehouse-pending-review-notice', location: 'layout', component: PendingReviewNotice \}\]/);
    const notice = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/dashboard/pending-review-notice.tsx'), 'utf8');
    // ECOMM-144: el modal ya no se marca como visto si no había nada; consulta en vivo (ver order-notices-ecomm144).
    // ECOMM-163: una vez por inicio de sesión, con todos los avisos activos sin leer.
    // ECOMM-158: también con pedidos pagados por alistar o despachar (ver pending-work-ecomm158).
    assert.match(notice, /const showOnEntry = initial && readSeen\(entry\) !== loginStamp && \(\(count \?\? 0\) > 0 \|\| active\.length > 0 \|\| workItems\(pendingWork\)\.length > 0\);/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/api/warehouse.graphql.ts'), 'utf8');
    for (const operation of ['warehouseDispatchDetails(orderId: ID!)', 'addWarehouseDispatchDocument(', 'removeWarehouseDispatchDocument(', 'sendWarehouseDispatchDocuments(', 'details: WarehouseDispatchInput']) assert.ok(schema.includes(operation), operation);
    const plugin = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/warehouse.plugin.ts'), 'utf8');
    assert.match(plugin, /\[config\.apiOptions\.adminApiPath \|\| 'admin-api', '2mb'\]/);
    const page = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/dashboard/dispatch-page.tsx'), 'utf8');
    assert.match(page, /lg:grid-cols-\[22rem_minmax\(0,1fr\)\]/, 'lista a la izquierda y vista previa a la derecha');
    assert.match(page, /max-h-\[70vh\] space-y-2 overflow-y-auto/);
    // ECOMM-192: con filtros activos, el pedido elegido sigue a la vista aunque no esté en la lista filtrada.
    assert.match(page, /const order = list\.find\(item => item\.id === selected\) \?\? tabList\.find\(item => item\.id === selected\) \?\? list\[0\];/, 'por defecto, el primero');
});

test('ECOMM-146 (revisión 2026-12-04): las tarjetas de «Despachados» muestran la fecha del despacho', () => {
    const page = fs.readFileSync(path.join(__dirname, '..', 'src/plugins/warehouse/dashboard/dispatch-page.tsx'), 'utf8');
    assert.match(page, /tab === 'SHIPPED' && item\.operation\.delivery\?\.date && <span[^>]*data-dispatch-date>/);
    assert.match(page, /Despachado el \{dateTime\(item\.operation\.delivery\.date\)\}/);
});
