const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { WarehouseNoticeService, ACTIVE_NOTICE_STATES } = require('../src/plugins/shipping/services/warehouse-notice.service');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-158: el aviso en vivo solo trae compras activas', async () => {
    assert.deepEqual(ACTIVE_NOTICE_STATES.awaitingPayment, ['ArrangingPayment']);
    for (const state of ['Shipped', 'Delivered', 'Cancelled']) {
        assert.ok(!ACTIVE_NOTICE_STATES.awaitingPayment.includes(state) && !ACTIVE_NOTICE_STATES.paid.includes(state), state);
    }
    const calls = [];
    const repo = {
        query: async (sql, params) => { calls.push({ sql, params }); return [{ id: 9 }, { id: 7 }]; },
        find: async options => [{ id: 9 }, { id: 7 }].filter(row => options.where.id._value.includes(row.id)),
    };
    const service = new WarehouseNoticeService({ getRepository: () => repo });
    const rows = await service.latest({ channelId: 4 }, 5);
    assert.deepEqual(rows.map(row => row.id), [9, 7]);
    const { sql, params } = calls[0];
    assert.match(sql, /JOIN "order" o ON o\.id = n\."orderId"/);
    assert.match(sql, /n\.kind IN \('NEW_ORDER', 'PAYMENT_PROOF'\) AND o\.state = ANY\(\$3::text\[\]\)/, 'compra y comprobante, solo esperando el pago');
    assert.match(sql, /n\.kind = 'PAYMENT_CONFIRMED' AND o\.state = ANY\(\$4::text\[\]\)/, 'pago confirmado, hasta despachar');
    assert.match(sql, /AND n\.id > \$5/);
    assert.deepEqual([params[0], params[4]], [4, 5]);
    const empty = new WarehouseNoticeService({ getRepository: () => ({ query: async () => [], find: async () => { throw new Error('no debe buscar'); } }) });
    assert.deepEqual(await empty.latest({ channelId: 4 }), []);
});

test('ECOMM-158: Etiquetas sin saltos del lienzo y con el aviso de logo en Mi almacén', () => {
    assert.match(read('labeling/dashboard/labeling-model.ts'), /if \(status === 'MISSING'\) return 'El negocio asociado no tiene logo\. Agrégalo en Multivendedor → Mi almacén\.';/);
    const page = read('labeling/dashboard/labeling-page.tsx');
    assert.match(page, /return <div className="min-w-0 max-w-full space-y-5 p-6">/);
    assert.match(read('labeling/dashboard/components/label-batch-generator.tsx'), /<div className="min-w-0 space-y-4 rounded-md border p-4 \[contain:inline-size\]" data-label-batch>/, 'la tabla de cantidades no ensancha la página');
});

test('ECOMM-158: las tarjetas de Pagos y despacho muestran los productos', () => {
    const page = read('warehouse/dashboard/dispatch-page.tsx');
    const card = page.slice(page.indexOf('function OrderCard'), page.indexOf('function ProofViewer'));
    assert.match(card, /order\.lines\.slice\(0, CARD_LINES\)\.map\(line =>/);
    assert.match(card, /× \{line\.quantity\}/);
    assert.match(card, /y \{order\.lines\.length - CARD_LINES\} producto\(s\) más/);
});
