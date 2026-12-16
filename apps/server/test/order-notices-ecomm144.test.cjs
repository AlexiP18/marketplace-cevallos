const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { WarehouseNoticeService } = require('../src/plugins/shipping/services/warehouse-notice.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function service(rows) {
    const saved = [];
    const repo = {
        query: async (_sql, params) => rows.filter(row => row.match(params[0])),
        count: async ({ where }) => saved.filter(item => item.channelId === where.channelId && item.kind === where.kind && item.orderId === where.orderId).length,
        save: async value => (saved.push(value), value),
    };
    return { notices: new WarehouseNoticeService({ getRepository: () => repo }), saved };
}

test('ECOMM-144: una compra crea «Nueva compra» en cada taller del pedido, sin duplicarse', async () => {
    const rows = [
        { id: 11, code: 'AAA', channelId: 3, pairs: 2, total: 9000, currency: 'USD', match: id => id === 50 },
        { id: 12, code: 'BBB', channelId: 4, pairs: 1, total: 4500, currency: 'USD', match: id => id === 50 },
    ];
    const { notices, saved } = service(rows);
    const expires = new Date('2026-11-27T15:30:00Z');
    await notices.newOrder({}, 50, expires);
    await notices.newOrder({}, 50, expires);
    assert.deepEqual(saved.map(item => [item.channelId, item.kind, item.orderId, item.title]), [[3, 'NEW_ORDER', 11, 'Nueva compra · pedido AAA'], [4, 'NEW_ORDER', 12, 'Nueva compra · pedido BBB']]);
    assert.match(saved[0].body, /^2 pares por \$\s?90,00\. El comprador tiene hasta el .+ para pagar\.$/);
});

test('ECOMM-144: comprobante por revisar y pago confirmado, con enlace al pedido', async () => {
    const { notices, saved } = service([{ id: 11, code: 'AAA', channelId: 3, pairs: 1, total: 4500, currency: 'USD', match: id => id === 11 }]);
    await notices.paymentProof({}, 11, 3, 4500, 'USD', new Date('2026-11-27T15:30:00Z'));
    await notices.paymentConfirmed({}, 11);
    assert.deepEqual(saved.map(item => [item.kind, item.orderId, item.title]), [['PAYMENT_PROOF', 11, 'Comprobante por revisar · pedido AAA'], ['PAYMENT_CONFIRMED', 11, 'Pago confirmado · pedido AAA']]);
    assert.match(saved[1].body, /1 par listo para alistar/);
});

test('ECOMM-144: los avisos salen de los eventos de compra, comprobante y pago, y la migración enlaza el pedido', () => {
    const plugin = read('src/plugins/shipping/shipping.plugin.ts');
    assert.match(plugin, /ofType\(MarketplaceOrderReservedEvent\)\.subscribe/);
    assert.match(plugin, /ofType\(PaymentProofSubmittedEvent\)\.subscribe/);
    assert.match(plugin, /event\.toState === 'PaymentSettled' && event\.order\.type === OrderType\.Seller/);
    assert.match(read('src/migrations/1791779300000-warehouse-order-notices.ts'), /ADD COLUMN "orderId" integer/);
    assert.match(read('src/plugins/shipping/api/shipping.graphql.ts'), /warehouseOrderNotices\(afterId: ID\): \[ShippingNotification!\]!/);
});

test('ECOMM-144: el dashboard consulta en vivo y abre el modal con lo nuevo', () => {
    const notice = read('src/plugins/warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /export const NOTICE_POLL_MS = 15_000;/);
    assert.match(notice, /window\.setInterval\(\(\) => void check\(false\), NOTICE_POLL_MS\)/);
    assert.match(notice, /if \(showOnEntry \|\| \(forModal\.length && !initial\)\) \{/, 'lo nuevo abre el modal aunque el dashboard ya estuviera abierto');
    assert.match(notice, /void client\.invalidateQueries\(\{ queryKey: \['warehouse-dispatch'\] \}\);/, 'y actualiza Pagos y despacho');
    assert.doesNotMatch(notice, /sessionStorage\.setItem\(key, '1'\)/, 'ya no se marca como visto sin haber mostrado nada');
    const page = read('src/plugins/shipping/dashboard/notifications-page.tsx');
    assert.match(page, /refetchInterval: LIVE_MS/);
    // ECOMM-230: la campana del encabezado es el panel de notificaciones; su conteo sigue consultándose cada 15 s.
    const center = read('src/plugins/shipping/dashboard/notification-center.tsx');
    assert.match(center, /const LIVE_MS = 15_000;/);
    assert.match(center, /queryKey: \['shipping-notifications', 'unread', activeChannel\?\.id\],[\s\S]*?refetchInterval: LIVE_MS,/);
    assert.match(page, /Ver pedido/);
});
