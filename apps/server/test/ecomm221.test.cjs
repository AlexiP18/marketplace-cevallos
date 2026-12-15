require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const pending = require('../src/plugins/warehouse/dashboard/pending-reception');
const model = require('../src/plugins/labeling/shared/receipt-reprint');
const { receiptOrderId } = require('../src/plugins/warehouse/services/warehouse.service');
const { WarehouseReceptionService } = require('../src/plugins/warehouse/services/warehouse-reception.service');

const G1 = '11111111-1111-4111-8111-111111111111';
const G2 = '22222222-2222-4222-8222-222222222222';
const receipt = (id, groupId, orderNumber, extra = {}) => ({ id, createdAt: `2026-12-14T10:00:0${id}Z`, variantId: `9${id}`, sku: `M-${id}`, quantity: 3, pending: 3, unprinted: 3, labelBatchId: G1, reason: 'Ingreso', groupId, groupName: null, orderNumber, product: null, ...extra });

test('ECOMM-221: cada guardado es una orden, por etiquetar hasta que todos sus pares tienen etiqueta', () => {
    const orders = pending.pendingOrders({ legacy: [], receipts: [
        receipt('1', G1, 1, { unprinted: 0 }), receipt('2', G1, 1, { unprinted: 1 }), receipt('3', G2, 3, { unprinted: 0 })] });
    assert.deepEqual(orders.map(order => [order.name, order.status, order.pairs, order.unprinted]), [['Orden n.º 3', 'ETIQUETADA', 3, 0], ['Orden n.º 1', 'POR_ETIQUETAR', 6, 1]]);
    assert.ok(pending.matchesPending(orders[0].rows[0], 'orden 3'));
});

test('ECOMM-221: las etiquetas de una orden llevan el camino de vuelta', () => {
    const [sheet] = pending.labelSheets([{ labelBatchId: G1, variantId: '9', pairs: 2, product: null, sku: 'X' }], true, G2);
    assert.deepEqual(sheet.search, { lote: G1, variante: '9', pares: '2', solo: 'recepcion', orden: G2 });
    assert.deepEqual(model.receiptReprintSearch([{ batch: G1, variantId: '9', pairs: 2 }]), { lote: G1, variante: '9', pares: '2' });
});

test('ECOMM-221: la clave de un guardado da siempre la misma orden y no cruza almacenes', () => {
    const id = receiptOrderId(23, 'k-guardado-1');
    assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$/);
    assert.equal(receiptOrderId('23', 'k-guardado-1'), id);
    assert.notEqual(receiptOrderId(24, 'k-guardado-1'), id);
    assert.throws(() => receiptOrderId(23, "x' OR 1=1"), /clave de la orden/);
});

test('ECOMM-221: unificar pide dos órdenes distintas, y repetir la solicitud no falla', async () => {
    const rows = [{ id: 1, groupId: G1, groupName: null }, { id: 2, groupId: G1, groupName: null }];
    const updates = [];
    const repo = { find: async () => rows, update: async (_where, value) => { updates.push(value); } };
    const service = new WarehouseReceptionService({ getRepository: () => repo }, { actor: async () => ({}), lockRequest: async (_ctx, key) => key }, {}, {});
    const merge = name => service.merge({ channelId: 23 }, { receiptIds: ['1', '2'], name, requestKey: 'clave-123' });
    await assert.rejects(merge('Remisión 8'), /al menos dos órdenes/);
    rows.forEach(row => { row.groupName = 'Remisión 8'; });
    assert.deepEqual(await merge('Remisión 8'), { groupId: G1, groupName: 'Remisión 8', receipts: 2 });
    assert.equal(updates.length, 0);
    rows[1].groupId = G2;
    assert.equal((await merge('Las dos')).receipts, 2);
    assert.equal(updates.length, 1);
});

test('ECOMM-221: ubicar solo se ofrece en lo etiquetado, y los ingresos llevan a su orden', () => {
    const panel = read('src/plugins/warehouse/dashboard/pending-reception-panel.tsx');
    assert.equal(panel.match(/Ubicar en perchas/g).length, 1);
    assert.match(panel, /order\.status === 'ETIQUETADA' && <Button[\s\S]{0,400}Ubicar en perchas/);
    assert.ok(!panel.includes('Unir en un solo ingreso'));
    const matrix = read('src/plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx');
    assert.match(matrix, /orderKey: orderKey\.current/);
    assert.match(matrix, /\{ orden: received\.orderId \}/);
    assert.match(read('src/plugins/warehouse/dashboard/workshop-receipt.tsx'), /orderKey: orderKey\.current/);
});
