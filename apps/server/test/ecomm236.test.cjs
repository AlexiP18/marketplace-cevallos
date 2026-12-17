const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { areaContentBox, cellsSize, labelGrid } = require('../src/plugins/labeling/shared/area-box');
const size = require('../src/plugins/labeling/shared/barcode-size');
const layout = require('../src/plugins/labeling/dashboard/area-layout');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/labeling', file), 'utf8');
const cells = (fromColumn, toColumn, fromRow, toRow) => ({ fromColumn, toColumn, fromRow, toRow });
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} ≠ ${expected}`);

// Fórmula anterior a ECOMM-236: 12 × 8 celdas por densidad, estiradas a la etiqueta (4 px por unidad).
function legacyBox(widthMm, heightMm, grid, density, labelMargin) {
    const inset = labelMargin * 4;
    const cellWidth = (widthMm * 4 - inset * 2) / (12 * density);
    const cellHeight = (heightMm * 4 - inset * 2) / (8 * density);
    return { left: inset + grid.fromColumn * cellWidth, top: inset + grid.fromRow * cellHeight, width: (grid.toColumn - grid.fromColumn + 1) * cellWidth, height: (grid.toRow - grid.fromRow + 1) * cellHeight };
}

test('ECOMM-236: una plantilla guardada antes conserva su cuadrícula de 12 × 8 y se dibuja igual', () => {
    for (const [widthMm, heightMm, density, labelMargin] of [[70, 40, 1, 0], [70, 40, 2, 2], [100, 50, 3, 1.5], [57.5, 33, 4, 0.5]]) {
        const grid = labelGrid(widthMm, heightMm, { gridDensity: density, labelMargin });
        assert.equal(grid.columns, 12 * density);
        assert.equal(grid.rows, 8 * density);
        for (const area of [cells(0, 0, 0, 0), cells(3, 7, 2, 5), cells(12 * density - 2, 12 * density - 1, 8 * density - 1, 8 * density - 1)]) {
            const box = areaContentBox(area, 0, 0, grid);
            const before = legacyBox(widthMm, heightMm, area, density, labelMargin);
            close(box.borderLeft, before.left, 'izquierda');
            close(box.borderTop, before.top, 'arriba');
            close(box.borderWidth, before.width, 'ancho');
            close(box.borderHeight, before.height, 'alto');
        }
    }
});

test('ECOMM-236: agrandar la etiqueta agrega celdas y las áreas conservan su medida', () => {
    const cell = { gridDensity: 1, cellWidthMm: 5, cellHeightMm: 5 };
    const small = labelGrid(70, 40, cell);
    const large = labelGrid(100, 70, cell);
    assert.deepEqual([small.columns, small.rows], [14, 8]);
    assert.deepEqual([large.columns, large.rows], [20, 14]);
    const area = cells(2, 5, 1, 3);
    assert.deepEqual(cellsSize(area, small), cellsSize(area, large));
    assert.deepEqual(cellsSize(area, small), { width: 20, height: 15 });
    const before = areaContentBox(area, 0.5, 1, small);
    const after = areaContentBox(area, 0.5, 1, large);
    assert.equal(after.width, before.width);
    assert.equal(after.height, before.height);
    // Densidad fina: celdas de 2,5 y el doble de columnas y filas.
    const fine = labelGrid(70, 40, { ...cell, gridDensity: 2 });
    assert.deepEqual([fine.columns, fine.rows, fine.cellWidthMm], [28, 16, 2.5]);
});

test('ECOMM-236: lo que no llega a una celda queda repartido a los dos lados', () => {
    const grid = labelGrid(72, 43, { gridDensity: 1, labelMargin: 1, cellWidthMm: 5, cellHeightMm: 5 });
    assert.deepEqual([grid.columns, grid.rows], [14, 8]);
    close(grid.leftMm, 1 + 0, 'izquierda: 70 de contenido entran justo');
    close(grid.topMm, 1 + 0.5, 'arriba: sobra 1 de alto');
    const box = areaContentBox(cells(0, 0, 0, 0), 0, 0, grid);
    close(box.borderTop, 1.5 * 4, 'el área empieza después del sobrante');
});

test('ECOMM-236: la medida del código de barras usa la misma cuadrícula que el lienzo', () => {
    const object = grid => ({ data: { field: 'barcode', grid, marginMm: 0, paddingMm: 0, rotation: 0, contentScale: 100 } });
    const design = { gridDensity: 1, labelMargin: 0, cellWidthMm: 5, cellHeightMm: 5, objects: [object(cells(0, 7, 0, 3))] };
    const [small] = size.barcodeAreas(design, { widthMm: 70, heightMm: 40 });
    const [large] = size.barcodeAreas(design, { widthMm: 100, heightMm: 70 });
    close(small.widthShare * 70, 40, 'ancho en la etiqueta chica');
    close(large.widthShare * 100, 40, 'ancho en la grande: no se estira');
    close(large.heightShare * 70, 20, 'alto en la grande');
});

test('ECOMM-236: no se achica la etiqueta por debajo de las áreas ni con demasiadas celdas', () => {
    const cell = { gridDensity: 1, cellWidthMm: 5, cellHeightMm: 5 };
    const areas = [cells(0, 11, 0, 6)];
    const fits = layout.resizedGrid(areas, { widthMm: 60, heightMm: 35, labelMargin: 0 }, cell);
    assert.equal(fits.error, null);
    assert.deepEqual([fits.grid.columns, fits.grid.rows], [12, 7]);
    const tooSmall = layout.resizedGrid(areas, { widthMm: 50, heightMm: 30, labelMargin: 0 }, cell);
    assert.equal(tooSmall.grid, null);
    assert.match(tooSmall.error, /Las áreas ocupan hasta 60 × 35 unidades con este margen\. Muévelas o achícalas/);
    assert.match(layout.resizedGrid(areas, { widthMm: 60, heightMm: 35, labelMargin: 1 }, cell).error, /hasta 62 × 37 unidades/, 'el margen suma a la medida mínima');
    assert.match(layout.resizedGrid([], { widthMm: 10, heightMm: 30, labelMargin: 0 }, cell).error, /entre 20 × 15 y 200 × 287/);
    const crowded = layout.resizedGrid([], { widthMm: 200, heightMm: 287, labelMargin: 0 }, { ...cell, gridDensity: 2 });
    assert.match(crowded.error, /densidad Fina, esta medida tendría 9120 celdas/);
    assert.equal(layout.resizedGrid([], { widthMm: 200, heightMm: 287, labelMargin: 0 }, cell).error, null, '40 × 57 celdas en densidad normal');
});

test('ECOMM-236: el código de barras crece con la medida real de la celda', () => {
    const area = { ...cells(0, 1, 0, 1), rotation: 0, marginMm: 0, paddingMm: 0 };
    const label = { widthMm: 100, heightMm: 50 };
    const fixed = layout.readableBarcodeBounds(area, [], label, 20, 10, 0, { widthMm: 5, heightMm: 5 });
    const stretched = layout.readableBarcodeBounds(area, [], label, 20, 10, 0);
    assert.deepEqual(fixed, stretched, 'con celdas que llenan la etiqueta, el mismo resultado que antes');
    const centered = layout.readableBarcodeBounds(area, [], { widthMm: 103, heightMm: 52 }, 20, 10, 0, { widthMm: 5, heightMm: 5 });
    assert.ok(centered, 'cabe en la cuadrícula centrada');
});

test('ECOMM-236: tamaños predefinidos S a XXL y propiedades de la etiqueta', () => {
    assert.deepEqual(layout.LABEL_SIZE_PRESETS.map(preset => `${preset.key} ${preset.widthMm}×${preset.heightMm}`), ['S 40×25', 'M 50×30', 'L 70×40', 'XL 100×50', 'XXL 100×70']);
    for (const preset of layout.LABEL_SIZE_PRESETS) {
        assert.equal(layout.resizedGrid([], { ...preset, labelMargin: 0 }, { gridDensity: 1, cellWidthMm: 5, cellHeightMm: 5 }).error, null, preset.key);
    }
    const page = read('dashboard/labeling-page.tsx');
    assert.match(page, /role="group" aria-labelledby="label-size-presets"/);
    assert.match(page, /aria-pressed=\{active\}/, 'el tamaño actual queda marcado');
    assert.match(page, /onClick=\{\(\) => applyPreset\(preset\)\}/);
    assert.match(page, /onChange=\{event => typeSize\('width', event\.target\.value\)\} onBlur=\{commitSize\}/);
    assert.match(page, /onChange=\{event => typeSize\('height', event\.target\.value\)\} onBlur=\{commitSize\}/);
    assert.match(page, /onChange=\{event => changeMargin\(Number\(event\.target\.value\)\)\}/);
    assert.match(page, /\{sizeNotice && <p role="status"/);
    assert.match(page, /Al cambiar el ancho o el alto se agregan o quitan celdas; las áreas conservan su tamaño\./);
    assert.match(page, /\{Array\.from\(\{ length: grid\.columns \* grid\.rows \}/);
    assert.doesNotMatch(page, /COLUMNS \* gridDensity|ROWS \* gridDensity/);
    // El diseño guarda la celda: el renderizador y el servidor arman la misma cuadrícula.
    assert.match(read('dashboard/labeling-model.ts'), /cellWidthMm: layout\.baseWidthMm, cellHeightMm: layout\.baseHeightMm/);
    assert.match(read('shared/label-renderer.ts'), /const layout = labelGrid\(draft\.widthMm, draft\.heightMm, design\);/);
    // Una plantilla anterior conserva su celda al abrirla.
    assert.match(page, /const loadedGrid = labelGrid\(template\.widthMm, template\.heightMm, settings\);/);
    assert.match(page, /setCellWidthMm\(loadedGrid\.baseWidthMm\); setCellHeightMm\(loadedGrid\.baseHeightMm\);/);
});
