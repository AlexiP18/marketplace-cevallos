const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node/register/transpile-only');

const { LabelCodeService, ALREADY_PRINTED } = require('../src/plugins/labeling/services/label-code.service');
const { MarketplaceFileService } = require('../src/plugins/marketplace/marketplace-file.service');
const { receiptReprintSearch, readReprintMode } = require('../src/plugins/labeling/shared/receipt-reprint');
const { labelSheets } = require('../src/plugins/warehouse/dashboard/pending-reception');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const BATCH = '0b8f4c1e-2d3a-4f5b-9c6d-7e8f9a0b1c2d';

/** Base en memoria: códigos con su fecha de impresión y el registro de impresiones. */
function memoryCodes(printed = new Set()) {
    const records = [];
    const repo = {
        query: async (sql, values) => {
            if (sql.startsWith('SELECT id FROM label_code')) return values[0].filter(id => !printed.has(id)).map(id => ({ id }));
            if (sql.startsWith('SELECT "batchId" FROM label_code')) return values[0].filter(batch => !printed.has(batch)).map(batchId => ({ batchId }));
            if (sql.includes('SET "printedAt" = now() WHERE id')) { for (const id of values[0]) printed.add(id); return []; }
            if (sql.includes('SET "printedAt" = now() WHERE "batchId"')) { for (const batch of values[0]) printed.add(batch); return []; }
            throw new Error(`SQL inesperado: ${sql}`);
        },
        insert: async print => { records.push([print.batchId, print.labels]); },
    };
    const service = new LabelCodeService({ getRepository: () => repo });
    return { service, printed, records };
}

test('ECOMM-223: descargar o imprimir anota las etiquetas una sola vez y registra cada ingreso', async () => {
    const { service, printed, records } = memoryCodes();
    const ctx = { channelId: 7, activeUserId: 3 };
    const plan = { codes: [1, 2, 3], batches: [], prints: [[BATCH, 3]], reprint: false };
    await service.confirmPrint(ctx, plan);
    assert.deepEqual([[...printed], records], [[1, 2, 3], [[BATCH, 3]]]);
    await assert.rejects(service.confirmPrint(ctx, plan), error => error.message === ALREADY_PRINTED);
    assert.equal(records.length, 1, 'el segundo intento no deja registro');
    await service.confirmPrint(ctx, { ...plan, reprint: true });
    assert.deepEqual(records, [[BATCH, 3], [BATCH, 3]], 'la reimpresión del administrador sí se registra');
});

test('ECOMM-223: si otra persona imprimió una parte, no se anota nada', async () => {
    const { service, printed, records } = memoryCodes(new Set([2]));
    await assert.rejects(service.confirmPrint({ channelId: 7, activeUserId: 3 }, { codes: [1, 2], batches: [], prints: [[BATCH, 2]], reprint: false }), /ya se imprimieron/);
    assert.deepEqual([[...printed], records], [[2], []]);
    const sql = read('labeling/services/label-code.service.ts');
    assert.match(sql, /"printedAt" IS NULL FOR UPDATE`, \[plan\.codes, channelId\]/, 'quien llega segundo espera al primero');
});

test('ECOMM-223: el mismo PDF se confirma una vez, y los códigos no salen al navegador', async () => {
    const job = { name: 'labels', data: { userId: '3', channelId: '7' }, returnvalue: { name: 'etiquetas-1.pdf', labels: 3, pages: 1, print: { codes: [1], batches: [], prints: [], reprint: false } }, getState: async () => 'completed', updateData: async data => { job.data = data; } };
    const confirmed = [], locks = [];
    const service = new MarketplaceFileService({}, {}, {}, { apiOrigin: 'http://x' }, { lockPrintJob: async (_ctx, id) => { locks.push(id); }, confirmPrint: async (_ctx, plan) => { confirmed.push(plan); } });
    service.queue = { getJob: async () => job };
    const ctx = { activeUserId: 3, channelId: 7, userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    assert.equal((await service.status(ctx, '9')).result.print, undefined);
    assert.deepEqual(await service.confirmLabels(ctx, '9'), { labels: 3, reprint: false });
    await assert.rejects(service.confirmLabels(ctx, '9'), /ya se descargó o se imprimió/);
    assert.deepEqual([confirmed.length, locks], [1, ['9', '9']]);
    job.data.confirmed = false;
    job.returnvalue.print.reprint = true;
    const clerk = { ...ctx, userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') && !permissions.includes('UpdateSeller') };
    await assert.rejects(service.confirmLabels(clerk, '9'), /permission|autoriz|Forbidden/i);
});

test('ECOMM-223: los enlaces de Bodega llevan lo que falta y la reimpresión se pide aparte', () => {
    assert.deepEqual(receiptReprintSearch([{ batch: BATCH, variantId: '5', pairs: 2 }], true, true), { lote: BATCH, variante: '5', pares: '2', solo: 'recepcion', reimprimir: '1' });
    assert.equal(readReprintMode('?reimprimir=1'), true);
    assert.equal(readReprintMode('?reimprimir=0'), false);
    const product = { productId: '1', productName: 'Botín' };
    assert.deepEqual(labelSheets([{ labelBatchId: BATCH, variantId: '5', pairs: 0, product, sku: 'B-1' }]), [], 'sin cajas por imprimir no hay enlace');
    const panel = read('warehouse/dashboard/pending-reception-panel.tsx');
    assert.doesNotMatch(panel, /Reimprimir/);
    assert.match(panel, /pairs: row\.receipt\.unprinted/);
    const ops = read('warehouse/dashboard/pair-operations.tsx');
    assert.match(ops, /admin \? <ReprintLink receipt=\{\{ \.\.\.batch, pairs: live \}\} reprint>Reimprimir<\/ReprintLink> : <span className="text-muted-foreground">Impresas<\/span>/);
});

test('ECOMM-223: Etiquetas confirma antes de entregar el PDF y vuelve a empezar', () => {
    const page = read('labeling/dashboard/labeling-page.tsx');
    const finish = page.slice(page.indexOf('async function finishPdf'), page.indexOf('function startOver'));
    assert.ok(finish.indexOf("window.open('about:blank'") < finish.indexOf('confirmLabelsMutation'), 'la ventana se abre en el clic');
    assert.ok(finish.indexOf('confirmLabelsMutation') < finish.indexOf('URL.createObjectURL'), 'primero se registra');
    assert.match(finish, /catch \(error\) \{\n\s+tab\?\.close\(\);/);
    const start = page.slice(page.indexOf('function startOver'), page.indexOf('function startOver') + 600);
    for (const step of ['setPreviewRequest(null)', 'setReprints([])', 'setQuantities({})', 'resetTemplate()', "navigate({ to: '/etiquetas', search: {} as never, replace: true })"]) assert.ok(start.includes(step), step);
    assert.match(page, /src=\{`\$\{pdfPreview\.url\}#toolbar=0&navpanes=0`\}/);
    assert.doesNotMatch(page, /Cada vista previa queda registrada/);
    assert.match(read('labeling/dashboard/components/label-batch-generator.tsx'), /\{admin && <Button variant="outline" render=\{<Link to="\/warehouse\/receipts" search=\{\{ pestana: 'ingresos' \} as never\} \/>\}>Reimprimir etiquetas<\/Button>\}/);
});
