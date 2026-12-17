const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });

const layout = require('../src/plugins/labeling/dashboard/area-layout');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const box = (id, fromColumn, toColumn, fromRow, toRow) => ({ id, fromColumn, toColumn, fromRow, toRow });

test('ECOMM-206: un área se mueve por la cuadrícula sin salir de ella ni pisar otra', () => {
    const qr = box('qr', 0, 2, 0, 2);
    const talla = box('talla', 6, 8, 0, 1);
    const areas = [qr, talla];
    // Tres columnas a la derecha: queda libre.
    assert.deepEqual(layout.moveArea(areas, 'qr', qr, 3, 0, 12, 8), { bounds: { fromColumn: 3, toColumn: 5, fromRow: 0, toRow: 2 }, blockedBy: null });
    // Cuatro a la derecha pisaría «talla» (columna 6): no se mueve y dice cuál la ocupa.
    const blocked = layout.moveArea(areas, 'qr', qr, 4, 0, 12, 8);
    assert.equal(blocked.bounds, null);
    assert.equal(blocked.blockedBy.id, 'talla');
    // Más allá del borde se detiene en el borde (12 columnas, 8 filas).
    assert.deepEqual(layout.moveArea(areas, 'qr', qr, -5, 20, 12, 8).bounds, { fromColumn: 0, toColumn: 2, fromRow: 5, toRow: 7 });
    assert.deepEqual(layout.shiftWithin(talla, 10, -3, 12, 8), { fromColumn: 9, toColumn: 11, fromRow: 0, toRow: 1 });
    // Moverse sobre sí misma no cuenta como choque.
    assert.deepEqual(layout.moveArea(areas, 'talla', talla, 0, 1, 12, 8).bounds, { fromColumn: 6, toColumn: 8, fromRow: 1, toRow: 2 });
    assert.equal(layout.sameBounds(qr, { ...qr }), true);
    assert.equal(layout.boundsOverlap(box('a', 0, 2, 0, 2), box('b', 3, 4, 0, 2)), false, 'áreas contiguas no se pisan');
});

test('ECOMM-206: el código de barras y el texto se giran solos en un área más alta que ancha', () => {
    // Etiqueta 70 × 40 sin margen, cuadrícula 12 × 8: cada celda mide 5,83 × 5 unidades.
    const tall = layout.boundsSize(box('x', 0, 1, 0, 5), 70, 40, 12, 8, 0);
    assert.ok(Math.abs(tall.width - 11.667) < 0.01, `ancho ${tall.width}`);
    assert.equal(tall.height, 30);
    const wide = layout.boundsSize(box('x', 0, 5, 0, 1), 70, 40, 12, 8, 0);
    assert.equal(layout.automaticRotation({ kind: 'field', field: 'barcode' }, tall), 90);
    assert.equal(layout.automaticRotation({ kind: 'field', field: 'barcode' }, wide), 0);
    assert.equal(layout.automaticRotation({ kind: 'field', field: 'producto' }, tall), 90);
    assert.equal(layout.automaticRotation({ kind: 'field', field: 'color' }, tall), 90);
    assert.equal(layout.automaticRotation({ kind: 'text' }, tall), 90);
    for (const field of ['qr', 'qrTaller', 'foto', 'logoNegocio']) assert.equal(layout.automaticRotation({ kind: 'field', field }, tall), 0, field);
    assert.equal(layout.automaticRotation({ kind: 'image' }, tall), 0);
    // Cuadrada (el alto no supera al ancho): sin giro. El margen de la etiqueta se descuenta.
    assert.equal(layout.automaticRotation({ kind: 'field', field: 'barcode' }, { width: 10, height: 10 }), 0);
    assert.deepEqual(layout.boundsSize(box('x', 0, 11, 0, 7), 70, 40, 12, 8, 5), { width: 60, height: 30 });
});

test('ECOMM-206: el tamaño de texto queda entre 0,5 y el máximo del área', () => {
    assert.equal(layout.textSizeWithin(12, 6.5), 6.5);
    assert.equal(layout.textSizeWithin(3, 6.5), 3);
    assert.equal(layout.textSizeWithin(0.1, 6.5), 0.5);
    assert.equal(layout.textSizeWithin(Number.NaN, 6.5), 0.5);
    assert.equal(layout.textSizeWithin(4, 0), 0.5, 'un área mínima deja 0,5');
    const inspector = read('src/plugins/labeling/dashboard/components/area-inspector.tsx');
    assert.match(inspector, /const maxTextMm = selectedTextSizing\?\.maxMm \?\? 30;/);
    assert.match(inspector, /max=\{maxTextMm\}/);
    assert.match(inspector, /textSizeMm: event\.target\.value === '' \? null : textSizeWithin\(Number\(event\.target\.value\) \|\| 0\.5, maxTextMm\)/);
    assert.match(inspector, /Máximo para esta área: \{maxTextMm\} unidades/);
    assert.match(inspector, /onClick=\{\(\) => onUpdateSelectedArea\(\{ textSizeMm: maxTextMm \}\)\}>Ajustar al máximo/);
    assert.doesNotMatch(inspector, /max="30"/);
});

test('ECOMM-206: el lienzo arrastra áreas, Alt + flechas y los botones de «Posición» las mueven', () => {
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    assert.match(page, /startSelection\(point, true\)/, 'presionar con el mouse empieza el arrastre');
    assert.match(page, /moving\.current = area && fromPointer \?/);
    assert.match(page, /if \(moving\.current\) dragArea\(point\); else extendSelection\(point\);/);
    assert.match(page, /const result = moveArea\(areas, move\.id, move\.start, point\.column - move\.origin\.column, point\.row - move\.origin\.row, grid\.columns, grid\.rows\);/, 'ECOMM-236: el total de celdas sale de la cuadrícula de la etiqueta');
    assert.match(page, /No se puede mover ahí: ese espacio lo usa «\$\{areaName\(result\.blockedBy\)\}»\./);
    assert.match(page, /const finishSelection = \(\) => \{ setDragging\(false\); moving\.current = null; setMovingId\(''\); \};/);
    assert.match(page, /event\.altKey && selectedAreaId && ARROW_STEPS\[event\.key\]/);
    assert.match(page, /if \(event\.altKey && ARROW_STEPS\[event\.key\]\) return;/, 'la celda deja pasar Alt + flechas');
    assert.match(page, /onMoveSelectedArea=\{moveSelectedArea\}/);
    assert.match(page, /const rotation = automaticRotation\(area, cellsSize\(selectedRange, grid\)\);/, 'ECOMM-236: medida física de las celdas elegidas');
    const inspector = read('src/plugins/labeling/dashboard/components/area-inspector.tsx');
    for (const label of ['Mover a la izquierda', 'Mover arriba', 'Mover abajo', 'Mover a la derecha']) assert.ok(inspector.includes(`'${label}'`), label);
});

test('ECOMM-206: falta de QR o de código de barras se avisa en un mensaje flotante, no sobre el lienzo', () => {
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    assert.doesNotMatch(page, /data-picking-qr-missing|data-barcode-missing|saveAttempted/);
    assert.match(page, /toast\.error\(missing\.length === 2 \? 'No se guardó: faltan el QR de alistamiento y el código de barras\.'/);
    assert.match(page, /description: `Selecciona un área del lienzo y pulsa \$\{missing\.map\(value => `«\$\{value\}»`\)\.join\(' y '\)\} en Variables › Códigos\.`/);
    assert.match(page, /action: \{ label: 'Ir a Códigos', onClick: showPickingQrField \}/);
    // Los mensajes flotantes del dashboard salen arriba a la derecha (ECOMM-148).
    assert.match(read('src/plugins/shared/dashboard/action-toast.ts'), /esquina superior derecha/);
});

test('ECOMM-206: la vista previa lleva Descargar e Imprimir en el encabezado y «Aplicar cambios» en un pie fijo', () => {
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    const header = page.slice(page.indexOf('data-preview-header'), page.indexOf('</DialogHeader>', page.indexOf('data-preview-header')));
    // ECOMM-223: los dos registran la impresión antes de descargar o imprimir.
    assert.match(header, /onClick=\{\(\) => void finishPdf\('download'\)\}><Download[^>]*\/>\{finishing === 'download' \? 'Registrando…' : 'Descargar PDF'\}<\/Button>/);
    assert.match(header, /onClick=\{\(\) => void finishPdf\('print'\)\}><Printer[^>]*\/>\{finishing === 'print' \? 'Registrando…' : 'Imprimir'\}<\/Button>/);
    const column = page.slice(page.indexOf('data-sheet-column'), page.indexOf('data-sheet-apply'));
    assert.match(column, /<div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">/, 'la configuración se desplaza');
    assert.match(page, /<div className="shrink-0 space-y-1 border-t bg-background pt-3" data-sheet-apply>/, 'el pie no se desplaza');
    assert.equal((page.match(/'Descargar PDF'/g) || []).length, 1, 'un solo botón de descarga');
});

test('ECOMM-206: la percha se elige leyendo su QR, escribiendo su código o en una lista con buscador', () => {
    const picker = read('src/plugins/warehouse/dashboard/shelf-picker.tsx');
    assert.match(picker, /<Combobox<Shelf>/);
    assert.match(picker, /itemToStringLabel=\{\(shelf: Shelf\) => shelfLabel\(shelf\)\}/, 'busca por código y descripción');
    assert.match(picker, /export const shelfLabel = \(shelf: Shelf\) => `\$\{shelf\.code\}\$\{shelf\.description \? ` · \$\{shelf\.description\}` : ''\}`;/);
    const placement = read('src/plugins/warehouse/dashboard/pair-operations.tsx');
    assert.match(placement, /<ShelfPicker id="pair-shelf-list" shelves=\{shelves\} value=\{null\} onChoose=\{found => \{ if \(found\) pickShelf\(found\); \}\} \/>/);
    assert.match(placement, /function chooseShelf\(value = shelfText\) \{[\s\S]*?pickShelf\(found\);\s+\}/, 'QR o código pasan por el mismo camino');
    // ECOMM-207: la caja se lee por su QR o por su código de barras.
    assert.match(placement, /Lee el QR o el código de barras de la etiqueta de la caja, con cámara, pistola o teclado\./);
    const count = read('src/plugins/warehouse/dashboard/cycle-count-card.tsx');
    assert.match(count, /<ShelfPicker id="count-shelf" shelves=\{shelves\} value=\{shelves\.find\(shelf => shelf\.id === shelfId\) \?\? null\}/);
    assert.match(count, /'conteo abierto'/);
    const control = read('src/plugins/warehouse/dashboard/control-page.tsx');
    assert.equal((control.match(/<ShelfPicker /g) || []).length, 2, 'devolver a percha y devolución del comprador');
    assert.match(control, /const chooseFromList = \(found: Shelf \| null\) => \{ setShelf\(found\?\.code \?\? ''\); setLevel\(''\); setColumn\(''\); \};/);
});

test('ECOMM-206: la tabla de variantes fija el encabezado y el subtotal, muestra el color en el filtro y no escribe «nueva»', () => {
    // ECOMM-216: la tabla y los filtros están en el componente que comparte con «Ingreso del taller».
    const matrix = read('src/plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx') + read('src/plugins/shared/dashboard/variant-grid-table.tsx');
    assert.match(matrix, /className="max-h-\[min\(70vh,44rem\)\] overflow-auto rounded-md border/, 'la tabla se desplaza a lo alto dentro de su marco');
    assert.match(matrix, /const headCell = 'sticky top-0 bg-muted/);
    assert.match(matrix, /const footCell = 'sticky bottom-0 bg-muted/);
    const footer = matrix.slice(matrix.indexOf('<tfoot>'), matrix.indexOf('</tfoot>'));
    assert.equal((footer.match(/\$\{footCell\}/g) || []).length, 5, 'todas las celdas del subtotal quedan fijas');
    assert.match(footer, />Subtotal por talla<\/th>/);
    assert.match(matrix, /const subtotalCell = \(edge = false\) => `sticky right-0 border-l bg-muted \$\{edge \? 'z-30' : 'z-10'\}`;/);
    assert.doesNotMatch(matrix, /'nueva'/);
    assert.match(matrix, /\{variant && <span className="mt-0\.5 block text-\[11px\]/);
    assert.match(matrix, /\.map\(color => \(\{ id: color\.id, name: color\.name, colors: color\.colors \}\)\)/);
    assert.match(matrix, /\{option\.colors && <ColorSwatches colors=\{option\.colors\} \/>\}/);
    // «+N sin ubicar» no se parte en dos líneas (la fila quedaba de 85 px con tres líneas por celda).
    assert.match(read('src/plugins/shared/dashboard/variant-grid-table.tsx'), /<span className="whitespace-nowrap text-\[10px\] font-medium text-amber-700 dark:text-amber-400">\+\{split\.unlocated\} sin ubicar<\/span>/);
});
