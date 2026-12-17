const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });

const shelf = require('../src/plugins/warehouse/shelf-layout');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { colorTones, sizeRangesText, variantOverview, withTones } = require('../src/plugins/footwear-catalog/dashboard/components/variant-overview');
const { templateVariables } = require('../src/plugins/labeling/dashboard/template-variables');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('el código de percha sigue la convención P-A01 y propone el siguiente libre', () => {
    assert.equal(shelf.shelfCode('A', 1), 'P-A01');
    assert.equal(shelf.shelfCode('C', 12), 'P-C12');
    assert.deepEqual(shelf.parseShelfCode('P-B07'), { row: 'B', number: 7 });
    assert.equal(shelf.parseShelfCode('ESTANTE 4'), null, 'un código anterior a la convención no se interpreta');
    assert.equal(shelf.nextShelfNumber(['P-A01', 'P-A02', 'P-B01'], 'A'), 3);
    assert.equal(shelf.nextShelfNumber(['P-A01'], 'C'), 1);
    assert.deepEqual(shelf.suggestShelfCode([]), { row: 'A', number: 1 });
});

test('el diseño conserva las columnas de cada nivel y guarda un nivel sin columnas como cero', () => {
    assert.deepEqual(shelf.resizeLevels([4, 2], 4, 4), [4, 2, 4, 4], 'los niveles nuevos toman el máximo');
    assert.deepEqual(shelf.resizeLevels([4, 2, 3], 2, 4), [4, 2]);
    assert.deepEqual(shelf.layoutFromDesign([4, 1, 2]), { levels: 3, columnsPerLevel: [4, 0, 2] });
    assert.deepEqual(shelf.layoutFromDesign([1, 1]), { levels: 2, columnsPerLevel: [] });
    const stored = { levels: 2, columnsPerLevel: [1, 3] };
    assert.deepEqual(shelf.layoutFromDesign(shelf.designColumns(stored), stored), stored, 'editar sin cambios no altera una columna 1 guardada');
});

test('el diagrama pone el nivel 1 abajo y cuenta cada caja en su cuadro', () => {
    const diagram = shelf.shelfDiagram({ levels: 2, columnsPerLevel: [2, 0] }, [
        { level: 1, column: 2, pairs: 5, relocation: 1 }, { level: 2, column: null, pairs: 3, relocation: 0 }, { level: null, column: null, pairs: 4, relocation: 0 },
    ]);
    assert.deepEqual(diagram.rows.map(row => row.level), [2, 1]);
    assert.deepEqual(diagram.rows.map(row => row.cells.map(cell => cell.pairs)), [[3], [0, 5]]);
    assert.deepEqual([diagram.total, diagram.loose, diagram.relocation], [12, 4, 1]);
});

test('la tabla de combinaciones se pagina sin perder filas', () => {
    const rows = Array.from({ length: 27 }, (_, index) => index);
    const first = grid.pageOf(rows, 0, 10);
    assert.deepEqual([first.items.length, first.pages, first.from, first.to], [10, 3, 1, 10]);
    const last = grid.pageOf(rows, 9, 10);
    assert.deepEqual([last.page, last.items.length, last.from, last.to], [2, 7, 21, 27], 'una página que ya no existe pasa a la última');
    assert.equal(grid.pageOf(rows, 1, 0).items.length, 27, 'cero muestra todas');
    assert.deepEqual([grid.pageOf([], 0, 25).from, grid.pageOf([], 0, 25).pages], [0, 1]);
    assert.deepEqual([null, '', 'x', '13', '50', '0'].map(grid.normalizePageSize), [25, 25, 25, 25, 50, 0]);
});

test('el resumen de variantes agrupa por combinación y separa las que no tienen pares', () => {
    const variant = (id, size, sole, sellable, unlocated, price) => ({ id, sku: id, color: 'Azul', colors: [{ nombre: 'Azul', codigo: null }], upper: 'Lona', sole, size, price, sellable, unlocated });
    const overview = variantOverview([variant('1', '22', 'TR', 0, 0, 900), variant('2', '22', 'PVC', 1, 2, 1000), variant('3', '21', 'PVC', 0, 0, 1200)]);
    assert.equal(overview.variants, 3);
    assert.deepEqual(overview.stocked.map(item => [item.sole, item.sellable, item.unlocated, item.prices]), [['PVC', 1, 2, [1000, 1200]]]);
    assert.deepEqual(overview.stocked[0].sizes.map(size => size.size), ['21', '22']);
    assert.deepEqual(overview.empty.map(item => item.sole), ['TR']);
    assert.deepEqual([overview.sellable, overview.unlocated, overview.prices], [1, 2, [900, 1200]]);
    assert.equal(sizeRangesText(['36', '21', '22', '35', '23', 'Única']), '21–23, 35–36, Única');
    const tones = colorTones([{ nombre: 'Azul ', codigo: '#0000ff' }]);
    assert.deepEqual(withTones([{ nombre: 'azul', codigo: null }, { nombre: 'Gris', codigo: null }], tones).map(color => color.codigo), ['#0000ff', null]);
});

test('la plantilla elegida detalla sus variables una sola vez, por grupo', () => {
    const groups = templateVariables([
        { kind: 'field', field: 'talla' }, { kind: 'field', field: 'talla' }, { kind: 'field', field: 'barcode' }, { kind: 'field', field: 'inventada' },
        { kind: 'text', text: 'TALLA' }, { kind: 'text', text: 'TALLA' }, { kind: 'image' }, { kind: 'blank' },
    ], { talla: '38' });
    const items = groups.flatMap(group => group.items);
    assert.equal(items.filter(item => item.label === 'Talla').length, 1);
    assert.equal(items.find(item => item.label === 'Talla').example, '38');
    assert.equal(items.find(item => item.label === 'Código de barras').example, 'propio de cada caja');
    assert.deepEqual(groups.at(-1).items.map(item => [item.label, item.example]), [['Texto fijo', 'TALLA'], ['Imagen o ícono', '1 en la etiqueta']]);
    assert.deepEqual(templateVariables([], {}), []);
});

// ECOMM-212: «Ubicar cajas escaneando» y «Existencias ubicadas» pasaron de pestaña a modal de «Perchas y ubicaciones».
test('Recepción y perchas separa sus tareas en pestañas y modales, y apaga la cámara de las ocultas', () => {
    const view = read('warehouse/dashboard/receipts-view.tsx');
    for (const label of ['Perchas y ubicaciones', 'Ingreso del taller', 'Ingresos con QR', 'Trasladar entre perchas']) assert.match(view, new RegExp(`<TabsTrigger [^>]*>${label}`));
    assert.equal(view.match(/<TabsTrigger /g).length, 4);
    // ECOMM-242: el de ubicar, además, solo se monta con una percha activa.
    for (const modal of ['ubicar', 'existencias']) assert.match(view, new RegExp(`\\{modal === '${modal}' && ${modal === 'ubicar' ? 'noActiveShelf === false && ' : ''}<`), 'un modal cerrado no existe, y su cámara tampoco');
    // ECOMM-216: los lectores están en los componentes de cada pestaña, que reciben si es la visible.
    assert.doesNotMatch(view, /<CodeScanner/);
    assert.match(view, /<StockMovementForm [^>]*active=\{tab === 'movimiento'\}/);
    assert.match(view, /<MoveBoxes active=\{tab === 'trasladar'\}/);
    // ECOMM-222: «Dar de baja pares sin QR» no lleva cámara.
    for (const file of ['workshop-receipt.tsx', 'move-boxes.tsx']) {
        const source = read(`warehouse/dashboard/${file}`);
        const scanners = source.match(/<CodeScanner/g).length;
        assert.equal(source.match(/\{active && <CodeScanner/g).length, scanners, file);
    }
});
