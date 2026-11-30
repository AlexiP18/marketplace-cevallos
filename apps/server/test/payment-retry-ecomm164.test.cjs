const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { WarehouseNoticeService } = require('../src/plugins/shipping/services/warehouse-notice.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-164: contrato de la Admin API y de las instrucciones de pago', () => {
    assert.match(read('src/plugins/warehouse/api/warehouse.graphql.ts'), /reviewWarehousePayment\(orderId: ID!, approve: Boolean!, reason: String, keepReservation: Boolean\): Boolean!/);
    assert.match(read('src/plugins/warehouse/api/warehouse.resolver.ts'), /this\.warehouse\.reviewPayment\(ctx, orderId, approve, reason, Boolean\(keepReservation\)\)/);
    assert.match(read('src/plugins/marketplace/marketplace.plugin.ts'), /proofReason: String proofReviewedAt: String/);
    const service = read('src/plugins/warehouse/services/warehouse.service.ts');
    assert.match(service, /proofReason: record\?\.details\?\.status === 'REJECTED'/, 'el comprador ve el motivo solo de un comprobante rechazado');
    assert.match(read('src/plugins/notifications/email-handlers.ts'), /paymentProofRetryHandler = new EmailEventListener\('payment-proof-retry'\)\n\s+\.on\(PaymentProofRetryEvent\)/);
});

test('ECOMM-164: el aviso de un comprobante nuevo vuelve a llegar tras retener la reserva', async () => {
    const counts = [];
    const updates = [];
    const repo = {
        count: async ({ where }) => { counts.push(where); return 0; },
        save: async () => ({}),
        update: async (where, values) => updates.push([where, values]),
        query: async () => [{ id: 21, code: 'CH-1', channelId: 2, pairs: 1, total: 5000, currency: 'USD' }],
    };
    const service = new WarehouseNoticeService({ getRepository: () => repo });
    await service.paymentProof({}, 21, 2, 5000, 'USD', new Date('2026-11-30T23:00:00Z'));
    assert.ok('readAt' in counts[0], 'el comprobante solo se compara con avisos sin leer');
    await service.proofHandled({}, 21, 2);
    assert.deepEqual(updates[0][0].channelId, 2);
    assert.equal(updates[0][0].kind, 'PAYMENT_PROOF');
    assert.ok(updates[0][1].readAt instanceof Date, 'el aviso del comprobante rechazado queda atendido');
    assert.match(read('src/plugins/shipping/shipping.plugin.ts'), /ofType\(PaymentProofRetryEvent\)\.subscribe\(event => void this\.notices\.proofHandled/);
});

test('ECOMM-164: Pagos y despacho muestra las tres decisiones juntas y los dos rechazos piden motivo', () => {
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /data-review-decisions/);
    for (const label of ['Aprobar pago', 'Rechazar y retener reserva', 'Rechazar y liberar reserva']) assert.ok(page.includes(`label: '${label}'`), label);
    assert.match(page, /keepReservation: \$keep/);
    assert.match(page, /keep: rejecting === 'keep'/);
    assert.match(page, /'Rechazado · esperando otro comprobante'/);
    assert.match(page, /\(!order\.operation\.status \|\| order\.operation\.status === 'REJECTED'\) && <form/, 'el taller puede registrar el nuevo comprobante recibido por otro medio');
});
