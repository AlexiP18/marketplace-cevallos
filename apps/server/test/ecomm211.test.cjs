const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/dashboard', file), 'utf8');

test('ECOMM-211: el detalle de la percha ubica cajas en el nivel y la columna elegidos', () => {
    const dialog = read('shelf-detail-dialog.tsx');
    // ECOMM-212: siempre visible; sin cuadro elegido dice qué hacer. ECOMM-214: con la lista por guardar del modal.
    assert.match(dialog, /<PermissionGuard requires="ReadProduct"><ShelfPositionPlacement shelf=\{shelf\} position=\{picked\} queue=\{queue\} \/><\/PermissionGuard>/);
    // Está junto al diagrama, antes de la lista de productos.
    assert.ok(dialog.indexOf('<ShelfDiagram') < dialog.indexOf('<ShelfPositionPlacement') && dialog.indexOf('<ShelfPositionPlacement') < dialog.indexOf('id="shelf-products-title"'));
    const placement = read('shelf-position-placement.tsx');
    assert.match(placement, /Ubicar cajas escaneando\{position \? ` en \$\{positionText\(position\)\}` : ''\}/);
    assert.match(placement, /target=\{position \? \{ shelf: shelf\.scanCode, shelfCode: shelf\.code, level: position\.level, column: position\.column \} : null\}/);
    assert.match(placement, /!shelf\.active \?/, 'una percha inactiva no recibe cajas');
    assert.match(placement, /matchMedia\('\(pointer: fine\)'\)/, 'en el celular no se abre el teclado solo');
});

test('ECOMM-211: la pestaña y el detalle comparten el mismo lector', () => {
    const pairs = read('pair-operations.tsx');
    const save = read('placement-save.tsx');
    assert.equal((save.match(/placePairMutation, \{/g) || []).length, 1, 'un solo lugar envía la ubicación');
    assert.doesNotMatch(pairs, /placePairMutation/, 'leer una caja no la ubica (ECOMM-214)');
    assert.match(pairs, /<PairScanner id="pair-code"/);
    assert.match(read('shelf-position-placement.tsx'), /<PairScanner id="shelf-placement-code"/);
});

test('ECOMM-211: lecturas en orden, y la cámara no mueve sola la última caja al cambiar de lugar', () => {
    const pairs = read('pair-operations.tsx');
    assert.match(read('placement-save.tsx'), /order\.current\.then\(\(\) => read\(code, target\)\)/, 'cada lectura conserva el destino que tenía al leerse');
    assert.match(pairs, /<CodeScanner key=\{targetKey\(target\)\}/, 'la cámara se cierra al cambiar de destino');
    assert.match(pairs, /if \(lastByCamera\.current === read\) return undefined;/);
});
