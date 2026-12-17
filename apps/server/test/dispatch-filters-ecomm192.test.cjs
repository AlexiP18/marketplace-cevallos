const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { EMPTY_FILTERS, activeFilterCount, customerOptions, dateTexts, filterOrders, hasFilters, inDateRange, localDay, matchesQuery, statusOptions } = require('../src/plugins/warehouse/dashboard/order-filters');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/dashboard', file), 'utf8');
const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).toISOString();
const now = new Date(2026, 11, 6, 15);
const order = (code, customer, email, date, status, lines = [{ name: 'San Valentín Negro 38', sku: 'SV-N-38' }]) => ({ code, customer, email, phone: '0991234567', lines, date, status });
const orders = [
    order('F59EW3K7', 'Joel Peñaloza', 'joel@cliente.ec', at(2026, 12, 6), 'Comprobante por revisar'),
    order('A1B2C3D4', 'Ana Ruiz', 'ana@cliente.ec', at(2026, 12, 2), 'Sin comprobante', [{ name: 'Bota Andina Café 40', sku: 'BA-C-40' }]),
    order('Z9Y8X7W6', 'Ana Ruiz', 'ana.r@otro.ec', at(2026, 11, 1), 'Comprobante aprobado'),
];
const fields = { dateOf: item => item.date, statusOf: item => item.status };
const codes = filters => filterOrders(orders, { ...EMPTY_FILTERS, ...filters }, fields, now).map(item => item.code);

test('ECOMM-192: el buscador encuentra por cliente, código, producto o fecha, sin tildes ni mayúsculas', () => {
    assert.deepEqual(codes({ query: 'penaloza' }), ['F59EW3K7']);
    assert.deepEqual(codes({ query: 'f59e' }), ['F59EW3K7']);
    assert.deepEqual(codes({ query: 'bota cafe' }), ['A1B2C3D4'], 'cada palabra debe aparecer');
    assert.deepEqual(codes({ query: '06/12/2026' }), ['F59EW3K7']);
    assert.deepEqual(codes({ query: '2/12/2026' }), ['A1B2C3D4']);
    assert.deepEqual(codes({ query: 'noviembre' }), ['Z9Y8X7W6']);
    assert.deepEqual(codes({ query: 'ana@cliente' }), ['A1B2C3D4']);
    assert.deepEqual(codes({ query: '   ' }), ['F59EW3K7', 'A1B2C3D4', 'Z9Y8X7W6']);
    assert.equal(matchesQuery(orders[0], undefined, 'diciembre'), false, 'sin fecha no coincide por fecha');
    assert.equal(localDay('no es fecha'), '');
    assert.ok(dateTexts(at(2026, 12, 6)).includes('2026-12-06'));
});

test('ECOMM-192: filtros por fecha, cliente y estado', () => {
    assert.deepEqual(codes({ date: 'today' }), ['F59EW3K7']);
    assert.deepEqual(codes({ date: 'week' }), ['F59EW3K7', 'A1B2C3D4']);
    assert.deepEqual(codes({ date: 'month' }), ['F59EW3K7', 'A1B2C3D4']);
    assert.deepEqual(codes({ date: 'range', from: '2026-11-01', to: '2026-12-02' }), ['A1B2C3D4', 'Z9Y8X7W6'], 'incluye ambos extremos');
    assert.deepEqual(codes({ date: 'range', from: '2026-12-03' }), ['F59EW3K7']);
    assert.equal(inDateRange(undefined, { date: 'today', from: '', to: '' }, now), false);
    assert.deepEqual(codes({ customer: 'ana@cliente.ec' }), ['A1B2C3D4'], 'dos clientes con el mismo nombre se distinguen por el correo');
    assert.deepEqual(codes({ status: 'Comprobante aprobado' }), ['Z9Y8X7W6']);
    assert.deepEqual(codes({ query: 'ana', date: 'week' }), ['A1B2C3D4'], 'los filtros se combinan');
    assert.deepEqual(customerOptions(orders).map(option => option.label), ['Ana Ruiz · ana.r@otro.ec', 'Ana Ruiz · ana@cliente.ec', 'Joel Peñaloza']);
    assert.deepEqual(statusOptions(orders, fields.statusOf), ['Comprobante aprobado', 'Comprobante por revisar', 'Sin comprobante']);
    assert.equal(activeFilterCount({ ...EMPTY_FILTERS, query: 'x' }), 0, 'el buscador no cuenta como filtro');
    assert.equal(activeFilterCount({ ...EMPTY_FILTERS, date: 'week', customer: 'a' }), 2);
    assert.equal(hasFilters({ ...EMPTY_FILTERS, query: 'x' }), true);
});

test('ECOMM-192: las cinco listas de Pagos y despacho tienen buscador y filtros', () => {
    const page = read('dispatch-page.tsx');
    assert.equal((page.match(/<OrderFiltersBar /g) ?? []).length, 2, 'revisión de pagos y despacho');
    assert.match(page, /const list = useMemo\(\(\) => filterOrders\(tabList, filters, REVIEW_FIELDS\), \[tabList, filters\]\);/);
    assert.match(page, /const list = useMemo\(\(\) => filterOrders\(tabList, filters, fields\), \[tabList, filters, fields\]\);/);
    assert.match(page, /READY: \{ dateOf: order => order\.placedAt, statusOf: readyStatus, statusLabel: 'Alistamiento'/);
    assert.match(page, /SHIPPED: \{ dateOf: order => order\.operation\.delivery\?\.date \?\? order\.placedAt, statusOf: order => order\.operation\.delivery\?\.carrier \?\? '', statusLabel: 'Transportista'/);
    assert.equal((page.match(/setFilters\(EMPTY_FILTERS\); \} \}, \[focus\?\.id, focus\?\.tab\]\);/g) ?? []).length, 2, 'un aviso que lleva a un pedido limpia los filtros');
    assert.match(page, /\{tabList\.length \? NO_MATCH : tab === 'PENDING'/);
    assert.equal((page.match(/const order = list\.find\(item => item\.id === selected\) \?\? tabList\.find\(item => item\.id === selected\) \?\? list\[0\];/g) ?? []).length, 2, 'el pedido elegido sigue a la vista aunque los filtros lo oculten');
    const bar = read('order-filters-bar.tsx');
    assert.match(bar, /<input type="search"/);
    assert.match(bar, /aria-expanded=\{open\} aria-controls=\{`\$\{id\}-filters`\}/);
    assert.match(bar, /hidden=\{!open\}/);
    assert.match(bar, /onClick=\{\(\) => onChange\(EMPTY_FILTERS\)\}/);
});
