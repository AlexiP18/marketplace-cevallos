const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const bwipjs = require('bwip-js');
const sharp = require('sharp');
const { fabric } = require('fabric');
const { Channel, CurrencyCode, LanguageCode, RequestContext } = require('@vendure/core');
const { BOX_BARCODE_PREVIEW, boxBarcodeFrom, isBoxScan, parseShortBarcode, shelfBarcode } = require('../src/plugins/shared/box-barcode');
const box = number => boxBarcodeFrom(String(number).padStart(11, '0'));
const { code128Options } = require('../src/plugins/labeling/shared/label-symbols');
const { renderLabelBase } = require('../src/plugins/labeling/shared/label-renderer');
const { LabelCodeService } = require('../src/plugins/labeling/services/label-code.service');
const { LabelPdfService } = require('../src/plugins/labeling/services/label-pdf.service');
const { parseShelfScan } = require('../src/plugins/warehouse/pair-states');
const { createLuminanceDecoder } = require('../src/plugins/shared/dashboard/code-scan');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const pngSize = buffer => [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
const variant = {
    id: '9', name: 'Samba 38', sku: 'CO-05-BLANCONEGRO-SINTETICO-CAUCHO-28', priceWithTax: 4500, currencyCode: 'USD', customFields: { codigoBarras: '7861234567890' }, featuredAsset: null, stockLevels: [],
    product: { name: 'Samba', customFields: { codigo: 'SAM' }, featuredAsset: null },
    options: [{ name: '38', group: { code: 'calzado-talla' }, translations: [] }],
    businessLogo: { status: 'MISSING', logo: null, candidates: [], business: null },
};
const design = objects => JSON.stringify({ version: fabric.version, gridDensity: 1, objects, background: '#ffffff' });
const area = (field, grid, extra = {}) => new fabric.Group([new fabric.Rect({ width: 40, height: 40, fill: 'transparent', strokeWidth: 0 })], { left: 0, top: 0, data: { field, grid, paddingMm: 0, marginMm: 0, contentScale: 100, ...extra } }).toObject(['data']);

test('ECOMM-207: código corto de caja y de percha, con dígito de control y solo letras y cifras', () => {
    assert.equal(box(1234), 'SBC000000012344');
    assert.equal(shelfBarcode(15), 'SBP0000000158');
    assert.equal(BOX_BARCODE_PREVIEW, 'SBC000000000000', 'el ejemplo del lienzo; el servidor nunca lo emite');
    for (const number of [1, 57, 99999999999]) {
        assert.match(box(number), /^SBC\d{12}$/, 'sin signos: un lector en inglés lo escribe igual con el teclado latinoamericano');
        assert.deepEqual(parseShortBarcode(` ${box(number).toLowerCase()} `), { kind: 'box', code: box(number) });
    }
    for (const id of [1, 999999999]) assert.deepEqual(parseShortBarcode(shelfBarcode(id).toLowerCase()), { kind: 'shelf', id });
    assert.deepEqual(parseShortBarcode('SBC000000012340'), { kind: 'damaged' }, 'un dígito cambiado no apunta a otra caja');
    assert.deepEqual(parseShortBarcode('SBC000000021344'), { kind: 'damaged' }, 'dos cifras invertidas tampoco');
    assert.deepEqual(parseShortBarcode('SBP0000000150'), { kind: 'damaged' });
    assert.equal(parseShortBarcode('CO-05-BLANCONEGRO-LONA-TR-27'), null);
    assert.throws(() => boxBarcodeFrom('123'), /11 cifras/);
    assert.throws(() => shelfBarcode(1e9), /no cabe/);
    assert.ok(isBoxScan(' sbc000000012344 ') && isBoxScan('SBX1:abc') && !isBoxScan('SBP0000000158') && !isBoxScan('CO-05-X'));
    const service = read('src/plugins/labeling/services/label-code.service.ts');
    assert.match(service, /const code = boxBarcodeFrom\(String\(randomInt\(0, 100_000_000_000\)\)\.padStart\(11, '0'\)\);\n    return code === BOX_BARCODE_PREVIEW \? newBarcode\(\) : code;/, 'al azar, como el QR (RNF-06): no sale de una clave interna');
    const files = fs.readdirSync(path.join(__dirname, '../src/migrations')).filter(name => name.endsWith('.ts')).sort();
    // Después van la de `printedAt` (ECOMM-208) y la de ingresos unidos (ECOMM-212) y las que agregan y quitan la percha de destino (ECOMM-214 y ECOMM-216) , la de combinaciones elegidas (ECOMM-220), la de órdenes de ingreso (ECOMM-221), la de la foto del cliente (ECOMM-228) la de campañas de temporada (ECOMM-235) y la de precios manuales por serie (ECOMM-239).
    assert.deepEqual(files.slice(-10), ['1791781000000-label-code-barcode.ts', '1791781100000-label-code-printed-at.ts', '1791781200000-warehouse-receipt-group.ts', '1791781300000-warehouse-receipt-destination.ts', '1791781400000-drop-warehouse-receipt-destination.ts', '1791781500000-add-footwear-combination-choice.ts', '1791781600000-group-warehouse-receipts-by-order.ts', '1791781700000-add-customer-avatar.ts', '1791781800000-add-season-campaigns.ts', '1791781900000-add-product-manual-prices.ts'], 'va después de la de ECOMM-205');
    const migration = read('src/migrations/1791781000000-label-code-barcode.ts');
    assert.match(migration, /CHECK \("barcode" IS NULL OR "barcode" ~ '\^SBC\[0-9\]\{12\}\$'\)/);
    assert.match(migration, /CREATE UNIQUE INDEX "label_code_barcode_unique" ON "label_code" \("barcode"\) WHERE "barcode" IS NOT NULL/);
});

test('ECOMM-207: el código de la caja mide lo mismo para todo par y es más corto que uno con el SKU', async () => {
    const [plain, sku] = await Promise.all([bwipjs.toBuffer(code128Options(BOX_BARCODE_PREVIEW)), bwipjs.toBuffer(code128Options(variant.sku))]);
    assert.ok(pngSize(plain)[0] * 2.4 < pngSize(sku)[0], `${pngSize(plain)[0]} px frente a ${pngSize(sku)[0]} px con el SKU`);
    for (const caption of ['PV-1', variant.sku, 'X'.repeat(60)]) {
        const sizes = await Promise.all([BOX_BARCODE_PREVIEW, box(1), box(98765432109)].map(async value => pngSize(await bwipjs.toBuffer(code128Options(value, caption)))));
        assert.ok(sizes.every(size => size[0] === sizes[0][0] && size[1] === sizes[0][1]), `mismo tamaño para cada par con «${caption}»`);
        assert.equal(sizes[0][0], pngSize(plain)[0], 'el SKU debajo no ensancha las barras');
    }
    assert.equal(code128Options(box(1234), variant.sku).alttext, variant.sku);
    assert.equal(code128Options(box(1234)).includetext, false);
});

test('ECOMM-207: la caja se busca por su QR o por su código de barras; los errores dicen qué leer', async () => {
    const wheres = [];
    const repo = { findOne: async options => { wheres.push(options.where); return { id: 12, code: 'SBX1:x', voidedAt: null }; } };
    const service = new LabelCodeService({ getRepository: () => repo });
    const ctx = { channelId: 4 };
    await service.find(ctx, ` ${box(12).toLowerCase()} `);
    await service.resolve(ctx, box(12));
    await service.resolveAny(ctx, 'SBX1:12345678-1234-4123-8123-123456789abc');
    assert.deepEqual(wheres, [{ barcode: box(12), channelId: 4, ready: true }, { barcode: box(12), channelId: 4, ready: true }, { code: 'SBX1:12345678-1234-4123-8123-123456789abc', channelId: 4, ready: true }]);
    await assert.rejects(service.find(ctx, 'SBC000000000126'), /no se leyó completo/);
    await assert.rejects(service.resolve(ctx, shelfBarcode(3)), /es de una percha, no de una caja/);
    await assert.rejects(service.resolve(ctx, variant.sku), /En las etiquetas anteriores, el código de barras lleva el SKU y solo dice la variante: lee el QR de esa etiqueta\./);
    assert.equal(wheres.length, 3, 'un código dañado o de otro tipo no consulta la base');
});

test('ECOMM-207: cada caja recibe su código de barras al emitirse; las anteriores, al reimprimirse', async () => {
    const rows = [];
    let next = 40;
    const repo = {
        createQueryBuilder: alias => {
            if (!alias) return { insert: () => ({ values: values => ({ onConflict: statement => ({ execute: async () => {
                assert.equal(statement, 'DO NOTHING', 'un código repetido no aborta la transacción');
                for (const value of [].concat(values)) if (!rows.some(row => (row.batchId === value.batchId && row.pairIndex === value.pairIndex) || row.barcode === value.barcode)) rows.push({ ...value, id: next++, voidedAt: null });
            } }) }) }) };
            let params;
            const query = { where: (_sql, values) => { params = values; return query; }, orderBy: () => query, getMany: async () => rows.filter(row => row.batchId === params.batchId && row.pairIndex >= params.from && row.pairIndex <= params.to).sort((a, b) => a.pairIndex - b.pairIndex) };
            return query;
        },
        query: async (sql, [barcode, id]) => { assert.match(sql, /WHERE id = \$2 AND "barcode" IS NULL AND NOT EXISTS/); const row = rows.find(item => item.id === id); if (row && !row.barcode && !rows.some(item => item.barcode === barcode)) row.barcode = barcode; return []; },
        findOneByOrFail: async ({ id }) => rows.find(row => row.id === id),
    };
    const service = new LabelCodeService({ getRepository: () => repo });
    const ctx = { channelId: 2 };
    const labels = await service.issueLabels(ctx, 9, 'lote', 0, 3);
    assert.equal(new Set(labels.map(label => label.barcode)).size, 3, 'un código distinto por caja');
    assert.ok(labels.every(label => parseShortBarcode(label.barcode)?.kind === 'box'));
    assert.deepEqual(labels.map(label => label.barcode), rows.map(row => row.barcode), 'se guarda con la caja');
    assert.deepEqual(await service.issueLabels(ctx, 9, 'lote', 0, 3), labels, 'una reimpresión conserva los mismos códigos');
    assert.deepEqual(await service.issueMany(ctx, 9, 'lote', 0, 3), labels.map(label => label.code), 'issueMany sigue devolviendo solo los QR');
    rows.push({ code: 'SBX1:anterior', barcode: null, batchId: 'viejo', pairIndex: 0, productVariantId: 9, channelId: 2, id: 90, voidedAt: null });
    const [old] = await service.issueLabels(ctx, 9, 'viejo', 0, 1);
    assert.ok(old.barcode && rows.find(row => row.id === 90).barcode === old.barcode, 'una caja anterior a ECOMM-207 recibe su código al reimprimirse');
    rows.push({ code: 'SBX1:nuevo', barcode: box(777), batchId: 'otro', pairIndex: 0, productVariantId: 9, channelId: 2, id: 77, voidedAt: null });
    Object.assign(rows[0], { voidedAt: new Date(), replacedById: 77 });
    assert.deepEqual((await service.issueLabels(ctx, 9, 'lote', 0, 1))[0], { code: 'SBX1:nuevo', barcode: box(777) }, 'un QR reemplazado imprime el código de barras del reemplazo');
});

test('ECOMM-207: la percha se busca también por su código de barras', () => {
    assert.deepEqual(parseShelfScan(shelfBarcode(15)), { id: 15 });
    assert.deepEqual(parseShelfScan('p-a01'), { code: 'P-A01' });
    assert.deepEqual(parseShelfScan('SBP0000000150'), { code: 'SBP0000000150' }, 'dañado: no coincide con ninguna percha');
});

test('ECOMM-207: la etiqueta base deja fuera el código de barras y dice dónde va, también girado', async () => {
    const wide = await renderLabelBase({ name: 'x', widthMm: 60, heightMm: 40, design: design([area('barcode', { fromColumn: 0, toColumn: 11, fromRow: 5, toRow: 7 })]) }, variant);
    assert.equal(wide.barcode.length, 1);
    const [place] = wide.barcode;
    assert.equal(place.angle, 0);
    assert.ok(place.width <= 240 + 0.01 && place.height <= 3 * 160 / 8 + 0.01, JSON.stringify(place));
    // ECOMM-217: la proporción se conserva en los milímetros impresos, no en las unidades de la plantilla.
    const [sampleWidth, sampleHeight] = pngSize(await bwipjs.toBuffer(code128Options(BOX_BARCODE_PREVIEW, 'X', place.aspect)));
    assert.ok(Math.abs(place.widthMm / place.heightMm - sampleWidth / sampleHeight) < 0.05, 'conserva la proporción del código');
    const tall = await renderLabelBase({ name: 'x', widthMm: 60, heightMm: 40, design: design([area('barcode', { fromColumn: 0, toColumn: 1, fromRow: 0, toRow: 7 }, { rotation: 90 })]) }, variant);
    assert.equal(tall.barcode[0].angle, 90);
    assert.ok(tall.barcode[0].height <= 2 * 240 / 12 + 0.01, 'girado, su alto cabe en el ancho del área');
});

function requestContext() {
    const channel = new Channel({ id: 7, code: 'taller', token: 'taller', defaultLanguageCode: LanguageCode.es, defaultCurrencyCode: CurrencyCode.USD, pricesIncludeTax: true });
    return new RequestContext({ apiType: 'admin', isAuthorized: true, authorizedAsOwnerOnly: false, channel, languageCode: LanguageCode.es });
}

let hasPdftoppm = true;
try { execFileSync('pdftoppm', ['-v'], { stdio: 'ignore' }); } catch { hasPdftoppm = false; }

test('ECOMM-207: en el PDF, cada etiqueta lleva el código de barras de su caja y una pistola lo lee, también girado', { skip: !hasPdftoppm && 'pdftoppm no está instalado' }, async () => {
    const service = new LabelPdfService(
        { getRepository: () => ({ findOne: async () => null }) },
        { findOne: async (_ctx, id) => ({ ...variant, id }) },
        { issueLabels: async (_ctx, _variantId, _batch, from, count) => Array.from({ length: count }, (_, index) => ({ code: `SBX1:${from + index}`, barcode: box(500 + from + index) })), complete: async () => {}, markPrinted: async () => {}, markBatchesPrinted: async () => {} },
        { assetOptions: { assetStorageStrategy: { readFileToBuffer: async () => { throw new Error('sin imágenes'); } } } },
        { privateFiles: os.tmpdir(), storefrontUrl: 'https://tienda.ec' },
    );
    const decode = await createLuminanceDecoder(['barcode']);
    const layout = { paper: 'a4', columns: 1, rows: 1, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 };
    for (const [rotation, grid] of [[0, { fromColumn: 0, toColumn: 11, fromRow: 2, toRow: 5 }], [90, { fromColumn: 3, toColumn: 8, fromRow: 0, toRow: 7 }]]) {
        const draft = { name: 'x', widthMm: 100, heightMm: 60, design: design([area('barcode', grid, { rotation })]) };
        const result = await service.build(requestContext(), { draft, layout, items: [{ variantId: '1', quantity: 2, copiesPerPair: 1 }], batchCode: 'lote' });
        const pdf = path.join(os.tmpdir(), result.name);
        const prefix = path.join(os.tmpdir(), `ecomm207-${process.pid}-${rotation}`);
        try {
            execFileSync('pdftoppm', ['-r', '200', '-png', pdf, prefix]);
            const pages = fs.readdirSync(os.tmpdir()).filter(name => name.startsWith(path.basename(prefix)) && name.endsWith('.png')).sort();
            assert.equal(pages.length, 2, 'una etiqueta por página');
            const read = [];
            for (const page of pages) {
                const { data, info } = await sharp(path.join(os.tmpdir(), page)).rotate(rotation ? -rotation : 0).greyscale().raw().toBuffer({ resolveWithObject: true });
                read.push(decode(new Uint8ClampedArray(data), info.width, info.height));
                fs.rmSync(path.join(os.tmpdir(), page), { force: true });
            }
            assert.deepEqual(read, [box(500), box(501)], `cada página lleva el código de su caja (giro ${rotation}°)`);
        } finally { fs.rmSync(pdf, { force: true }); }
    }
});

test('ECOMM-207: Bodega acepta el código de barras donde se lee una caja o una percha', () => {
    const placement = read('src/plugins/warehouse/dashboard/pair-operations.tsx');
    assert.match(placement, /Lee el QR o el código de barras de la etiqueta de la caja, con cámara, pistola o teclado\./);
    assert.doesNotMatch(placement, /kinds=\{\['qr'\]\}/, 'la cámara lee también códigos de barras');
    for (const file of ['pair-operations', 'cycle-count-card', 'control-page', 'relabel-card', 'picking-view']) {
        const source = read(`src/plugins/warehouse/dashboard/${file}.tsx`);
        assert.doesNotMatch(source, /placeholder="SBX1:…"|placeholder="SBS1:… o P-A01"|kinds=\{\['qr'\]\}/, file);
    }
    assert.match(read('src/plugins/warehouse/dashboard/warehouse-queries.ts'), /if \(short\?\.kind === 'shelf'\) return shelves\.find\(shelf => String\(shelf\.id\) === String\(short\.id\)\);/);
    assert.match(read('src/plugins/warehouse/dashboard/relabel-card.tsx'), /const code = found\.pairCode \?\? trimmed;/);
    assert.match(read('src/plugins/warehouse/services/warehouse.service.ts'), /const isLabel = isBoxScan\(raw\);[\s\S]*pairCode: label\?\.code \?\? null \};/);
    const shelfLabels = read('src/plugins/warehouse/dashboard/shelf-labels.ts');
    assert.match(shelfLabels, /text: shelfBarcode\(id\)/);
    assert.match(shelfLabels, /<img class="barcode" src="\$\{label\.barcode\}" alt="Código de barras de la percha/);
    assert.match(read('src/plugins/labeling/dashboard/labeling-page.tsx'), /area\.field === 'barcode' && exampleFields \? safeBoxBarcode\(exampleFields\.sku\)/);
});
