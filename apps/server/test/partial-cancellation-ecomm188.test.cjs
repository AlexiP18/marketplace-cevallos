const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const {takeFromBalances} = require('../src/plugins/warehouse/warehouse-stock-location-strategy');

const source = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/warehouse-stock-location-strategy.ts'), 'utf8');

// ECOMM-188: la integración aislada (partial-cancellation.integration.ts) cubre el caso real por la Admin API; aquí se
// fija que las tres operaciones partan del saldo neto de la línea y no de las asignaciones originales de Vendure.
test('liberación, venta y cancelación usan el saldo neto de cada percha', () => {
    assert.match(source, /async forRelease\([^)]*\) \{\s*return this\.fromBalances\([^)]*'held'\)/);
    assert.match(source, /async forSale\([^)]*\) \{\s*return this\.fromBalances\([^)]*'held'\)/);
    assert.match(source, /async forCancellation\([^)]*\) \{\s*return this\.fromBalances\([^)]*'sold'\)/);
    assert.match(source, /WHEN 'ALLOCATION' THEN quantity WHEN 'RELEASE' THEN -quantity WHEN 'SALE' THEN -abs\(quantity\)/);
    assert.match(source, /WHEN 'SALE' THEN abs\(quantity\) WHEN 'CANCELLATION' THEN -quantity/);
    assert.match(source, /HAVING sum\(\$\{net\}\) > 0 ORDER BY min\(id\)/);
});

test('takeFromBalances no toma más de lo que queda en cada percha', () => {
    // Pedido de 3 pares repartido 2 + 1, del que ya se liberó 1 par de la primera percha.
    assert.deepEqual(takeFromBalances([{location: 16, quantity: 1}, {location: 17, quantity: 1}], 2), [{location: 16, quantity: 1}, {location: 17, quantity: 1}]);
    assert.deepEqual(takeFromBalances([{location: 16, quantity: 2}, {location: 17, quantity: 1}], 1), [{location: 16, quantity: 1}]);
    assert.deepEqual(takeFromBalances([{location: 16, quantity: 1}], 3), [{location: 16, quantity: 1}]);
    assert.deepEqual(takeFromBalances([], 1), []);
});

// ECOMM-188: Vendure 3.7.3 guarda en cada asiento la cantidad completa de la línea aunque la reparta entre perchas.
// Si una versión nueva de Vendure lo corrige, esta prueba falla para retirar stock-movement-quantities.ts.
test('Vendure instalado aún guarda la cantidad de la línea en cada percha', () => {
    const vendure = fs.readFileSync(require.resolve('@vendure/core/dist/service/services/stock-movement.service.js'), 'utf8');
    assert.equal(require('@vendure/core/package.json').version, '3.7.3');
    assert.equal((vendure.match(/quantity: lineInput\.quantity,/g) || []).length, 2, 'liberación y cancelación');
    assert.match(vendure, /quantity: lineRow\.quantity \* -1,/, 'venta');
});

test('los asientos de liberación, venta y cancelación llevan la cantidad de su percha', async () => {
    const {useLocationQuantitiesInStockMovements} = require('../src/plugins/warehouse/stock-movement-quantities');
    const {StockMovementService, Release, Sale, Cancellation} = require('@vendure/core');
    useLocationQuantitiesInStockMovements();
    const config = fs.readFileSync(path.join(__dirname, '../src/vendure-config.ts'), 'utf8');
    assert.match(config, /\nuseLocationQuantitiesInStockMovements\(\);\n/);
    const line = {id: 7, productVariantId: 3, productVariant: {id: 3, trackInventory: 'TRUE'}};
    const located = [{location: {id: 16}, quantity: 2}, {location: {id: 17}, quantity: 1}];
    const levels = [], saved = [];
    const fake = {
        connection: {
            getRepository: () => ({find: async () => [line], save: async rows => { saved.push(...rows); return rows; }}),
            getEntityOrThrow: async () => line.productVariant,
        },
        globalSettingsService: {getSettings: async () => ({trackInventory: true})},
        stockLevelService: {
            updateStockAllocatedForLocation: async (_ctx, _variant, location, delta) => levels.push(['allocated', location, delta]),
            updateStockOnHandForLocation: async (_ctx, _variant, location, delta) => levels.push(['onHand', location, delta]),
        },
        eventBus: {publish: async () => {}},
        stockLocationService: {getReleaseLocations: async () => located, getSaleLocations: async () => located, getCancellationLocations: async () => located},
        trackInventoryForVariant: () => true,
    };
    await StockMovementService.prototype.createReleasesForOrderLines.call(fake, {}, [{orderLineId: 7, quantity: 3}]);
    await StockMovementService.prototype.createSalesForOrder.call(fake, {}, [{orderLineId: 7, quantity: 3}]);
    await StockMovementService.prototype.createCancellationsForOrderLines.call(fake, {}, [{orderLineId: 7, quantity: 3}]);
    assert.deepEqual(saved.map(row => [row.constructor.name, row.stockLocation.id, row.quantity]), [
        ['Release', 16, 2], ['Release', 17, 1], ['Sale', 16, -2], ['Sale', 17, -1], ['Cancellation', 16, 2], ['Cancellation', 17, 1],
    ]);
    assert.ok(saved[0] instanceof Release && saved[2] instanceof Sale && saved[4] instanceof Cancellation);
    assert.deepEqual(levels, [
        ['allocated', 16, -2], ['allocated', 17, -1],
        ['allocated', 16, -2], ['onHand', 16, -2], ['allocated', 17, -1], ['onHand', 17, -1],
        ['onHand', 16, 2], ['onHand', 17, 1],
    ]);
});

// ECOMM-188: Vendure guarda SALE en negativo. Con `-quantity` el kardex sumaba la venta en vez de restarla: un ingreso
// de 4 pares seguido de una venta de 1 mostraba saldo 2 en el ingreso (real: 4).
test('el kardex y las reservas restan las ventas con -abs(), sin importar el signo guardado', () => {
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/services/warehouse.service.ts'), 'utf8');
    const reservation = fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/services/warehouse-reservation.ts'), 'utf8');
    for (const text of [service, reservation, source]) assert.doesNotMatch(text, /WHEN 'SALE' THEN -(movement\.)?"?(m\.)?quantity"?\b(?!\))/);
    assert.equal((service.match(/WHEN 'SALE' THEN -ABS\(movement\."quantity"\)/g) || []).length, 2);
    assert.equal((reservation.match(/WHEN 'SALE' THEN -abs\(m\.quantity\)/g) || []).length, 4);
});
