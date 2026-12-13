const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const sharp = require('sharp');
const { MarketplaceFileService } = require('../src/plugins/marketplace/marketplace-file.service');
const { LabelPdfService } = require('../src/plugins/labeling/services/label-pdf.service');
const { renderLabelBase } = require('../src/plugins/labeling/shared/label-renderer');

const ctx = { activeUserId: 1, channelId: 2, userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
const data = { userId: '1', channelId: '2' };

/** Cola donde el trabajo termina justo después de la primera lectura, como pasaba en la vista previa. */
function racingQueue(finished) {
    let reads = 0;
    return { getJob: async () => (++reads === 1
        ? { name: 'labels', data, progress: 95, returnvalue: null, failedReason: undefined, getState: async () => finished.state }
        : { name: 'labels', data, progress: 100, ...finished }) };
}

test('un PDF que termina mientras se consulta responde con su resultado, nunca «completado» con null', async () => {
    const service = new MarketplaceFileService({}, {}, {}, { apiOrigin: 'http://x' });
    service.queue = racingQueue({ state: 'completed', returnvalue: { name: 'etiquetas-1.pdf', pages: 4 } });
    const status = await service.status(ctx, '7');
    assert.equal(status.state, 'completed');
    assert.deepEqual(status.result, { name: 'etiquetas-1.pdf', pages: 4 });
    assert.equal(status.progress, 100);
});

test('un PDF que falla mientras se consulta responde con el motivo', async () => {
    const service = new MarketplaceFileService({}, {}, {}, { apiOrigin: 'http://x' });
    service.queue = racingQueue({ state: 'failed', returnvalue: null, failedReason: 'Sin foto' });
    assert.equal((await service.status(ctx, '7')).message, 'Sin foto');
});

test('el dashboard espera el resultado del archivo y envía solo las variantes con etiquetas', () => {
    const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
    assert.match(read('shared/dashboard/file-jobs.ts'), /job\.state === 'completed' && job\.downloadUrl && job\.result\b/);
    assert.match(read('labeling/dashboard/labeling-page.tsx'), /previewRequest\.items\.filter\(item => item\.quantity > 0\)\.map/);
});

test('el servidor solo consulta las variantes que llevan etiquetas, y sigue rechazando las ajenas', async () => {
    const asked = [];
    const variants = { findOne: async (_ctx, id) => { asked.push(id); return id === 'ajena' ? undefined : { id }; } };
    const service = new LabelPdfService({}, variants, { pairCount: async () => 5 }, {}, {});
    const input = items => ({ items, pairPrint: { onlyUnprinted: false }, layout: { paper: 'a4', columns: 1, rows: 1, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 },
        draft: { name: 'x', widthMm: 70, heightMm: 40, design: JSON.stringify({ objects: [{ type: 'group', data: { field: 'qr' } }, { type: 'group', data: { field: 'barcode' } }] }) } });
    await service.validate(ctx, input([{ variantId: '1', quantity: 0 }, { variantId: '2', quantity: 3 }, { variantId: '3', quantity: 0 }]));
    assert.deepEqual(asked, ['2']);
    await assert.rejects(service.validate(ctx, input([{ variantId: 'ajena', quantity: 1 }])));
});

test('la imagen incrustada de la plantilla se dibuja en la etiqueta del Worker', async () => {
    const red = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#ff0000' } }).png().toBuffer();
    const design = JSON.stringify({ objects: [{ type: 'group', left: 0, top: 0, width: 80, height: 80, objects: [], data: { kind: 'image', image: `data:image/png;base64,${red.toString('base64')}` } }] });
    const variant = { id: '1', name: 'x', sku: 'X-1', priceWithTax: 100, currencyCode: 'USD', stockLevels: [], options: [], product: { name: 'x' } };
    const label = await renderLabelBase({ name: 'x', widthMm: 20, heightMm: 20, design }, variant, { barcode: '' });
    const { data: pixels, info } = await sharp(Buffer.from(label.image.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true });
    const center = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * info.channels;
    assert.deepEqual([...pixels.subarray(center, center + 3)], [255, 0, 0]);
});
