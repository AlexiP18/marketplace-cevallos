const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM, barcodeSizeError, barcodeSizes } = require('../src/plugins/labeling/shared/barcode-size');
const { LabelPdfService, NEW_CODES_DISABLED } = require('../src/plugins/labeling/services/label-pdf.service');
const { PriceTaxService } = require('../src/plugins/footwear-catalog/services/price-tax.service');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { checkSizeBlocks, OTHER_SIZE_BLOCK, sizeBlockOf, sizeBlocksFrom } = require('../src/plugins/multivendor/size-chart');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const barcode = (grid, extra = {}) => ({ type: 'group', data: { field: 'barcode', grid, paddingMm: 0, marginMm: 0, contentScale: 100, ...extra } });
const design = objects => ({ objects });

// ECOMM-217: el mínimo se mide en la etiqueta impresa (las unidades de la plantilla son relativas) y el alto baja de 8 a 6,5 mm.
test('ECOMM-208: el código de barras de la caja necesita 33 × 6,5 mm y barras de 0,2 mm para una pistola 1D', () => {
    assert.deepEqual([BARCODE_MIN_WIDTH_MM, BARCODE_MIN_HEIGHT_MM], [33, 6.5], '165 módulos de 0,2 mm; barras de 5 mm y el SKU debajo');
    const label = { widthMm: 70, heightMm: 40 };
    const wide = barcodeSizes(design([barcode({ fromColumn: 0, toColumn: 11, fromRow: 4, toRow: 7 })]), label, label);
    assert.equal(wide.length, 1);
    assert.ok(wide[0].moduleMm > 0.4 && !wide[0].sideways);
    assert.equal(barcodeSizeError(design([barcode({ fromColumn: 0, toColumn: 11, fromRow: 4, toRow: 7 })]), label), null);
    // Impresa a 70 × 40 mm, 4 × 4 celdas dan 23,3 mm: barras de 0,14 mm.
    const [narrow] = barcodeSizes(design([barcode({ fromColumn: 0, toColumn: 3, fromRow: 0, toRow: 3 })]), label, label);
    assert.ok(!narrow.readable && Math.abs(narrow.width - 23.33) < 0.01 && Math.abs(narrow.moduleMm - 0.1414) < 0.001, JSON.stringify(narrow));
    assert.match(barcodeSizeError(design([barcode({ fromColumn: 0, toColumn: 2, fromRow: 0, toRow: 3 })]), label), /muy chico para una pistola 1D: su área ocupa el 25 % del ancho y el 50 % del alto.*al menos el 32 % del ancho y el 11 % del alto/);
    // Girado 90°, la medida a lo largo de las barras es el alto del área.
    const tall = barcodeSizes(design([barcode({ fromColumn: 4, toColumn: 7, fromRow: 0, toRow: 7 }, { rotation: 90 })]), { widthMm: 60, heightMm: 100 });
    assert.ok(tall[0].sideways && tall[0].along >= 33, JSON.stringify(tall[0]));
    assert.equal(barcodeSizeError(design([barcode({ fromColumn: 4, toColumn: 7, fromRow: 0, toRow: 7 }, { rotation: 90 })]), { widthMm: 60, heightMm: 100 }), null);
    // El padding se descuenta. La escala del contenido ya no deja ilegible un área que alcanza: se detiene en el mínimo.
    assert.match(barcodeSizeError(design([barcode({ fromColumn: 0, toColumn: 4, fromRow: 4, toRow: 7 }, { paddingMm: 4 })]), label), /muy chico/);
    const [halved] = barcodeSizes(design([barcode({ fromColumn: 0, toColumn: 6, fromRow: 4, toRow: 7 }, { contentScale: 50 })]), label, label);
    assert.equal(halved.width, 33);
    assert.ok(halved.readable);
    // El servidor lo revisa al guardar la plantilla y al generar el PDF; el editor no deja guardar.
    assert.match(read('src/plugins/labeling/services/label-template.service.ts'), /barcodeSizeError\(design, \{ widthMm: Number\(input\.widthMm\), heightMm: Number\(input\.heightMm\) \}\)/);
    assert.match(read('src/plugins/labeling/services/label-pdf.service.ts'), /barcodeSheetError\(design, input\.draft, input\.layout\)/);
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    assert.match(page, /if \(!printing && barcodeSize\.error\) throw new Error\(barcodeSize\.error\)/);
    assert.match(read('src/plugins/labeling/dashboard/components/area-inspector.tsx'), /data-barcode-size/);
});

test('ECOMM-208: Etiquetas imprime solo cajas de Bodega y no emite códigos nuevos', async () => {
    const counts = new Map([['1', 3], ['2', 0]]);
    const service = new LabelPdfService({}, { findOne: async () => ({}) }, { pairCount: async (_ctx, variantId, onlyUnprinted) => (onlyUnprinted ? 1 : counts.get(String(variantId)) ?? 0) }, {}, { privateFiles: '/tmp' });
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const draft = { name: 'x', widthMm: 70, heightMm: 40, design: JSON.stringify(design([{ type: 'group', data: { field: 'qr' } }, barcode({ fromColumn: 0, toColumn: 11, fromRow: 4, toRow: 7 })])) };
    const layout = { paper: 'a4', columns: 1, rows: 1, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 };
    // ECOMM-223: imprimir también las cajas ya impresas es una reimpresión, solo del administrador.
    const input = (items, pairPrint) => ({ draft, layout, items, ...(pairPrint === undefined ? {} : { pairPrint, ...(pairPrint.onlyUnprinted === false ? { reprint: true } : {}) }) });
    const clerk = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') && !permissions.includes('UpdateSeller') };
    await assert.rejects(service.validate(clerk, input([{ variantId: '1', quantity: 1 }], { onlyUnprinted: false })), /Solo el administrador puede reimprimir/);
    await assert.rejects(service.validate(ctx, { ...input([{ variantId: '1', quantity: 1 }], { onlyUnprinted: false }), reprint: false }), /ya se imprimieron/);
    await assert.rejects(service.validate(ctx, input([{ variantId: '1', quantity: 1 }])), error => error.message === NEW_CODES_DISABLED);
    await assert.rejects(service.validate(ctx, input([{ variantId: '1', quantity: 1 }], { onlyUnprinted: 'si' })), /no es válida/);
    assert.match(await service.validate(ctx, input([{ variantId: '1', quantity: 3 }, { variantId: '2', quantity: 0 }], { onlyUnprinted: false })), /^[a-f0-9-]{36}$/);
    assert.match(await service.validate(ctx, input([{ variantId: '1', quantity: 6, copiesPerPair: 2 }], { onlyUnprinted: false })), /^[a-f0-9-]{36}$/, 'dos etiquetas por caja');
    await assert.rejects(service.validate(ctx, input([{ variantId: '1', quantity: 4 }], { onlyUnprinted: false })), /tiene 3 cajas en Bodega/);
    await assert.rejects(service.validate(ctx, input([{ variantId: '1', quantity: 2 }], { onlyUnprinted: true })), /tiene 1 caja sin imprimir en Bodega/);
    await assert.rejects(service.validate(ctx, input([{ variantId: '2', quantity: 1 }], { onlyUnprinted: false })), /no tiene cajas en Bodega/);
    await assert.rejects(service.validate(ctx, input([{ variantId: '1 OR 1=1', quantity: 1 }], { onlyUnprinted: false })), /variante no es válida/);

    const codes = read('src/plugins/labeling/services/label-code.service.ts');
    assert.match(codes, /p\.state IN \(\$\{IN_STOCK_SQL\}\)/, 'solo cajas que están en el almacén');
    assert.match(codes, /c\."voidedAt" IS NULL/, 'con su código vigente');
    assert.match(codes, /SET "printedAt" = now\(\) WHERE id = ANY\(\$1::int\[\]\) AND "channelId" = \$2 AND "printedAt" IS NULL/, 'la reimpresión no cambia la fecha');
    const pdf = read('src/plugins/labeling/services/label-pdf.service.ts');
    // ECOMM-223: el PDF guarda lo que imprime y se anota al descargarlo o imprimirlo, no al terminar la vista previa.
    assert.doesNotMatch(pdf, /markPrinted|markBatchesPrinted|recordPrint/);
    assert.match(pdf, /const print: LabelPrintPlan = \{ codes: printedCodes, batches: \[\.\.\.printedBatches\], prints: \[\.\.\.prints\], reprint \};/);
    assert.match(codes, /await this\.markPrinted\(ctx, plan\.codes\);\n\s+await this\.markBatchesPrinted\(ctx, plan\.batches\);/, 'se anota al descargar o imprimir');
    const migration = read('src/migrations/1791781100000-label-code-printed-at.ts');
    assert.match(migration, /ADD COLUMN "printedAt" TIMESTAMP/);
    assert.match(migration, /FROM "label_print"/, 'los lotes ya impresos de Bodega quedan impresos');
    assert.match(read('../../docs/architecture.md'), /labelPairStock/);
});

test('ECOMM-208: el bloque Generar etiquetas muestra las cajas de Bodega sin campos editables', () => {
    const block = read('src/plugins/labeling/dashboard/components/label-batch-generator.tsx');
    assert.ok(!block.includes('type="number"'), 'sin campos de cantidad');
    assert.ok(!block.includes('Usar stock físico'));
    // ECOMM-221: aquí ya no se elige producto ni cajas; sin cajas elegidas en Bodega, dice dónde elegirlas.
    assert.ok(!/data-print-mode|label-product-search|type="checkbox"/.test(block));
    assert.match(block, /data-label-batch-empty/);
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    assert.ok(!page.includes('Imprimir etiquetas nuevas'), 'el botón creaba códigos sin caja');
    assert.ok(!page.includes('pairPrint'), 'solo se imprimen cajas que llegan de Bodega (ECOMM-221)');
    // La plantilla elegida se ve arriba de «Plantillas».
    assert.ok(page.indexOf('data-chosen-template') > 0 && page.indexOf('data-chosen-template') < page.indexOf('<TemplateStrip'));
    for (const file of ['warehouse.service.ts', 'warehouse-control.service.ts', 'warehouse-relabel.service.ts']) {
        const source = read(`src/plugins/warehouse/services/${file}`);
        assert.ok(!source.includes('Este QR no tiene un par registrado'), file);
        // ECOMM-214: el texto de warehouse.service.ts vive en pair-states.ts, compartido por la lectura y el guardado.
        assert.match(file === 'warehouse.service.ts' ? read('src/plugins/warehouse/pair-states.ts') : source, /Esta etiqueta no tiene un par registrado en Bodega/, file);
        if (file === 'warehouse.service.ts') assert.match(source, /throw new UserInputError\(LABEL_WITHOUT_PAIR\)/);
    }
});

test('ECOMM-208: el PVP es costo + margen + IVA del almacén', async () => {
    assert.deepEqual(grid.priceBreakdown(10000, 2500, 15), { cost: 10000, net: 12500, tax: 1875, pvp: 14375 });
    assert.deepEqual(grid.priceBreakdown(1999, 3333, 15), { cost: 1999, net: 2665, tax: 400, pvp: 3065 }, 'cada paso redondea al centavo');
    const rules = { precioBase: 2000, margenGanancia: 2500, ajustesRangoTalla: [{ rangoTalla: 'GRANDE', ajuste: 300 }], ajustesCapellada: [{ capellada: 'CUERO', ajuste: 200 }], ajustesSuela: [], extrasPrecio: [{ ajuste: 100 }] };
    const choice = { range: 'GRANDE', upper: 'CUERO', sole: 'TR' };
    assert.equal(grid.variantCost(rules, choice), 2600);
    assert.equal(grid.variantPrice(rules, choice), 3250, 'sin el IVA cargado, el precio sin IVA (como antes)');
    assert.equal(grid.variantPrice(rules, choice, { ratePercent: 15, pricesIncludeTax: true }), 3738, 'canal con precios con IVA: se guarda el PVP');
    assert.equal(grid.variantPrice(rules, choice, { ratePercent: 15, pricesIncludeTax: false }), 3250, 'canal sin IVA en el precio: el precio sin IVA');

    const service = new PriceTaxService({ getRepository: () => ({ findOne: async () => ({ id: 1, name: 'IVA General (15%)' }) }) }, { getApplicableTaxRate: async (_ctx, zone, category) => ({ value: zone.id === 6 && category.id === 1 ? 15 : 0 }) });
    assert.deepEqual(await service.forChannel({ channel: { defaultTaxZone: { id: 6 }, pricesIncludeTax: true } }), { ratePercent: 15, pricesIncludeTax: true, categoryName: 'IVA General (15%)' });
    assert.deepEqual(await service.forChannel({ channel: { defaultTaxZone: undefined, pricesIncludeTax: false } }), { ratePercent: 0, pricesIncludeTax: false, categoryName: 'IVA General (15%)' });

    const pricing = read('src/plugins/footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.match(pricing, /data-price-breakdown/);
    for (const label of ['Costo base por par', 'Margen de ganancia sobre el costo', 'Precio sin IVA', 'PVP']) assert.ok(pricing.includes(label), label);
    assert.match(pricing, /data-size-chart-hint/);
    assert.match(pricing, /to="\/my-size-chart"/);
    const matrix = read('src/plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx');
    assert.match(matrix, /TAX_MISSING/, 'no crea variantes con el precio sin IVA si el IVA no cargó');
});

test('ECOMM-208: la Tabla de tallas tiene un bloque por rango de talla del taller', () => {
    const blocks = sizeBlocksFrom([
        { value: 'GRANDE', label: 'Grande', from: 37, to: 45 },
        { value: 'EXTRA', label: 'Extra Grande', from: 46, to: 50 },
        { value: 'OCULTO', label: 'Oculto', from: 10, to: 15, hidden: true },
        { value: 'PEQUENO', label: 'Pequeño', from: 21, to: 26 },
    ]);
    assert.deepEqual(blocks.map(block => block.id), ['PEQUENO', 'GRANDE', 'EXTRA'], 'ordenados, sin los ocultos');
    assert.equal(sizeBlockOf('47,5', blocks), 'EXTRA');
    assert.equal(sizeBlockOf('30', blocks), OTHER_SIZE_BLOCK);
    assert.match(checkSizeBlocks([{ size: '47', block: OTHER_SIZE_BLOCK }], blocks), /47 corresponde al rango Extra Grande \(46–50\)/);
    assert.match(checkSizeBlocks([{ size: '30', block: 'PEQUENO' }], blocks), /30 no está en el rango Pequeño \(21–26\).*crea un rango que lo incluya/);
    assert.equal(checkSizeBlocks([{ size: '30', block: OTHER_SIZE_BLOCK }, { size: '46', block: 'EXTRA' }], blocks), null);
    const page = read('src/plugins/multivendor/dashboard/size-chart.tsx');
    assert.match(page, /workshopCatalogValues/);
    assert.match(page, /data-fill-range/);
});

test('ECOMM-208: el selector de Estilo ofrece todos los estilos visibles del taller', () => {
    const block = read('src/plugins/footwear-catalog/dashboard/components/product-classification-block.tsx');
    assert.match(block, /export function orderedEstilos\(/);
    assert.match(block, /const offered = estilos\.filter\(option => !option\.hidden \|\| option\.value === current\)/, 'visibles, y el actual aunque esté oculto');
    assert.match(block, /return \[\.\.\.suggested, \.\.\.offered\.filter\(option => !suggested\.includes\(option\)\)\]/, 'primero los sugeridos para el tipo; luego el resto');
});
