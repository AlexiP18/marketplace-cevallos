require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const queue = require('../src/plugins/warehouse/dashboard/placement-queue');
const plan = require('../src/plugins/warehouse/dashboard/move-plan');
const { receiptGrid } = require('../src/plugins/warehouse/dashboard/receipt-grid');
const layout = require('../src/plugins/warehouse/shelf-layout');
const reasons = require('../src/plugins/warehouse/move-reasons');
const grid = require('../src/plugins/shared/variant-grid');
const { WarehouseMoveResolver } = require('../src/plugins/warehouse/api/warehouse-move.resolver');

const shelf = { levels: 2, columnsPerLevel: [3, 0] };
const target = (level, column = null, shelfCode = 'P-A01') => ({ shelf: `SBS1:${shelfCode}`, shelfCode, level, column });
const box = (code, to, from = null) => ({ code, sku: code, product: null, target: to, from });
const cellOf = (cells, pending, level, column) => layout.shelfDiagram(shelf, cells, pending).rows.find(row => row.level === level).cells.find(cell => cell.column === column);

test('ECOMM-216: cada caja leída suma en el cuadro de su destino y resta en el de su origen', () => {
    const cells = [{ level: 1, column: 2, pairs: 5, relocation: 0 }, { level: 2, column: null, pairs: 4, relocation: 0 }];
    const boxes = [box('a', target(1, 2)), box('b', target(1, 2)), box('c', target(1, 2), { shelfCode: 'P-A01', position: 'N2' }), box('d', target(1, 1), { shelfCode: 'P-B02', position: 'N1' }), box('e', target(1, 2, 'P-B02'))];
    const pending = queue.pendingAt(boxes, 'P-A01');
    const at = (level, column) => { const cell = cellOf(cells, pending, level, column); return [cell.pairs, cell.adding, cell.leaving]; };
    assert.deepEqual([at(1, 2), at(1, 1), at(1, 3), at(2, null)], [[8, 3, 0], [1, 1, 0], [0, 0, 0], [3, 0, 1]]);
    assert.equal(layout.shelfDiagram(shelf, cells, pending).total, 12, '9 guardadas, 4 que entran y 1 que cambia de cuadro');
    assert.deepEqual(queue.pendingAt(boxes, 'P-B02').map(item => [item.level, item.column, item.adding, item.leaving]), [[1, null, 0, 1], [1, 2, 1, 0]]);
    // Una caja por reubicar que vuelve a su mismo lugar ya está contada ahí.
    assert.deepEqual(queue.pendingAt([box('f', target(1, 2), { shelfCode: 'P-A01', position: 'N1-C2' })], 'P-A01'), []);
});

test('ECOMM-216: el origen de una caja es su percha; en recepción no tiene', () => {
    const place = { state: 'EN_PERCHA', shelfCode: 'P-A01', position: 'N1-C2', relocationPending: false };
    assert.deepEqual(queue.boxOrigin(place), { shelfCode: 'P-A01', position: 'N1-C2' });
    assert.equal(queue.boxOrigin({ ...place, state: 'EN_RECEPCION', shelfCode: 'RECEPCION' }), null);
    for (const position of [{ level: 12, column: 3 }, { level: 2, column: null }, { level: null, column: null }]) assert.deepEqual(layout.parsePositionCode(layout.positionCode(position)), position);
});

test('ECOMM-216: una caja guardada pasa de pendiente a guardada sin que cambie el número del cuadro', () => {
    const map = { shelves: [{ id: '1', code: 'P-A01', pairs: 4 }, { id: '2', code: 'P-B02', pairs: 1 }], cells: [{ shelfId: '1', level: 2, column: null, pairs: 4, picked: 0, relocation: 0 }, { shelfId: '2', level: 1, column: null, pairs: 1, picked: 0, relocation: 0 }] };
    const boxes = [box('a', target(1, 2)), box('b', target(2), { shelfCode: 'P-B02', position: 'N1' })];
    const shown = (state, rest) => ['1', '2'].map(id => layout.shelfDiagram(shelf, state.cells.filter(cell => cell.shelfId === id), queue.pendingAt(rest, id === '1' ? 'P-A01' : 'P-B02')).rows.flatMap(row => row.cells.map(cell => cell.pairs)));
    const before = shown(map, boxes);
    let state = map;
    for (const [index, saved] of boxes.entries()) {
        state = queue.withSavedBox(state, saved);
        assert.deepEqual(shown(state, boxes.slice(index + 1)), before);
    }
    assert.deepEqual(state.shelves.map(item => item.pairs), [6, 0]);
    assert.equal(map.cells[0].pairs, 4, 'no modifica el mapa recibido');
});

test('ECOMM-216: el lector recibe la pistola aunque el foco esté en un cuadro o en «Guardar»', () => {
    const source = read('plugins/warehouse/dashboard/pair-operations.tsx');
    assert.match(source, /useScannerKeys\(inputRef, active && Boolean\(target\)\)/);
    assert.match(source, /event\.key\.length !== 1 \|\| event\.key === ' ' \|\| event\.ctrlKey \|\| event\.altKey \|\| event\.metaKey/, 'ni atajos ni la barra espaciadora');
    assert.match(source, /from\.closest\(TYPING\)/, 'lo que se escribe en otro campo se queda ahí');
    for (const file of ['shelf-detail-dialog.tsx', 'pair-operations.tsx']) assert.match(read(`plugins/warehouse/dashboard/${file}`), /<ShelfDiagram [^>]*pending=\{pending\} onPick=/, file);
});

const option = (id, name, colores) => ({ id, name, customFields: { colores: colores ?? null } });
const groups = [
    { id: '4', code: 'calzado-talla-7', options: [option('t40', '40'), option('t9', '9'), option('t38', '38')] },
    { id: '1', code: 'calzado-color-7', options: [option('cN', 'Negro', [{ nombre: 'Negro', codigo: '#000000' }]), option('cR', 'Rojo'), option('cSin', 'Sin variantes')] },
    { id: '2', code: 'calzado-capellada', options: [option('uC', 'Cuero'), option('uL', 'Lona')] },
    { id: '3', code: 'calzado-suela', options: [option('sT', 'TR')] },
];
const variant = (id, optionIds, stockLevels = []) => ({ id, sku: `SKU-${id}`, optionIds, stockLevels });

test('ECOMM-216: el ingreso del taller muestra solo las variantes que el producto tiene', () => {
    const stock = [{ stockLocationId: '15', stockOnHand: 6, stockAllocated: 2 }, { stockLocationId: '20', stockOnHand: 3, stockAllocated: 0 }];
    const data = receiptGrid(groups, [variant('4', ['cR', 'uC', 'sT', 't38']), variant('1', ['t38', 'cN', 'uC', 'sT'], stock), variant('2', ['cN', 'uC', 'sT', 't9']), variant('3', ['cN', 'uL', 'sT', 't40']), variant('9', ['cN', 'uC', 'sT', 't9'])], new Set(['15']));
    assert.deepEqual(data.rows.map(row => [row.color.name, row.upper.name, row.sole.name]), [['Negro', 'Cuero', 'TR'], ['Negro', 'Lona', 'TR'], ['Rojo', 'Cuero', 'TR']], 'en el orden de la ficha y sin el color que no tiene variantes');
    assert.deepEqual(data.sizes.map(size => size.name), ['9', '38', '40']);
    assert.deepEqual([data.colors.map(color => color.name), data.colors[0].colors, data.uppers.length, data.soles.length], [['Negro', 'Rojo'], [{ nombre: '', codigo: '#000000' }], 2, 1]);
    const toned = receiptGrid(groups, [{ ...variant('7', ['cR', 't38']), colorCodes: ['#ff0000', '#ffffff'] }], null);
    assert.deepEqual(toned.colors[0].colors.map(tone => tone.codigo), ['#ff0000', '#ffffff'], 'los tonos son los de la variante');
    const cell = (row, size) => grid.variantForCell(data.variants, grid.cellOptionIds(data.rows[row], data.sizes[size]));
    assert.equal(cell(0, 1).id, '1');
    assert.deepEqual(cell(0, 1).split, { sellable: 4, unlocated: 3, total: 9 });
    assert.equal(cell(0, 2), undefined, 'Negro, Cuero, 40 no existe: no se puede escribir');
    assert.deepEqual(data.repeated, ['SKU-9'], 'dos variantes iguales no comparten celda');
});

test('ECOMM-216: un producto sin suela o con una sola variante también tiene su tabla', () => {
    const simple = receiptGrid(groups, [variant('5', ['cN', 'uC', 't38'])], null);
    assert.deepEqual([simple.rows[0].sole.name, simple.soles], ['—', []]);
    assert.equal(grid.variantForCell(simple.variants, grid.cellOptionIds(simple.rows[0], simple.sizes[0])).id, '5');
    const single = receiptGrid([], [variant('6', [])], null);
    assert.deepEqual([single.rows.length, single.sizes.map(size => size.name)], [1, ['Única']]);
    assert.equal(grid.variantForCell(single.variants, grid.cellOptionIds(single.rows[0], single.sizes[0])).id, '6');
});

test('ECOMM-216: Catálogo y Bodega usan la misma tabla, y ningún ingreso pide percha', () => {
    for (const file of ['footwear-catalog/dashboard/components/editable-variant-matrix.tsx', 'warehouse/dashboard/workshop-receipt.tsx']) {
        const source = read(`plugins/${file}`);
        for (const part of ['<VariantGridFilterBar', '<VariantGridTable', '<VariantGridPager']) assert.ok(source.includes(part), `${file}: ${part}`);
        assert.doesNotMatch(source, /<ShelfPicker|con destino a/, file);
    }
    assert.match(read('migrations/1791781400000-drop-warehouse-receipt-destination.ts'), /DROP COLUMN "destinationShelfId"/);
});

const row = (variantId, level, column, codes, free = codes.length) => ({ variantId, sku: `S-${variantId}`, level, column, codes, free, product: null });
const rows = [row('1', 1, 1, ['a', 'b', 'c'], 2), row('1', 2, 5, ['d'], 2), row('2', 1, 1, ['e']), row('2', 1, null, ['f']), row('3', null, null, ['g'])];

test('ECOMM-216: el origen reúne las cajas del cuadro elegido, como las cuenta el dibujo', () => {
    const codes = place => plan.rowsAt(shelf, rows, place).flatMap(item => item.codes);
    assert.deepEqual(codes({ level: 1, column: 1 }), ['a', 'b', 'c', 'e']);
    assert.deepEqual(codes({ level: 2, column: null }), ['d'], 'un nivel sin columnas reúne todas las suyas');
    assert.deepEqual(codes({ level: null, column: null }), ['f', 'g'], 'sin nivel, o sin columna en un nivel que las tiene');
    assert.deepEqual([plan.placeOf(shelf, { level: 2, column: 5 }), plan.placeOf(shelf, { level: 1, column: null })], [{ level: 2, column: null }, { level: null, column: null }]);
});

test('ECOMM-216: la cantidad tiene tope: todas en la misma percha, solo las libres hacia otra', () => {
    const origin = plan.rowsAt(shelf, rows, { level: 1, column: 1 });
    assert.deepEqual(plan.moveLines(origin, false).map(line => line.limit), [3, 1]);
    const lines = plan.moveLines(origin, true);
    assert.deepEqual(lines.map(line => line.limit), [2, 1], 'una de las tres está reservada para un pedido');
    assert.deepEqual(plan.moveSelection(lines, { 1: '3' }, new Set()).invalid, ['1']);
    assert.deepEqual(plan.moveSelection(lines, { 1: '1,5', 2: '-1' }, new Set()).invalid, ['1', '2']);
    // Las escaneadas van primero; el resto, las más antiguas.
    assert.deepEqual(plan.moveSelection(lines, { 1: '2', 2: '1' }, new Set(['c'])), { codes: ['c', 'a', 'e'], invalid: [], unscanned: 1 });
    assert.equal(plan.moveSelection(plan.moveLines(origin, false), { 1: '3' }, new Set()).unscanned, 0, 'si se llevan todas, no importa cuál se toma');
    const pending = plan.movePending(origin, ['c', 'a', 'e'], { level: 2, column: null });
    assert.deepEqual([pending.leaving.map(item => item.leaving), pending.adding], [[2, 1], [{ level: 2, column: null, adding: 3, leaving: 0 }]]);
    assert.equal(cellOf([{ level: 1, column: 1, pairs: 4, relocation: 0 }], [...pending.leaving, ...pending.adding], 1, 1).pairs, 1);
});

test('ECOMM-216: el motivo del traslado sale de una lista y «Otro» se escribe', () => {
    assert.equal(reasons.moveReasonText('FALTA_ESPACIO', 'ignorado'), 'Falta de espacio en la percha');
    assert.equal(reasons.moveReasonText('OTRO', '  Pintan la percha '), 'Pintan la percha');
    assert.throws(() => reasons.moveReasonText('OTRO', ' x '), /de 4 a 200/);
    assert.throws(() => reasons.moveReasonText('', null), /Elige el motivo/);
    assert.equal(reasons.MOVE_REASONS.at(-1), 'OTRO');
    const source = read('plugins/warehouse/dashboard/move-boxes.tsx');
    assert.match(source, /reason === 'OTRO' && <label/);
    const handler = name => Reflect.getMetadata('__permissions__', WarehouseMoveResolver.prototype[name]);
    for (const name of ['warehouseMovableStock', 'moveWarehouseBoxes']) assert.deepEqual(handler(name), ['ReadProduct'], name);
});
