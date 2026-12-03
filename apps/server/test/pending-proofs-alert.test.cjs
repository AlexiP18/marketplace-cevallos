const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-120: la campana del dashboard avisa de los comprobantes pendientes del almacén', () => {
    const alert = read('warehouse/dashboard/pending-proofs-alert.tsx');
    assert.match(alert, /warehousePendingProofCount/);
    assert.match(alert, /shouldShow: count => count > 0/);
    assert.match(alert, /recheckInterval: 15_000/, 'ECOMM-144: se revisa cada 15 s');
    assert.match(alert, /to="\/warehouse\/dispatch"/);
    assert.match(read('warehouse/dashboard/index.tsx'), /alerts: \[pendingProofsAlert\]/);
});

test('ECOMM-120: solo cuenta comprobantes pendientes de pedidos por pagar del canal activo', () => {
    const service = read('warehouse/services/warehouse.service.ts');
    const body = service.slice(service.indexOf('async pendingProofCount'), service.indexOf('async saveProof'));
    assert.match(body, /this\.actor\(ctx, \['ADMINISTRADOR', 'DESPACHADOR'\]\);\s*return this\.pendingProofs\(ctx\)\.getCount\(\);/);
    assert.match(body, /o\.state = :state', \{ state: 'ArrangingPayment' \}/);
    assert.match(body, /op\.channelId = :channel', \{ channel: ctx\.channelId \}/);
    assert.match(body, /'status' = 'PENDING'/);
});

test('ECOMM-120: la lista de despacho incluye los comprobantes pendientes fuera de los 100 pedidos recientes', () => {
    const service = read('warehouse/services/warehouse.service.ts');
    const body = service.slice(service.indexOf('async dispatchOrders'), service.indexOf('async pendingProofCount'));
    assert.match(body, /const missing = pending\.filter\(id => !recent\.some\(order => Number\(order\.id\) === id\)\);/);
    assert.match(body, /andWhere\('o\.id IN \(:\.\.\.missing\)', \{ missing \}\)/);
    assert.match(body, /orderId: In\(orders\.map\(order => Number\(order\.id\)\)\)/, 'auditoría P3: solo las operaciones de los pedidos listados');
});

test('ECOMM-120: Pagos y despacho muestra estados en español, pendientes primero y abre el pedido del correo', () => {
    const page = read('warehouse/dashboard/dispatch-page.tsx');
    assert.doesNotMatch(page, /<select[^>]*value=\{selected\}/, 'los pedidos ya no van en un desplegable');
    assert.match(page, /ArrangingPayment: 'Pendiente de pago'/);
    // ECOMM-141: el orden (comprobantes por revisar primero, en orden de llegada) vive en dispatch-tabs.ts.
    assert.match(page, /PENDING: sortForTab\(orders\.filter\(order => reviewTab\(order\) === 'PENDING'\), 'PENDING'\)/);
    assert.match(read('warehouse/dashboard/dispatch-tabs.ts'), /const waiting = \(order: T\) => \(order\.operation\.status === 'PENDING' \? 0 : 1\);/);
    assert.match(page, /get\('pedido'\)/);
    assert.match(page, /refetchInterval: 15_000/, 'ECOMM-144: la lista se actualiza sola');
    const { emailLinks } = (require('ts-node').register({ transpileOnly: true, project: path.join(__dirname, '../tsconfig.json') }), require('../src/plugins/notifications/email-format'));
    assert.equal(emailLinks({ storefrontUrl: 'https://t.invalid', dashboardUrl: 'https://d.invalid/dashboard' }).dispatchOrder(48), 'https://d.invalid/dashboard/warehouse/dispatch?pedido=48');
    assert.match(read('notifications/email-content.ts'), /actionUrl: links\.dispatchOrder\(proof\.orderId\)/);
});
