const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { orderProgress, overallStage, workshopStage } = require('../src/plugins/warehouse/services/order-progress');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');

test('ECOMM-143: etapas del pedido según el pago, el alistamiento y el despacho', () => {
    assert.equal(workshopStage({ state: 'ArrangingPayment', scanned: 0, proof: null }), 'PENDING_PAYMENT');
    assert.equal(workshopStage({ state: 'ArrangingPayment', scanned: 0, proof: 'PENDING' }), 'PAYMENT_REVIEW');
    assert.equal(workshopStage({ state: 'ArrangingPayment', scanned: 0, proof: 'REJECTED' }), 'PENDING_PAYMENT');
    assert.equal(workshopStage({ state: 'PaymentSettled', scanned: 0, proof: 'APPROVED' }), 'PAYMENT_APPROVED');
    assert.equal(workshopStage({ state: 'PaymentSettled', scanned: 1, proof: 'APPROVED' }), 'PICKING');
    assert.equal(workshopStage({ state: 'Shipped', scanned: 2, proof: null }), 'SHIPPED');
    assert.equal(workshopStage({ state: 'Delivered', scanned: 2, proof: null }), 'DELIVERED');
    assert.equal(workshopStage({ state: 'Cancelled', scanned: 0, proof: 'REJECTED' }), 'CANCELLED');
});

test('ECOMM-143: con varios talleres, el avance es el del más atrasado y los cancelados no cuentan', () => {
    assert.equal(overallStage(['SHIPPED', 'PICKING']), 'PICKING');
    assert.equal(overallStage(['CANCELLED', 'SHIPPED']), 'SHIPPED');
    assert.equal(overallStage(['CANCELLED']), 'CANCELLED');
    const progress = orderProgress([
        { code: 'A', state: 'Shipped', workshop: 'Wonderland', pairs: 2, scanned: 2, proof: 'APPROVED' },
        { code: 'B', state: 'PaymentSettled', workshop: 'GUSMAR', pairs: 3, scanned: 5, proof: 'APPROVED' },
    ]);
    assert.deepEqual(progress, { stage: 'PICKING', workshops: [
        { orderCode: 'A', workshop: 'Wonderland', stage: 'SHIPPED', pairs: 2, scanned: 2, rejection: null, approvedAt: null, logo: null },
        { orderCode: 'B', workshop: 'GUSMAR', stage: 'PICKING', pairs: 3, scanned: 3, rejection: null, approvedAt: null, logo: null },
    ] });
});

test('ECOMM-143: el pedido principal lee sus pedidos de taller; un pedido de taller, el suyo', async () => {
    const calls = [];
    const service = Object.create(WarehouseService.prototype);
    service.connection = { getRepository: () => ({ query: async (sql, params) => { calls.push([sql, params]); return [{ code: 'A', state: 'ArrangingPayment', workshop: 'W', pairs: 1, scanned: 0, proof: 'PENDING' }]; } }) };
    assert.equal((await service.customerProgress({}, { id: 7, type: 'Aggregate' })).stage, 'PAYMENT_REVIEW');
    assert.match(calls[0][0], /o\."aggregateOrderId" = \$1/);
    await service.customerProgress({}, { id: 8, type: 'Seller' });
    assert.match(calls[1][0], /WHERE o\.id = \$1/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/marketplace.plugin.ts'), 'utf8');
    assert.match(schema, /extend type Order \{ marketplaceProgress: MarketplaceOrderProgress! \}/);
});
