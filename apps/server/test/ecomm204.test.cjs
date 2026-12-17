const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const option = (id, name = id) => ({ id, name });

test('ECOMM-204: filtros de opción múltiple', () => {
    const rows = grid.gridRows([option('rojo'), option('azul'), option('negro')], [option('cuero'), option('lona')], [option('pu')]);
    const sizes = ['38', '39'].map(size => option(`t${size}`, size));
    let view = grid.filterGrid(rows, sizes, [], { ...grid.NO_FILTERS, colors: ['rojo', 'negro'] });
    assert.deepEqual([...new Set(view.rows.map(row => row.color.id))], ['rojo', 'negro']);
    view = grid.filterGrid(rows, sizes, [], { ...grid.NO_FILTERS, colors: ['rojo', 'negro'], uppers: ['lona'] });
    assert.deepEqual(view.rows.map(row => row.key), ['rojo|lona|pu', 'negro|lona|pu']);
    assert.equal(grid.activeFilters({ ...grid.NO_FILTERS, colors: ['rojo', 'negro'], uppers: ['lona'] }), 2, 'cuenta filtros, no opciones');
    assert.equal(grid.activeFilters(grid.NO_FILTERS), 0);
});

test('ECOMM-204: «Sin existencias» deja solo las tallas en 0', () => {
    const rows = grid.gridRows([option('azul')], [option('cuero')], [option('pu'), option('tr')]);
    const sizes = ['36', '37', '38'].map(size => option(`t${size}`, size));
    const variants = [
        { id: 'v1', optionIds: ['azul', 't36', 'cuero', 'pu'], stock: 2 },
        { id: 'v2', optionIds: ['azul', 't36', 'cuero', 'tr'], stock: 5 },
        { id: 'v3', optionIds: ['azul', 't37', 'cuero', 'pu'], stock: 0 },
        { id: 'v4', optionIds: ['azul', 't38', 'cuero', 'pu'], stock: 1 },
        { id: 'v5', optionIds: ['azul', 't38', 'cuero', 'tr'], stock: 3 },
    ];
    const view = grid.filterGrid(rows, sizes, variants, { ...grid.NO_FILTERS, withoutStock: true });
    assert.deepEqual(view.sizes.map(size => size.name), ['37'], 'la 36 y la 38 tienen pares en todas las filas');
    assert.equal(view.rows.length, 2, 'la 37 de tr no tiene variante: cuenta como 0');
    assert.equal(view.withStock(rows[0], sizes[0]), true);
    const all = grid.filterGrid(rows, sizes, variants, grid.NO_FILTERS);
    assert.equal(all.sizes.length, 3);
    assert.equal(all.withStock(rows[0], sizes[0]), false, 'sin el filtro ninguna celda se vacía');
});

test('ECOMM-204: hasta dos columnas fijas, en el orden de la tabla', () => {
    assert.deepEqual(grid.normalizePinned(['sole', 'color']), ['color', 'sole']);
    assert.deepEqual(grid.normalizePinned(['color', 'upper', 'sole']), ['color', 'upper'], 'máximo dos');
    assert.deepEqual(grid.normalizePinned('upper'), ['upper'], 'valor único guardado por ECOMM-203');
    assert.deepEqual(grid.normalizePinned('none'), []);
    assert.deepEqual(grid.normalizePinned(['otra', 'color', 'color']), ['color']);
    assert.deepEqual(grid.normalizePinned(null), []);
    assert.deepEqual(grid.pinnedOffsets(['color', 'sole'], { color: 180, upper: 120, sole: 100 }), { color: 0, sole: 180 }, 'la capellada no fija no suma');
    assert.deepEqual(grid.pinnedOffsets(['upper'], { color: 180, upper: 120 }), { upper: 0 });
});

test('ECOMM-204: modal de combinaciones, filtros múltiples, columnas fijas y selección por fila', () => {
    // ECOMM-216: la tabla y los filtros están en el componente que comparte con «Ingreso del taller».
    const matrix = read('plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx') + read('plugins/shared/dashboard/variant-grid-table.tsx');
    // Modal y cuatro columnas iguales con sus opciones en lista.
    assert.match(matrix, /<DialogTitle>\{title\}<\/DialogTitle>/);
    assert.match(matrix, /grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4/);
    for (const group of ["group('colors', 'Colores', colors)", "group('uppers', 'Capelladas', uppers)", "group('soles', 'Suelas', soles)", "group('ranges', 'Rangos de talla', ranges)"]) {
        assert.ok(matrix.includes(group), group);
    }
    assert.match(matrix, /option\.sizes && <span className="block text-xs text-muted-foreground">\{option\.sizes\}<\/span>/);
    assert.match(read('plugins/footwear-catalog/dashboard/components/create-footwear-variant.tsx'), /sizes: range\.from === range\.to \? `Talla \$\{range\.from\}` : `Tallas \$\{range\.from\} a \$\{range\.to\}`/);
    // Filtros y columna fija como listas de opción múltiple.
    assert.equal((matrix.match(/<MultiSelect label=/g) ?? []).length, 5);
    assert.match(matrix, /label="Columna fija"[\s\S]{0,200}max=\{MAX_PINNED\}/);
    assert.match(matrix, /saved == null \? \['color'\]/, 'Color fija por defecto');
    // «Subtotal» fija a la derecha en cabecera, filas y pie.
    // ECOMM-206: `subtotalCell` es una función: el encabezado y el pie, también fijos en vertical, van en z-30.
    assert.equal((matrix.match(/\$\{subtotalCell\((true)?\)\}/g) ?? []).length, 3);
    assert.match(matrix, /const subtotalCell = \(edge = false\) => `sticky right-0 border-l bg-muted \$\{edge \? 'z-30' : 'z-10'\}`;/);
    // Casilla en cada fila: sin variantes se quitan de la tabla; con variantes se eliminan con confirmación.
    assert.doesNotMatch(matrix, /existingInRow > 0 && <input/);
    assert.match(matrix, /onClick=\{\(\) => void hideSelected\(\)\}/);
    assert.match(matrix, /chosenRows\(allRows, choice, sizes, gridVariants\)\.filter\(row => !excluded\.has\(row\.key\) \|\| rowVariants\(row\)\.length > 0\)/);
    assert.match(matrix, /className="inline-flex size-6 cursor-pointer/, 'objetivo de 24 px');
});
