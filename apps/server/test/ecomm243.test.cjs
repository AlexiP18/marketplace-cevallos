/* ECOMM-243: «Pares sin QR» con selección de varias filas, impresión conjunta de etiquetas, filtros y paginado. */
require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const table = require('../src/plugins/warehouse/dashboard/serialization-table');
const read = file => readFileSync(join(__dirname, '../src/plugins', file), 'utf8');

const product = (productId, productName, extra = {}) => ({ variantId: '', sku: '', productId, productName, productCode: `C-${productId}`, variantName: '', attributes: { talla: '38', color: 'Negro', capellada: 'Cuero', suela: 'Caucho' }, colorCodes: [], featuredAsset: null, ...extra });
const row = (shelfId, shelfCode, variantId, pending, extra = {}) => ({ shelfId, shelfCode, variantId, sku: `SKU-${variantId}`, variantName: `Variante ${variantId}`, onHand: Math.max(pending, 0) + 2, serialized: 2, pending, product: null, ...extra });
const BATCH = n => `0000000${n}-0000-4000-8000-000000000000`;

test('ECOMM-243: solo las filas con pares sin QR se pueden elegir y piden como máximo 1000 pares', () => {
    assert.equal(table.canSerialize(row('1', 'P-A01', '7', 3)), true);
    assert.equal(table.canSerialize(row('1', 'P-A01', '7', -2)), false, 'con QR de más no hay «Dar QR»');
    assert.equal(table.serializeQuantity(row('1', 'P-A01', '7', 1500)), 1000);
    assert.equal(table.serializationKey(row('4', 'P-A04', '9', 1)), '4:9');
});

test('ECOMM-243: filtros por texto, percha y estado', () => {
    const rows = [
        row('1', 'P-A01', '7', 3, { product: product('50', 'Botín Andes', { attributes: { talla: '38', color: 'Café', capellada: 'Gamuza', suela: 'Caucho' } }) }),
        row('2', 'P-A02', '8', -1),
        row('2', 'P-A02', '9', 5, { variantName: 'Mocasín rojo 40' }),
    ];
    const keys = filter => rows.filter(item => table.matchesSerialization(item, { ...table.EMPTY_SERIALIZATION_FILTER, ...filter })).map(table.serializationKey);
    assert.deepEqual(keys({}), ['1:7', '2:8', '2:9']);
    assert.deepEqual(keys({ search: 'andes café' }), ['1:7'], 'cada palabra, en el producto y sus atributos');
    assert.deepEqual(keys({ search: 'MOCASÍN' }), ['2:9'], 'sin distinguir mayúsculas');
    assert.deepEqual(keys({ search: 'p-a02' }), ['2:8', '2:9'], 'también por el código de la percha');
    assert.deepEqual(keys({ shelf: '2' }), ['2:8', '2:9']);
    assert.deepEqual(keys({ status: 'sin-qr' }), ['1:7', '2:9']);
    assert.deepEqual(keys({ status: 'sobran' }), ['2:8']);
    assert.deepEqual(keys({ shelf: '2', status: 'sin-qr', search: 'rojo' }), ['2:9']);
    assert.deepEqual(table.serializationShelves([rows[2], rows[0], rows[1], row('3', 'P-A10', '1', 1)]).map(shelf => shelf.code), ['P-A01', 'P-A02', 'P-A10'], 'sin repetir y en orden numérico');
});

test('ECOMM-243: filas por página y páginas', () => {
    assert.deepEqual([...table.SERIALIZATION_PAGE_SIZES], [10, 25, 50, 100]);
    assert.equal(table.normalizeSerializationPageSize('50'), 50);
    assert.equal(table.normalizeSerializationPageSize(7), 25, 'un tamaño desconocido vuelve a 25');
    const rows = Array.from({ length: 23 }, (_, index) => index);
    const second = table.serializationPage(rows, 1, 10);
    assert.deepEqual([second.page, second.pages, second.from, second.to, second.rows], [1, 3, 11, 20, rows.slice(10, 20)]);
    const beyond = table.serializationPage(rows, 9, 10);
    assert.deepEqual([beyond.page, beyond.rows], [2, [20, 21, 22]], 'una página que ya no existe lleva a la última');
    const empty = table.serializationPage([], 0, 10);
    assert.deepEqual([empty.page, empty.pages, empty.from, empty.to, empty.rows], [0, 1, 0, 0, []]);
});

test('ECOMM-243: la selección suma o quita filas y suelta las que ya recibieron QR', () => {
    const picked = table.toggleKeys(new Set(['1:7']), ['2:9', '3:1'], true);
    assert.deepEqual([...picked].sort(), ['1:7', '2:9', '3:1']);
    assert.deepEqual([...table.toggleKeys(picked, ['1:7', '3:1'], false)], ['2:9']);
    const rows = [row('1', 'P-A01', '7', 3), row('2', 'P-A02', '9', -1)];
    assert.deepEqual([...table.pruneSelection(picked, rows)], ['1:7'], 'sin la fila con QR de más ni las que ya no están');
});

test('ECOMM-243: las órdenes creadas juntas se imprimen en un PDF por producto con todas sus órdenes', () => {
    const andes = product('50', 'Botín Andes');
    const orders = [
        { row: row('1', 'P-A01', '7', 3, { product: andes }), labelBatchId: BATCH(1), variantId: '7', pairs: 3 },
        { row: row('2', 'P-A02', '8', 2, { product: andes }), labelBatchId: BATCH(2), variantId: '8', pairs: 2 },
        { row: row('2', 'P-A02', '9', 4, { product: product('60', 'Mocasín') }), labelBatchId: BATCH(3), variantId: '9', pairs: 4 },
    ];
    const sheets = table.serializedSheets(orders);
    assert.deepEqual(sheets.map(sheet => [sheet.title, sheet.pairs]), [['Botín Andes', 5], ['Mocasín', 4]]);
    assert.deepEqual(sheets[0].search, { lotes: `${BATCH(1)}:7:3,${BATCH(2)}:8:2` }, 'las dos órdenes del mismo producto van en un PDF');
    assert.deepEqual(sheets[1].search, { lote: BATCH(3), variante: '9', pares: '4' });
    assert.equal(sheets.some(sheet => 'solo' in sheet.search || 'reimprimir' in sheet.search), false, 'los pares están en perchas y sus etiquetas nunca se imprimieron');
    const big = table.serializedSheets([
        { row: row('1', 'P-A01', '7', 1000, { product: andes }), labelBatchId: BATCH(4), variantId: '7', pairs: 1000 },
        { row: row('2', 'P-A02', '8', 10, { product: andes }), labelBatchId: BATCH(5), variantId: '8', pairs: 10 },
    ]);
    assert.deepEqual(big.map(sheet => sheet.title), ['Botín Andes, parte 1 de 2', 'Botín Andes, parte 2 de 2'], 'una hoja admite 1000 etiquetas');
});

test('ECOMM-243: la fila trae la ficha del producto y la tarjeta da QR fila por fila con su clave', () => {
    assert.match(read('warehouse/api/warehouse.graphql.ts'), /type WarehouseSerializationRow \{[^}]*pending: Int! "ECOMM-243[^"]*" product: WarehouseProductInfo \}/);
    assert.match(read('warehouse/services/warehouse.service.ts'), /return this\.productInfo\.attach\(ctx, await this\.pairs\.pendingSerialization\(ctx\)\);/);
    assert.match(read('warehouse/dashboard/warehouse-queries.ts'), /warehouseSerializationPending \{ shelfId [^}]*pending \$\{productFields\} \}/);
    const card = read('warehouse/dashboard/serialization-card.tsx');
    // Cada fila conserva su clave hasta un envío correcto, para que reintentar no cree pares dos veces.
    assert.match(card, /if \(!keys\.current\.has\(key\)\) keys\.current\.set\(key, newRequestKey\(\)\);/);
    assert.match(card, /requestKey: keys\.current\.get\(key\)/);
    assert.match(card, /keys\.current\.delete\(key\);\s*if \(result\.labelBatchId && result\.pairs\) made\.push/);
    assert.match(card, /setSelected\(current => toggleKeys\(current, made\.map\(order => serializationKey\(order\.row\)\), false\)\);/, 'las que fallan siguen elegidas');
    assert.match(card, /<RowsCheckbox keys=\{pageKeys\}/);
    assert.match(card, /onClick=\{\(\) => toggle\(filteredKeys, true\)\}>Elegir las \{rowsText\(filteredKeys\.length\)\} del filtro/);
    assert.match(card, /<PrintButton sheets=\{sheets\}/);
    assert.match(card, /aria-busy=\{progress && progress\.total > 1 \? true : undefined\}/, 'cargar no se muestra como deshabilitado');
    assert.match(card, /\{moreRight && <div aria-hidden="true"[^>]*data-serialization-more>/, 'la tabla avisa que se desplaza a lo ancho');
    assert.match(card, /const chosenText = \(count: number\) => count === 1 \? '1 fila elegida' : `\$\{count\} filas elegidas`;/);
    assert.match(read('warehouse/dashboard/receipts-view.tsx'), /import \{ SerializationCard \} from '\.\/serialization-card';/);
    assert.doesNotMatch(read('warehouse/dashboard/pair-operations.tsx'), /SerializationCard|serializeMutation/);
});
