const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const grid = require('../src/plugins/shared/variant-grid');
const { heldVariantsMessage } = require('../src/plugins/footwear-catalog/services/variant-removal.subscriber');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

const all = { colors: ['c1', 'c2', 'c3'], uppers: ['u1', 'u2'], soles: ['s1'], ranges: ['r1', 'r2'] };

test('ECOMM-220: la elección guardada distingue «todas» de una lista', () => {
    assert.deepEqual(grid.savedFromChoice(all, all, []), { colors: null, uppers: null, soles: null, ranges: null, excluded: [] });
    const some = grid.savedFromChoice({ colors: ['c3', 'c1'], uppers: ['u1', 'u2'], soles: ['s1'], ranges: [] }, all, new Set(['b', 'a']));
    assert.deepEqual(some, { colors: ['c1', 'c3'], uppers: null, soles: null, ranges: null, excluded: ['a', 'b'] });
    const grown = { ...all, colors: [...all.colors, 'c4'], uppers: [...all.uppers, 'u3'] };
    const choice = grid.choiceFromSaved(some, grown);
    assert.deepEqual(choice.colors, ['c1', 'c3'], 'un color nuevo no entra si el almacén eligió una lista');
    assert.deepEqual(choice.uppers, ['u1', 'u2', 'u3'], 'una capellada nueva entra si estaban todas');
});

test('ECOMM-220: una opción que salió de la ficha sale de la elección, y sin opciones se vuelve a elegir', () => {
    const saved = { colors: ['c1', 'borrado'], uppers: null, soles: null, ranges: null, excluded: [] };
    assert.deepEqual(grid.choiceFromSaved(saved, all).colors, ['c1']);
    assert.equal(grid.choiceFromSaved({ ...saved, colors: ['borrado'] }, all), null);
});

test('ECOMM-220: sin cambios no se vuelve a guardar', () => {
    const saved = grid.savedFromChoice(all, all, []);
    assert.equal(grid.sameSavedChoice(saved, grid.savedFromChoice(all, all, [])), true);
    assert.equal(grid.sameSavedChoice(null, saved), false, 'la primera vez se guarda aunque estén todas');
    assert.equal(grid.sameSavedChoice(saved, grid.savedFromChoice({ ...all, colors: ['c1'] }, all, [])), false);
    assert.equal(grid.sameSavedChoice({ ...saved, excluded: ['b', 'a'] }, { ...saved, excluded: ['a', 'b'] }), true);
    assert.equal(grid.sameSavedChoice({ ...saved, excluded: ['a'] }, saved), false, 'las filas quitadas vuelven al guardar');
});

test('ECOMM-220: las opciones con pares no se desmarcan, y el resumen cuenta lo ingresado', () => {
    const option = id => ({ id, name: id });
    const rows = grid.gridRows([option('c1'), option('c2')], [option('u1')], [option('s1')]);
    const sizes = [{ id: 't35', name: '35' }, { id: 't40', name: '40' }];
    const variants = [
        { id: 'v1', optionIds: ['c1', 't35', 'u1', 's1'], stock: 0, incoming: 3, held: true },
        { id: 'v2', optionIds: ['c2', 't40', 'u1', 's1'], stock: 0, incoming: 0, held: false },
    ];
    const held = grid.heldOptions(rows, sizes, variants, size => size === '35' ? ['r1'] : ['r2']);
    assert.deepEqual([...held.colors], ['c1']);
    assert.deepEqual([...held.ranges], ['r1']);
    const summary = grid.gridSummary(rows, sizes, variants, {});
    assert.equal(summary.pairsIncoming, 3);
    assert.deepEqual(summary.byColor.map(item => [item.color, item.pairsIncoming, item.pairsInStock]), [['c1', 3, 0], ['c2', 0, 0]]);
});

test('ECOMM-220: el servidor explica qué variantes tienen pares', () => {
    assert.match(heldVariantsMessage([{ sku: 'A', pairs: 1 }]), /No se puede eliminar una variante .*: A \(1 par\)\./);
    assert.match(heldVariantsMessage(['A', 'B', 'C', 'D'].map(sku => ({ sku, pairs: 2 }))), /eliminar 4 variantes .*A \(2 pares\), B \(2 pares\), C \(2 pares\) y 1 más\./);
    const subscriber = read('footwear-catalog/services/variant-removal.subscriber.ts');
    assert.match(subscriber, /registerBlockingEventHandler/);
    assert.match(subscriber, /p\."deletedAt" IS NULL/, 'eliminar el producto entero no pasa por esta regla');
});

test('ECOMM-220: iconos en los filtros, textos a todo el ancho y columna «Ingresado»', () => {
    const table = read('shared/dashboard/variant-grid-table.tsx');
    for (const [label, icon] of [['Rango de talla', 'Ruler'], ['Color', 'Palette'], ['Capellada', 'Layers'], ['Suela', 'Footprints'], ['Columna fija', 'Pin']]) assert.ok(table.includes(`label="${label}" icon={<${icon} `), label);
    const matrix = read('footwear-catalog/dashboard/components/editable-variant-matrix.tsx');
    assert.doesNotMatch(matrix, /max-w-prose/);
    const heads = [...matrix.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map(match => match[1]);
    assert.deepEqual(heads, ['Color', 'Variantes', 'En percha', 'Ingresado', 'A ingresar']);
});
