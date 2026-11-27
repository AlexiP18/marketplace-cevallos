const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { pickSummary, sortPickOrders, matchesPickOrder, pickTarget } = require('../src/plugins/warehouse/dashboard/pick-orders');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const line = (id, variantId, quantity, shelves, extra = {}) => ({ id, variantId, sku: `SKU-${variantId}`, productName: 'Botín Urban', productCode: 'BOT-01', variantName: `Talla ${variantId}`, quantity, scanned: shelves.reduce((n, s) => n + s.scanned, 0), unlocated: 0, shelves, ...extra });
const shelf = (shelfId, quantity, scanned = 0) => ({ shelfId, code: `P-${shelfId}`, quantity, scanned });

test('ECOMM-149: estado de cada tarjeta y orden de la lista', () => {
    const ready = { id: '1', code: 'LISTO', state: 'PaymentSettled', lines: [line('a', 38, 1, [shelf('A1', 1, 1)])] };
    const progress = { id: '2', code: 'CURSO', state: 'PaymentSettled', lines: [line('b', 39, 2, [shelf('A1', 2, 1)])] };
    const pending = { id: '3', code: 'NUEVO', state: 'PaymentSettled', lines: [line('c', 40, 1, [shelf('A2', 1)])] };
    const blocked = { id: '4', code: 'SINPERCHA', state: 'PaymentSettled', lines: [line('d', 41, 1, [], { unlocated: 1 })] };
    assert.deepEqual(pickSummary(progress), { pairs: 2, scanned: 1, status: 'IN_PROGRESS', percent: 50 });
    assert.equal(pickSummary(ready).status, 'READY');
    assert.equal(pickSummary(blocked).status, 'BLOCKED');
    assert.deepEqual(sortPickOrders([ready, blocked, pending, progress]).map(order => order.code), ['CURSO', 'NUEVO', 'SINPERCHA', 'LISTO']);
});

test('ECOMM-149: el buscador encuentra el pedido por código, producto, código del producto o SKU', () => {
    const order = { id: '1', code: 'RRSS3MDLAQQ2HUER', state: 'PaymentSettled', lines: [line('a', 38, 1, [shelf('A1', 1)])] };
    for (const query of ['rrss3', 'botin', 'bot-01', 'sku-38', '']) assert.ok(matchesPickOrder(order, query), query);
    assert.ok(!matchesPickOrder(order, 'zapatilla'));
});

test('ECOMM-149: el QR va a la percha fijada si es de su variante; si no corresponde al pedido, no hay destino', () => {
    const order = { id: '1', code: 'A', state: 'PaymentSettled', lines: [line('a', 38, 3, [shelf('A1', 1, 1), shelf('A2', 2)]), line('b', 39, 1, [shelf('B1', 1)])] };
    assert.deepEqual(pickTarget(order, '38'), { lineId: 'a', shelfId: 'A2' }, 'la primera percha pendiente');
    assert.deepEqual(pickTarget(order, '39', { lineId: 'b', shelfId: 'B1' }), { lineId: 'b', shelfId: 'B1' });
    assert.deepEqual(pickTarget(order, '38', { lineId: 'b', shelfId: 'B1' }), { lineId: 'a', shelfId: 'A2' }, 'la fijada es de otra variante');
    assert.equal(pickTarget(order, '99'), null, 'el par no es de este pedido');
});

test('ECOMM-149: tarjetas con botón de QR, cámara en un diálogo y alerta visible si no corresponde', () => {
    const page = read('src/plugins/warehouse/dashboard/warehouse-page.tsx');
    assert.match(page, /aria-label=\{`Escanear pares del pedido \$\{order\.code\} con la cámara`\}/);
    assert.match(page, /<QrCode className="size-6" aria-hidden="true" \/>/);
    assert.match(page, /<Dialog open=\{Boolean\(scanning\)\}/);
    assert.match(page, /throw new Error\(`\$\{found\.sku\} \(\$\{found\.variantName\}\) no corresponde a un par pendiente del pedido \$\{order\.code\}\.`\)/);
    assert.match(page, /data-pick-rejected/);
    assert.match(page, /lg:grid-cols-\[24rem_minmax\(0,1fr\)\]/, 'lista a la izquierda, detalle a la derecha');
    const scanner = read('src/plugins/shared/dashboard/code-scanner.tsx');
    assert.match(scanner, /const \[enabled, setEnabled\] = useState\(autoStart\);/);
    assert.match(scanner, /scanRejected\(\);\s*setFlash\(true\);/);
    assert.match(scanner, /✗ NO CORRESPONDE/);
    assert.match(read('src/plugins/shared/dashboard/scan-feedback.ts'), /navigator\.vibrate\?\.\(\[220, 90, 220\]\)/);
});
