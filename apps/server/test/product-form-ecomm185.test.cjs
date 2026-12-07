const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { sortPriceRows } = require('../src/plugins/footwear-catalog/dashboard/components/price-sort');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-185: las columnas de precios estimados ordenan de menor a mayor y al reves', () => {
    const rows = [{ label: 'a', prices: [30, 5] }, { label: 'b', prices: [10, 9] }, { label: 'c', prices: [20, 1] }];
    assert.deepEqual(sortPriceRows(rows, 0, 'asc').map(r => r.label), ['b', 'c', 'a']);
    assert.deepEqual(sortPriceRows(rows, 0, 'desc').map(r => r.label), ['a', 'c', 'b']);
    assert.deepEqual(sortPriceRows(rows, 1, 'asc').map(r => r.label), ['c', 'a', 'b']);
    assert.equal(sortPriceRows(rows, undefined, undefined), rows, 'sin orden elegido, como se armaron');
    const pricing = read('footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.match(pricing, /aria-sort=\{direction === 'asc' \? 'ascending'/);
    // Extras: las columnas pueden encogerse (antes los campos se salían por la derecha). ECOMM-187: 11rem por el contador.
    assert.match(pricing, /grid-cols-\[minmax\(0,1fr\)_minmax\(0,11rem\)_auto\]/);
});

test('ECOMM-185: Clasificacion, Colores y Precios son bloques propios de la ficha del producto', () => {
    const index = read('footwear-catalog/dashboard/index.tsx');
    const ids = [...index.matchAll(/id: '(product-[a-z-]+)',\s*title: '([^']+)',\s*location: \{ pageId: 'product-detail', column: '(\w+)', position: \{ blockId: '([\w-]+)'/g)].map(m => m.slice(1).join('|'));
    // ECOMM-187: Clasificación ocupa el lugar de «Valores de faceta» y las fotos tienen su propio bloque.
    // ECOMM-195: Precios pasa a ancho completo (al final de la ficha, por catalog-fields.css).
    // ECOMM-198: Fotos pasa a la columna principal, debajo de Combinaciones de color.
    assert.deepEqual(ids, ['product-classification|Clasificación|side|facet-values', 'product-color-combinations|Combinaciones de color|main|main-form', 'product-footwear-assets|Fotos|main|main-form', 'product-pricing|Precios|full|main-form']);
    const fields = read('footwear-catalog/catalog-custom-fields.ts');
    for (const name of ['combinacionesColores', 'precioBase']) assert.match(fields, new RegExp(`name: '${name}'[\\s\\S]{0,200}?ui: \\{ component: 'hidden-dashboard-field' \\}`), name);
    const colors = read('footwear-catalog/dashboard/components/product-color-combinations-input.tsx');
    assert.match(colors, /Color \{index \+ 1\}/, 'pestañas «Color 1», «Color 2»…');
    assert.doesNotMatch(colors, / required=\{/, 'sin required nativo: una pestaña oculta bloquearía el envío sin aviso');
    const classification = read('footwear-catalog/dashboard/components/product-classification-block.tsx');
    assert.match(classification, /form\.resetField\('enabled', \{ defaultValue: true \}\)/, 'producto nuevo habilitado');
});

test('ECOMM-185: celdas ocultas, Codigo alineado, modales dentro de la pantalla y variantes al guardar', () => {
    assert.match(read('shared/dashboard/hidden-field.tsx'), /export function hideFieldCell/);
    assert.match(read('footwear-catalog/dashboard/components/product-code-input.tsx'), /<Field className="product-code-field">/);
    assert.match(read('footwear-catalog/dashboard/catalog-fields.css'), /align-items: start/);
    assert.match(read('multivendor/dashboard/responsive.css'), /\[data-slot="dialog-content"\] \{\s*max-height: calc\(100dvh - 2rem\);\s*overflow-y: auto;/);
    const matrix = read('footwear-catalog/dashboard/components/product-variant-matrix.tsx');
    assert.equal((matrix.match(/useRefreshAfterProductSave\(productId\)/g) ?? []).length, 2);
    assert.match(matrix, /\['footwear-color-options', productId\]/);
    // El diálogo de valores va en un portal: su envío no debe enviar el formulario del producto.
    assert.match(read('footwear-catalog/dashboard/components/workshop-vocabulary.tsx'), /event\.stopPropagation\(\);/);
});
