const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { fabric } = require('fabric');
const bwipjs = require('bwip-js');
const sharp = require('sharp');
const { Channel, CurrencyCode, LanguageCode, RequestContext } = require('@vendure/core');
const size = require('../src/plugins/labeling/shared/barcode-size');
const { INITIAL_SHEET_LAYOUT, labelSheetMetrics, recommendedSheetGrid, suggestedLabelSize } = require('../src/plugins/labeling/shared/sheet-layout');
const { readableBarcodeBounds, boundsOverlap } = require('../src/plugins/labeling/dashboard/area-layout');
const { LabelPdfService } = require('../src/plugins/labeling/services/label-pdf.service');
const { code128Options } = require('../src/plugins/labeling/shared/label-symbols');
const { createLuminanceDecoder } = require('../src/plugins/shared/dashboard/code-scan');
const { boxBarcodeFrom } = require('../src/plugins/shared/box-barcode');

const { boxOrigin, leavingProducts, pendingProducts, productKey, stageBox, withSavedProduct } = require('../src/plugins/warehouse/dashboard/placement-queue');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const box = index => boxBarcodeFrom(String(index).padStart(11, '0'));
const LABEL = { widthMm: 70, heightMm: 40 };
const sheet = extra => ({ ...INITIAL_SHEET_LAYOUT, ...extra });
const area = (field, grid, extra = {}) => new fabric.Group([new fabric.Rect({ width: 40, height: 40, fill: 'transparent', strokeWidth: 0 })], { left: 0, top: 0, data: { field, grid, paddingMm: 0.5, marginMm: 0, contentScale: 100, ...extra } }).toObject(['data']);
const design = (objects, extra = {}) => ({ version: fabric.version, gridDensity: 2, labelMargin: 0, objects, background: '#ffffff', ...extra });
// La franja angosta y girada que usan las plantillas del taller: 2 de 24 columnas y todo el alto.
const STRIP = { fromColumn: 21, toColumn: 22, fromRow: 0, toRow: 15 };
const strip = extra => area('barcode', STRIP, { rotation: 90, ...extra });

test('ECOMM-217: el código aprovecha el largo de un área angosta y nunca baja del mínimo legible', () => {
    // 58 × 7,2 mm: con la proporción fija anterior medía 29,9 mm de largo y no se leía.
    const narrow = size.barcodeFit(57.9, 7.25);
    assert.ok(narrow.readable && narrow.width > 40 && narrow.height <= 7.25, JSON.stringify(narrow));
    for (let along = 33; along <= 120; along += 0.5) for (let across = size.BARCODE_MIN_HEIGHT_MM; across <= 40; across += 0.25) for (const scale of [25, 60, 100]) {
        const fit = size.barcodeFit(along, across, scale);
        const bars = fit.height - fit.width * size.CAPTION_HEIGHT / 495;
        assert.ok(fit.readable && fit.moduleMm >= 0.2 - 1e-9, `${along} × ${across} al ${scale} %`);
        assert.ok(fit.width <= along + 1e-9 && fit.height <= across + 1e-9, 'cabe en su área');
        assert.ok(bars >= 5 - 0.01 && bars >= 0.15 * fit.width * 145 / 165 - 0.01, `barras de ${bars} mm en ${along} × ${across} al ${scale} %`);
    }
    assert.ok(!size.barcodeFit(32.9, 20).readable);
    assert.ok(!size.barcodeFit(60, 6.4).readable);
});

test('ECOMM-217: la imagen del código cabe en su lugar con cualquier SKU, sin achicar sus barras', async () => {
    for (const aspect of [size.BOX_BARCODE_ASPECT, 4.5, 5, size.BARCODE_MAX_ASPECT]) for (const sku of ['X', 'CO-05-NEGRO-28', 'MOD-001-NEGRO-CUERO-CAUCHO-38', 'A'.repeat(41), 'B'.repeat(80)]) {
        const image = await sharp(await bwipjs.toBuffer(code128Options(box(1), sku, aspect))).metadata();
        assert.equal(image.width, 495, `${sku.length} letras: el SKU no ensancha la imagen`);
        assert.ok(image.height <= 495 / aspect + 0.01, `${sku.length} letras a ${aspect.toFixed(2)}: ${image.height} px`);
    }
});

test('ECOMM-217: el mínimo del lienzo es una proporción de la etiqueta, no milímetros', () => {
    const own = design([strip()]);
    const double = { widthMm: 140, heightMm: 80 };
    assert.equal(size.barcodeSizeError(own, LABEL), null);
    // La misma plantilla en otras unidades (con su padding) da lo mismo.
    const scaled = design([strip({ paddingMm: 1 })]);
    assert.deepEqual(size.barcodeAreas(own, LABEL), size.barcodeAreas(scaled, double));
    assert.equal(size.barcodeSizeError(scaled, double), null);
    // 40 unidades de 200 pasaban por medir «40 mm», pero en una hoja A4 salen de unos 20 mm.
    const wide = { widthMm: 200, heightMm: 115 };
    const small = design([area('barcode', { fromColumn: 0, toColumn: 4, fromRow: 0, toRow: 7 })]);
    assert.match(size.barcodeSizeError(small, wide), /muy chico/);
});

test('ECOMM-217: un área chica crece lo justo hasta el mínimo, sin pisar otra ni salir del lienzo', () => {
    const start = { fromColumn: 10, toColumn: 11, fromRow: 6, toRow: 6, rotation: 0, marginMm: 0, paddingMm: 0.5 };
    const grown = readableBarcodeBounds(start, [], LABEL, 24, 16, 0);
    const grid = ({ fromColumn, toColumn, fromRow, toRow }) => ({ fromColumn, toColumn, fromRow, toRow });
    const ok = bounds => size.barcodeSizeError(design([area('barcode', grid(bounds))]), LABEL) === null;
    assert.ok(ok(grown), JSON.stringify(grown));
    assert.ok(!ok({ ...grown, toColumn: grown.toColumn - 1 }) && !ok({ ...grown, toRow: grown.toRow - 1 }), 'con una celda menos no alcanza');
    const right = { fromColumn: 13, toColumn: 23, fromRow: 0, toRow: 15 };
    const shifted = readableBarcodeBounds(start, [right], LABEL, 24, 16, 0);
    assert.ok(ok(shifted) && !boundsOverlap(shifted, right) && shifted.toColumn >= 11 && shifted.fromColumn <= 10, 'crece hacia el lado libre');
    assert.equal(readableBarcodeBounds(start, [right, { fromColumn: 0, toColumn: 8, fromRow: 0, toRow: 15 }], LABEL, 24, 16, 0), null, 'sin espacio libre');
    const whole = { fromColumn: 0, toColumn: 23, fromRow: 0, toRow: 15, rotation: 0, marginMm: 0, paddingMm: 0.5 };
    assert.deepEqual(readableBarcodeBounds(whole, [], LABEL, 24, 16, 0), grid(whole), 'un área que alcanza no cambia');
});

test('ECOMM-217: la hoja limita columnas, filas y márgenes a lo que deja legible el código', () => {
    const own = design([strip()]);
    const minimum = size.minimumLabelSize(own, LABEL);
    for (const layout of [sheet({}), sheet({ paper: 'letter', marginTopMm: 20, marginLeftMm: 15 }), sheet({ paper: 'a3', marginRightMm: 40 })]) {
        const { maxColumns, maxRows } = size.barcodeSheetLimits(minimum, layout);
        for (let columns = 1; columns <= 20; columns++) for (let rows = 1; rows <= 20; rows++) {
            const at = { ...layout, columns, rows };
            const metrics = labelSheetMetrics(LABEL, at);
            const readable = size.barcodeSizes(own, LABEL, { widthMm: metrics.labelWidthMm, heightMm: metrics.labelHeightMm }).every(entry => entry.readable);
            assert.equal(size.barcodeSheetError(own, LABEL, at) === null, readable, `${columns} × ${rows}`);
            assert.equal(columns <= maxColumns && rows <= maxRows, readable, `${columns} × ${rows}`);
        }
    }
    const manual = size.fitSheet(LABEL, minimum, sheet({ columns: 6, rows: 12 }), { columns: false, rows: false });
    const top = size.barcodeSheetLimits(minimum, sheet({}));
    assert.deepEqual([manual.layout.columns, manual.layout.rows], [top.maxColumns, top.maxRows]);
    assert.match(manual.notice, /Se ajustó a \d columnas? y \d filas?/);
    // Al subir un margen, las columnas y las filas bajan solas.
    const margins = size.fitSheet(LABEL, minimum, sheet({ columns: top.maxColumns, rows: top.maxRows, marginTopMm: 60, marginLeftMm: 60 }), { columns: false, rows: false });
    assert.ok(margins.layout.rows < top.maxRows && margins.notice);
    assert.equal(size.barcodeSheetError(own, LABEL, margins.layout), null);
    const automatic = size.fitSheet(LABEL, minimum, sheet({ marginTopMm: 100, marginBottomMm: 100 }), { columns: true, rows: true });
    assert.equal(size.barcodeSheetError(own, LABEL, automatic.layout), null);
    assert.equal(automatic.notice, '');
    assert.match(size.barcodeSheetError(own, LABEL, sheet({ marginTopMm: 100, marginBottomMm: 100, marginLeftMm: 100, marginRightMm: 100, rows: 1, columns: 1 })), /no se puede leer en esta hoja/);
    assert.deepEqual(size.fitSheet(LABEL, minimum, sheet({ columns: 0 }), { columns: false, rows: true }).layout, sheet({ columns: 0 }), 'un valor a medio escribir no se toca');
    // Sin código de barras, la distribución es la de siempre.
    assert.deepEqual(recommendedSheetGrid(LABEL, sheet({})), { columns: 2, rows: 5 });
    assert.equal(suggestedLabelSize(LABEL).widthMm, 105);
});

const variant = { id: '1', name: 'Botín', sku: 'MOD-001-NEGRO-CUERO-CAUCHO-38', priceWithTax: 4500, currencyCode: 'USD', stockLevels: [], options: [], product: { name: 'Botín' } };
function pdfService() {
    return new LabelPdfService(
        { getRepository: () => ({ findOne: async () => null }) },
        { findOne: async (_ctx, id) => ({ ...variant, id }) },
        { pairCount: async () => 1000, issueLabels: async (_ctx, _variantId, _batch, from, count) => Array.from({ length: count }, (_, index) => ({ code: `SBX1:${from + index}`, barcode: box(700 + from + index) })), complete: async () => {}, markPrinted: async () => {}, markBatchesPrinted: async () => {} },
        { assetOptions: { assetStorageStrategy: { readFileToBuffer: async () => { throw new Error('sin imágenes'); } } } },
        { privateFiles: os.tmpdir(), storefrontUrl: 'https://tienda.ec' },
    );
}

test('ECOMM-217: el servidor rechaza una hoja que deja ilegible el código', async () => {
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const draft = { name: 'x', ...LABEL, design: JSON.stringify(design([area('qr', { fromColumn: 0, toColumn: 7, fromRow: 0, toRow: 7 }), strip()])) };
    const input = layout => ({ draft, layout: sheet(layout), items: [{ variantId: '1', quantity: 1 }], pairPrint: { onlyUnprinted: true } });
    await pdfService().validate(ctx, input({ columns: 2, rows: 5 }));
    await assert.rejects(pdfService().validate(ctx, input({ columns: 4, rows: 5 })), /4 × 5 etiquetas por hoja, una pistola 1D no lee el código de barras\. Esta hoja admite hasta 2 columnas/);
    await assert.rejects(pdfService().validate(ctx, input({ columns: 2, rows: 12 })), /no lee el código de barras/);
});

let hasPdftoppm = true;
try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); } catch { hasPdftoppm = false; }

test('ECOMM-217: en el tope de columnas y filas, el código impreso se lee y no se deforma', { skip: !hasPdftoppm && 'pdftoppm no está instalado' }, async () => {
    const decode = await createLuminanceDecoder(['barcode']);
    const channel = new Channel({ id: 7, code: 'taller', token: 'taller', defaultLanguageCode: LanguageCode.es, defaultCurrencyCode: CurrencyCode.USD, pricesIncludeTax: true });
    const ctx = new RequestContext({ apiType: 'admin', isAuthorized: true, authorizedAsOwnerOnly: false, channel, languageCode: LanguageCode.es });
    const flat = area('barcode', { fromColumn: 2, toColumn: 21, fromRow: 10, toRow: 12 });
    for (const [name, object, rotation] of [['girado', strip(), 90], ['acostado', flat, 0]]) {
        const own = design([object]);
        const { maxColumns: columns, maxRows: rows } = size.barcodeSheetLimits(size.minimumLabelSize(own, LABEL), sheet({}));
        const layout = sheet({ columns, rows });
        const metrics = labelSheetMetrics(LABEL, layout);
        const result = await pdfService().build(ctx, { draft: { name: 'x', ...LABEL, design: JSON.stringify(own) }, layout, items: [{ variantId: '1', quantity: 1, copiesPerPair: 1 }], batchCode: 'lote' });
        const pdf = path.join(os.tmpdir(), result.name);
        const prefix = path.join(os.tmpdir(), `ecomm217-${process.pid}-${rotation}`);
        try {
            // 600 ppp, la resolución habitual de una impresora láser.
            execFileSync('pdftoppm', ['-r', '600', '-singlefile', '-png', pdf, prefix]);
            const px = value => Math.round(value / 25.4 * 600);
            const cell = await sharp(`${prefix}.png`).extract({ left: 0, top: 0, width: px(metrics.labelWidthMm), height: px(metrics.labelHeightMm) }).png().toBuffer();
            const { data, info } = await sharp(cell).rotate(rotation ? -rotation : 0).greyscale().raw().toBuffer({ resolveWithObject: true });
            assert.equal(decode(new Uint8ClampedArray(data), info.width, info.height), box(700), `${name}, ${columns} × ${rows}`);
        } finally { fs.rmSync(pdf, { force: true }); fs.rmSync(`${prefix}.png`, { force: true }); }
    }
});

test('ECOMM-217: la página ofrece agrandar el código y muestra el tope de la hoja', () => {
    const page = read('labeling/dashboard/labeling-page.tsx');
    assert.match(page, /field === BARCODE_FIELD \? readableBounds\(placed\) : null/);
    assert.match(page, /data-sheet-barcode/);
    assert.match(page, /data-sheet-notice/);
    assert.match(page, /draft: draft\(true\)/, 'al imprimir decide la hoja');
    assert.match(read('labeling/dashboard/components/area-inspector.tsx'), /Agrandar al mínimo/);
});

const target = (level, column, shelfCode = 'P-A01') => ({ shelf: `SBS1:${shelfCode}`, shelfCode, level, column });
const place = (shelfCode, position, relocationPending = false) => ({ state: shelfCode ? 'EN_PERCHA' : 'EN_RECEPCION', shelfCode, position, relocationPending });
const scan = (queue, code, sku, to, from) => stageBox(queue, { code, sku, product: null, target: to, from: boxOrigin(from) }, from).queue;
const saved = (sku, level, column, pairs) => ({ variantId: '1', sku, variantName: sku, level, column, pairs, picked: 0, relocation: 0, product: null });

test('ECOMM-217: las cajas leídas se agrupan por producto y lugar, aparte de las guardadas', () => {
    let queue = [];
    queue = scan(queue, 'a', 'SKU-1', target(2, 1), place(null, null));
    queue = scan(queue, 'b', 'SKU-1', target(2, 1), place('P-A01', 'N1-C1'));
    queue = scan(queue, 'c', 'SKU-1', target(2, 2), place(null, null));
    queue = scan(queue, 'd', 'SKU-2', target(2, 1), place('P-A01', 'N2-C1', true));
    queue = scan(queue, 'e', 'SKU-2', target(1, 1, 'P-B01'), place('P-A01', 'N1-C1'));
    const rows = pendingProducts(queue, 'P-A01');
    assert.deepEqual(rows.map(row => [productKey(row), row.pairs, row.moved, row.confirming]), [['SKU-2|N2-C1', 1, 0, 1], ['SKU-1|N2-C2', 1, 0, 0], ['SKU-1|N2-C1', 2, 1, 0]], 'la última lectura primero; la de otra percha no cuenta');
    assert.deepEqual([...leavingProducts(queue, 'P-A01')].sort(), [['SKU-1|N1-C1', 1], ['SKU-2|N1-C1', 1]], 'la que se confirma en su lugar no sale');
    const failed = queue.map(box => box.code === 'a' ? { ...box, error: 'ya no está' } : box);
    assert.equal(pendingProducts(failed, 'P-A01').find(row => row.sku === 'SKU-1' && row.column === 1).failed, 1);
});

test('ECOMM-217: al guardar, la caja pasa a las guardadas sin esperar al servidor', () => {
    const rows = [saved('SKU-1', 1, 1, 1), saved('SKU-1', 2, 1, 3)];
    const [move] = scan([], 'b', 'SKU-1', target(2, 1), place('P-A01', 'N1-C1'));
    assert.deepEqual(withSavedProduct(rows, 'P-A01', move).map(row => [productKey(row), row.pairs]), [['SKU-1|N2-C1', 4]]);
    const [fresh] = scan([], 'f', 'SKU-9', target(1, 2), place(null, null));
    assert.deepEqual(withSavedProduct(rows, 'P-A01', fresh).map(row => [productKey(row), row.pairs]), [['SKU-1|N1-C1', 1], ['SKU-1|N2-C1', 3], ['SKU-9|N1-C2', 1]]);
    assert.deepEqual(withSavedProduct(rows, 'P-C01', fresh).map(row => row.pairs), [1, 3], 'otra percha no cambia');
    assert.equal(rows[1].pairs, 3, 'no modifica lo que recibe');
});

test('ECOMM-217: el modal de la percha tiene encabezado y pie fijos, y pulsar el cuadro elegido no lo suelta', () => {
    const dialog = read('warehouse/dashboard/shelf-detail-dialog.tsx');
    assert.match(dialog, /DialogContent className="flex h-\[94vh\] flex-col gap-0 overflow-hidden p-0/);
    assert.match(dialog, /DialogHeader className="shrink-0 /);
    assert.match(dialog, /min-h-0 min-w-0 flex-1 overflow-y-auto [^"]*" data-shelf-detail-body/);
    assert.match(dialog, /<PlacementSaveBar queue=\{queue\} onClose=\{guard\.requestClose\} \/>/);
    // ECOMM-224: pulsar un cuadro sigue sin soltarlo; además vacía los filtros si es otro lugar.
    assert.match(dialog, /const pick = \(position: ShelfPosition\) => \{[^}]*\n\s*setPicked\(\{ \.\.\.position \}\);\n\s*\};/);
    // ECOMM-224: «Por guardar» y «Ya guardadas» son pestañas, en ese orden.
    assert.ok(dialog.indexOf('data-tab-pending') > 0 && dialog.indexOf('data-tab-pending') < dialog.indexOf('data-tab-saved'));
});
