const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { PAIR_TRANSITIONS, canTransition, isSellableState, countsInStock, IN_STOCK_SQL, ISOLATED_STATES, pairStateAdvice, PAIR_STATE_LABEL } = require('../src/plugins/warehouse/pair-states');
const { PAIR_STATES } = require('../src/plugins/warehouse/entities/warehouse-pair.entity');
const { WarehouseControlResolver } = require('../src/plugins/warehouse/api/warehouse-control.resolver');

test('ECOMM-201: la máquina de estados del par admite exactamente estas transiciones', () => {
    assert.deepEqual(Object.keys(PAIR_TRANSITIONS).sort(), [...PAIR_STATES].sort());
    const allowed = PAIR_STATES.flatMap(from => PAIR_STATES.filter(to => canTransition(from, to)).map(to => `${from}>${to}`));
    const isolate = from => ISOLATED_STATES.filter(to => to !== from).map(to => `${from}>${to}`);
    assert.deepEqual(allowed.sort(), [
        'EN_RECEPCION>EN_PERCHA', 'EN_RECEPCION>ANULADO', ...isolate('EN_RECEPCION'),
        'EN_PERCHA>EN_PERCHA', 'EN_PERCHA>ALISTADO', 'EN_PERCHA>DESPACHADO', 'EN_PERCHA>PERDIDO', ...isolate('EN_PERCHA'),
        'ALISTADO>EN_PERCHA', 'ALISTADO>DESPACHADO',
        'DESPACHADO>EN_PERCHA', ...isolate('DESPACHADO'),
        ...ISOLATED_STATES.flatMap(from => [`${from}>EN_PERCHA`, `${from}>ANULADO`, ...isolate(from)]),
        'PERDIDO>EN_PERCHA',
    ].sort());
    assert.equal(canTransition('ALISTADO', 'CUARENTENA'), false, 'un par alistado se retira del pedido antes de aislarlo');
    assert.equal(canTransition('EN_PERCHA', 'ANULADO'), false, 'para anular, primero se aísla');
    assert.deepEqual(PAIR_TRANSITIONS.ANULADO, [], 'anulado es final');
});

test('ECOMM-201: solo el par en percha se vende; perdidos, anulados y despachados no respaldan stock', () => {
    assert.deepEqual(PAIR_STATES.filter(isSellableState), ['EN_PERCHA']);
    assert.deepEqual(PAIR_STATES.filter(state => !countsInStock(state)).sort(), ['ANULADO', 'DESPACHADO', 'PERDIDO']);
    assert.deepEqual(IN_STOCK_SQL.split(', ').map(value => value.replace(/'/g, '')).sort(), PAIR_STATES.filter(countsInStock).sort());
    for (const state of PAIR_STATES) {
        assert.ok(PAIR_STATE_LABEL[state], `${state} necesita su nombre`);
        if (state !== 'EN_PERCHA') assert.ok(pairStateAdvice(state), `${state} necesita un consejo para el bodeguero`);
    }
});

test('ECOMM-201: cada operación de control exige el permiso de su rol', () => {
    const KEY = '__permissions__';
    const expected = {
        ReadOrder: ['warehousePair'],
        ReadProduct: ['warehouseIsolatedPairs', 'warehouseCounts', 'warehouseCount', 'isolateWarehousePair', 'returnWarehousePair', 'startWarehouseCount', 'scanWarehouseCount', 'cancelWarehouseCount',
            // ECOMM-202: reemplazo de QR dañados.
            'warehouseShelfPairs', 'replaceWarehousePairLabel', 'replaceUnreadableWarehouseLabels'],
        UpdateSeller: ['writeOffWarehousePair', 'applyWarehouseCount'],
    };
    const proto = WarehouseControlResolver.prototype;
    const seen = new Set();
    for (const [permission, names] of Object.entries(expected)) {
        for (const name of names) {
            assert.deepEqual(Reflect.getMetadata(KEY, proto[name]), [permission], `${name} debe exigir ${permission}`);
            seen.add(name);
        }
    }
    assert.deepEqual(Object.getOwnPropertyNames(proto).filter(name => name !== 'constructor' && !seen.has(name)), [], 'toda operación nueva debe declarar su permiso');
});

test('ECOMM-201: la migración restringe los estados del par a los de la entidad y su marca de tiempo es única', () => {
    const dir = path.join(__dirname, '../src/migrations');
    const source = fs.readFileSync(path.join(dir, '1791780600000-warehouse-pair-control.ts'), 'utf8');
    const states = source.match(/const STATES = `([^`]+)`/)[1].split(', ').map(value => value.replace(/'/g, ''));
    assert.deepEqual(states.sort(), [...PAIR_STATES].sort());
    assert.match(source, /warehouse_count_open_shelf_unique" ON "warehouse_count" \("shelfId"\) WHERE "state" = 'ABIERTO'/);
    assert.match(source, /DROP CONSTRAINT "warehouse_pair_state_check"/, 'down() quita el CHECK');
    const stamps = fs.readdirSync(dir).map(file => file.split('-')[0]);
    assert.equal(stamps.filter(stamp => stamp === '1791780600000').length, 1);
});
