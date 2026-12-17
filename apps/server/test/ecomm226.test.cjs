/* ECOMM-226: kardex por áreas, con número de movimiento, origen y destino, y tabla configurable. */
require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const movements = require('../src/plugins/warehouse/kardex-movements');
const table = require('../src/plugins/warehouse/dashboard/kardex-table');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const read = file => readFileSync(join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-226: cada tipo de movimiento tiene un área y las operaciones que registra Bodega están catalogadas', () => {
    const areas = Object.fromEntries(movements.KARDEX_KINDS.map(kind => [kind.key, kind.area]));
    assert.deepEqual([areas.RECEPCION, areas.DEVOLUCION, areas.CANCELLATION, areas.SALE, areas.CAMBIO_SALIDA], ['ENTRADA', 'ENTRADA', 'ENTRADA', 'SALIDA', 'SALIDA']);
    assert.deepEqual([areas.AJUSTE, areas.PAR_ANULADO, areas.PAR_PERDIDO, areas.PAR_ENCONTRADO, areas.ADJUSTMENT], Array(5).fill('AJUSTE'));
    assert.deepEqual([areas.TRASLADO_SALIDA, areas.TRASLADO_ENTRADA, areas.RESERVA_TEMPORAL, areas.ALLOCATION, areas.RELEASE], Array(5).fill('INTERNO'));
    // Toda operación que el código anota en el kardex tiene su tipo (sin el literal de una condición, como `state === 'PERDIDO' ?`).
    const code = ['warehouse/services/warehouse.service.ts', 'warehouse/services/warehouse-control.service.ts', 'warehouse/services/warehouse-reception.service.ts'].map(read).join('\n');
    const recorded = new Set([...code.matchAll(/\.record\(ctx, movement\.id, ([^,]+),/g)].flatMap(match => [...match[1].matchAll(/'([A-Z_]+)'(?!\s*\?)/g)].map(item => item[1])));
    recorded.add('RESERVA_TEMPORAL');
    for (const key of recorded) assert.notEqual(movements.kardexKind(key).description, 'Movimiento sin catalogar.', key);
    assert.equal(movements.kardexKind('NUEVO').area, 'AJUSTE');
    assert.match(movements.kardexAreaSql('k'), /^CASE k WHEN 'RECEPCION' THEN 'ENTRADA' .* ELSE 'AJUSTE' END$/);
});

test('ECOMM-226: origen y destino de cada movimiento', () => {
    const route = (kind, extra = {}) => movements.kardexRoute({ kind, quantity: 1, locationCode: 'P-A01', ...extra });
    assert.deepEqual(route('RECEPCION', { locationCode: 'Recepción', receiptName: 'Orden n.º 126' }), { origin: 'Taller · Orden n.º 126', destination: 'Recepción' });
    assert.deepEqual(route('TRASLADO_SALIDA', { quantity: -1, locationCode: 'Recepción', counterpartCode: 'P-A03' }), { origin: 'Recepción', destination: 'P-A03' });
    assert.deepEqual(route('TRASLADO_ENTRADA', { counterpartCode: 'Recepción' }), { origin: 'Recepción', destination: 'P-A01' });
    assert.deepEqual(route('SALE', { quantity: -1, orderCode: 'ABC' }), { origin: 'P-A01', destination: 'Cliente · pedido ABC' });
    assert.deepEqual(route('ALLOCATION', { orderCode: 'ABC' }), { origin: 'P-A01', destination: 'Pedido ABC (reservado)' });
    assert.deepEqual(route('RELEASE', { orderCode: 'ABC' }), { origin: 'Pedido ABC (reservado)', destination: 'P-A01' });
    assert.deepEqual(route('AJUSTE', { quantity: -1 }), { origin: 'P-A01', destination: 'Baja' });
    assert.deepEqual(route('CAMBIO_SALIDA', { quantity: -1 }), { origin: 'P-A01', destination: 'Cliente (cambio)' });
    assert.deepEqual(route('ADJUSTMENT', { quantity: 4 }), { origin: 'Ajuste', destination: 'P-A01' });
    assert.deepEqual(route('TRASLADO_ENTRADA'), { origin: '—', destination: 'P-A01' }, 'sin la otra parte, una raya');
    assert.equal(movements.placeName('RECEPCION'), 'Recepción');
    assert.equal(movements.placeName('P-A01'), 'P-A01');
});

test('ECOMM-226: columnas visibles, fijas y páginas', () => {
    assert.equal(table.normalizeColumns(undefined).length, 12);
    assert.deepEqual(table.normalizeColumns(['reason', 'x', 'sequence']), ['sequence', 'reason'], 'en el orden de la tabla y sin claves desconocidas');
    assert.equal(table.normalizeColumns([]).length, 12, 'nunca ninguna');
    assert.deepEqual(table.normalizePinned(undefined, ['sequence', 'date']), ['sequence']);
    assert.deepEqual(table.normalizePinned(['product', 'kind', 'date'], table.normalizeColumns(undefined)), ['date', 'kind'], 'hasta dos');
    assert.deepEqual(table.normalizePinned(['quantity', 'date'], ['date', 'quantity']), ['date'], 'solo las que se pueden fijar');
    assert.deepEqual(table.normalizePinned(['date'], ['sequence']), [], 'una columna oculta no queda fija');
    assert.deepEqual(table.displayColumns(['sequence', 'date', 'product', 'quantity'], ['product']), ['product', 'sequence', 'date', 'quantity']);
    assert.deepEqual(table.stickyOffsets(['sequence', 'date'], { sequence: 60, date: 150 }), { sequence: 0, date: 60 });
    assert.deepEqual(table.kardexPage(50, 25, 309), { page: 2, pages: 13, from: 51, to: 75 });
    assert.deepEqual(table.kardexPage(0, 25, 0), { page: 0, pages: 1, from: 0, to: 0 });
    assert.equal(table.normalizeKardexPageSize('50'), 50);
    assert.equal(table.normalizeKardexPageSize(30), 25);
});

test('ECOMM-226: la consulta numera, cuenta por área y filtra por área y tipo', async () => {
    let sql = ''; let params = [];
    const fake = { actor: async () => ({ channel: { id: 23 } }), connection: { getRepository: () => ({ query: async (s, p) => { sql = s; params = p; return [{ totalItems: 0, areaCounts: { ENTRADA: 3 }, id: null }]; } }) } };
    const empty = await WarehouseService.prototype.kardex.call(fake, {}, { area: 'ENTRADA', kind: 'RECEPCION', take: 500 });
    assert.deepEqual(empty, { totalItems: 0, areaCounts: [{ area: 'ENTRADA', count: 3 }, { area: 'SALIDA', count: 0 }, { area: 'AJUSTE', count: 0 }, { area: 'INTERNO', count: 0 }], items: [] }, 'una pestaña vacía conserva los conteos');
    assert.match(sql, /ROW_NUMBER\(\) OVER \(ORDER BY movement\."createdAt", movement\."id"\) AS sequence/);
    assert.match(sql, /COALESCE\(note\."operation", m\."type"\) = \$2/);
    assert.match(sql, /base\."area" = \$3/);
    assert.deepEqual(params, [23, 'RECEPCION', 'ENTRADA', 100, 0], 'take se limita a 100');
    await WarehouseService.prototype.kardex.call(fake, {}, { area: 'OTRA' });
    assert.doesNotMatch(sql, /base\."area" = \$/, 'un área desconocida no filtra');
    assert.match(read('warehouse/api/warehouse.graphql.ts'), /input WarehouseKardexFilter \{[^}]*kind: String area: String/);
});

test('ECOMM-226: la vista tiene las cuatro pestañas, la guía de tipos, columnas configurables y paginación', () => {
    const view = read('warehouse/dashboard/kardex-view.tsx');
    assert.deepEqual([...view.matchAll(/\{ id: '?(\w*)'?[^}]*label: '(\w+)' \}/g)].map(match => match[2]).slice(0, 4), ['General', 'Entradas', 'Salidas', 'Ajustes']);
    assert.match(view, /<KardexKindsGuide \/>/);
    assert.match(view, /<MultiSelect label="Columnas"/);
    assert.match(view, /<MultiSelect label="Columnas fijas".* max=\{MAX_PINNED\}/);
    assert.match(view, /KARDEX_PAGE_SIZES\.map/);
    assert.match(view, /\{moreRight && <div aria-hidden="true"[^>]*data-kardex-more>/, 'señal visible de columnas a la derecha');
    for (const label of ['Primera página', 'Última página']) assert.ok(view.includes(`aria-label="${label}"`), label);
});
