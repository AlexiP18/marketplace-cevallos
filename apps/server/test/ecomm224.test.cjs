/* ECOMM-224: modal de la percha con pestañas, buscador de productos, filtros por producto, rangos y varias opciones. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
require('ts-node/register/transpile-only');
const filters = require('../src/plugins/warehouse/dashboard/shelf-product-filters');
const read = file => readFileSync(join(__dirname, '../src/plugins', file), 'utf8');

const ranges = [{ value: 'nino', label: 'Niño', from: 27, to: 32 }, { value: 'adulto', label: 'Adulto', from: 33, to: 44 }];
const box = (productId, name, talla, color, extra = {}) => ({
    variantId: `${productId}-${talla}-${color}`, sku: `${name}-${talla}-${color}`, variantName: '', level: 1, column: 1, pairs: 1, picked: 0, relocation: 0,
    product: { productId, productName: name, productCode: `${name.slice(0, 2).toUpperCase()}-01`, variantName: '', attributes: { talla, color, capellada: 'Lona', suela: 'Caucho' }, colorCodes: color === 'Rojo' ? ['#cc0000'] : [], featuredAsset: null },
    ...extra,
});
const rows = [box('1', 'Samba', '30', 'Rojo'), box('1', 'Samba', '31', 'Azul', { pairs: 2 }), box('2', 'Cumbia', '40', 'Negro', { level: 2 }), box('2', 'Cumbia', '42', 'Blanco')];

test('ECOMM-224: el buscador ofrece los productos del lugar, con sus cajas, y busca sin tildes', () => {
    const choices = filters.shelfProductChoices(rows);
    assert.deepEqual(choices.map(item => [item.id, item.name, item.code, item.boxes]), [['2', 'Cumbia', 'CU-01', 2], ['1', 'Samba', 'SA-01', 3]]);
    assert.ok(filters.productChoiceMatches(choices[1], 'sa-01'));
    assert.ok(filters.productChoiceMatches({ ...choices[1], name: 'Sandalia Básica' }, 'basica'));
    assert.ok(!filters.productChoiceMatches(choices[0], 'samba'));
});

test('ECOMM-224: número, color, capellada y suela ofrecen lo que tiene el producto elegido', () => {
    const all = filters.shelfFilterOptions(rows, '', ranges);
    assert.deepEqual(all.colors.map(item => item.id), ['Azul', 'Blanco', 'Negro', 'Rojo']);
    assert.deepEqual(all.sizes.map(item => item.id), ['nino', 'adulto']);
    const samba = filters.shelfFilterOptions(rows, '1', ranges);
    assert.deepEqual(samba.colors.map(item => item.id), ['Azul', 'Rojo']);
    assert.deepEqual(samba.sizes.map(item => [item.id, item.hint]), [['nino', 'Números 27 a 32']], 'solo el rango que tiene el producto');
    assert.equal(samba.byRange, true);
    assert.deepEqual(samba.colors.find(item => item.id === 'Rojo').colors, [{ nombre: 'Rojo', codigo: '#cc0000' }], 'el color lleva su muestra');
    // Sin rangos del taller, el número se elige talla por talla.
    assert.deepEqual(filters.shelfFilterOptions(rows, '2').sizes.map(item => item.id), ['40', '42']);
});

test('ECOMM-224: varios colores, rangos de número y cambio de producto', () => {
    const run = change => filters.filterShelfProducts(rows, { ...filters.NO_SHELF_FILTERS, ...change }, ranges).map(item => item.sku);
    assert.deepEqual(run({ colors: ['Rojo', 'Negro'] }), ['Samba-30-Rojo', 'Cumbia-40-Negro']);
    assert.deepEqual(run({ sizes: ['adulto'] }), ['Cumbia-40-Negro', 'Cumbia-42-Blanco']);
    assert.deepEqual(run({ productId: '1', sizes: ['nino'], colors: ['Azul'] }), ['Samba-31-Azul']);
    assert.deepEqual(run({ sizes: ['42'] }), ['Cumbia-42-Blanco'], 'sin rangos elegidos, la talla exacta');
    const next = filters.withProduct({ ...filters.NO_SHELF_FILTERS, productId: '1', colors: ['Rojo'], sizes: ['nino'], level: '1' }, '2');
    assert.deepEqual(next, { ...filters.NO_SHELF_FILTERS, productId: '2', level: '1' }, 'los valores del otro producto se vacían');
    assert.equal(filters.activeShelfFilters(next), 2);
});

test('ECOMM-224: pestañas, tabla con una columna por característica y la tabla al día al guardar', () => {
    const dialog = read('warehouse/dashboard/shelf-detail-dialog.tsx');
    assert.match(dialog, /<TabsTrigger value="pending"[^>]*>Por guardar \(/);
    assert.match(dialog, /<TabsTrigger value="saved"[^>]*>Ya guardadas \(/);
    assert.match(dialog, /if \(waitingBoxes > seenBoxes\.current\) setTab\('pending'\)/, 'leer una caja abre «Por guardar»');
    assert.match(dialog, /if \(queue\.rounds\) setTab\('saved'\)/, 'terminar de guardar abre «Ya guardadas»');
    assert.match(dialog, /picked\?\.level !== position\.level \|\| picked\?\.column !== position\.column\) setFilters\(NO_SHELF_FILTERS\)/);
    assert.match(dialog, /\(all\.length > 1 \|\| activeShelfFilters\(applied\) > 0\) && <ShelfProductFilterBar/, 'con un filtro puesto, la barra no desaparece');
    const table = read('warehouse/dashboard/shelf-product-table.tsx');
    const headers = [...table.matchAll(/<th scope="col"[^>]*>([^<{]+)<\/th>/g)].map(match => match[1]);
    assert.deepEqual(headers, ['Producto', 'Color', 'Capellada', 'Suela', 'Número', 'Posición', 'Cajas']);
    assert.match(table, /Recién guardada/);
    assert.match(table, /<ColorDots codes=\{product\.colorCodes\} \/>/);
    const save = read('warehouse/dashboard/placement-save.tsx');
    assert.ok(save.indexOf('client.cancelQueries') > 0 && save.indexOf('client.cancelQueries') < save.indexOf('api.mutate(placePairMutation'), 'cancela las consultas en curso antes de guardar');
    assert.match(read('shared/dashboard/variant-grid-table.tsx'), /^export function MultiSelect/m);
    const bar = read('warehouse/dashboard/shelf-product-filter-bar.tsx');
    assert.equal((bar.match(/<MultiSelect /g) ?? []).length, 4);
    assert.match(bar, /aria-label="Ver todos los productos"/);
});
