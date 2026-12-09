const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { PAIR_TRANSITIONS, canTransition, isSellableState, countsInStock, parseShelfScan, SHELF_CODE_PATTERN } = require('../src/plugins/warehouse/pair-states');
const { PAIR_STATES } = require('../src/plugins/warehouse/entities/warehouse-pair.entity');

// ECOMM-201 amplía la máquina de estados (devoluciones, aislamiento y bajas); la lista completa está en ecomm201.test.cjs.
test('ECOMM-200: la máquina de estados del par mantiene las transiciones de la Fase 1', () => {
    assert.deepEqual(Object.keys(PAIR_TRANSITIONS).sort(), [...PAIR_STATES].sort());
    for (const [from, to] of [['EN_RECEPCION', 'EN_PERCHA'], ['EN_PERCHA', 'EN_PERCHA'], ['EN_PERCHA', 'ALISTADO'], ['ALISTADO', 'EN_PERCHA'], ['ALISTADO', 'DESPACHADO']]) {
        assert.equal(canTransition(from, to), true, `${from} -> ${to}`);
    }
    assert.equal(canTransition('EN_RECEPCION', 'ALISTADO'), false, 'un par en recepción no se alista sin percha');
});

test('ECOMM-200: solo el par en percha es vendible y el despachado ya no respalda stock', () => {
    assert.deepEqual(PAIR_STATES.filter(isSellableState), ['EN_PERCHA']);
    assert.equal(countsInStock('DESPACHADO'), false);
});

test('ECOMM-200: la percha se lee por su QR (sin importar mayúsculas) o por su código visible', () => {
    const uuid = '0b8f4c1e-2d3a-4f5b-9c6d-7e8f9a0b1c2d';
    assert.deepEqual(parseShelfScan(` sbs1:${uuid.toUpperCase()} `), { scanCode: `SBS1:${uuid}` });
    assert.match(parseShelfScan(`SBS1:${uuid}`).scanCode, SHELF_CODE_PATTERN);
    assert.deepEqual(parseShelfScan(' p-a01 '), { code: 'P-A01' });
});

test('ECOMM-200: el enlace de reimpresión solo se acepta completo y limita el PDF a 1000 etiquetas', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/labeling/dashboard/labeling-model.ts'), 'utf8');
    const start = source.indexOf('export function readReceiptReprint');
    const body = source.slice(start, source.indexOf('\n}\n', start) + 2).replace(/\): ReceiptReprint \| null/, ')').replace(/: string/g, '').replace(/export function/, 'function');
    const readReceiptReprint = new Function(`${body}; return readReceiptReprint;`)();
    const batch = '0b8f4c1e-2d3a-4f5b-9c6d-7e8f9a0b1c2d';
    assert.deepEqual(readReceiptReprint(`?lote=${batch}&variante=15&pares=3`), { batch, variantId: '15', pairs: 3 });
    assert.deepEqual(readReceiptReprint(`?lote=${batch}&variante=%2215%22&pares=%223%22`), { batch, variantId: '15', pairs: 3 }, 'así escribe el router los números');
    assert.equal(readReceiptReprint(`?lote=${batch}&variante=15&pares=5000`).pairs, 1000);
    assert.equal(readReceiptReprint(`?lote=${batch}&variante=15`), null);
    assert.equal(readReceiptReprint('?lote=x&variante=15&pares=3'), null);
});

test('ECOMM-200: la migración protege el historial y no reutiliza un timestamp de otra rama', () => {
    const dir = path.join(__dirname, '../src/migrations');
    const file = fs.readdirSync(dir).find(name => name.endsWith('-warehouse-pairs.ts'));
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.match(sql, /BEFORE UPDATE OR DELETE ON "warehouse_pair_event"/);
    assert.match(sql, /UNIQUE \("channelId", "idempotencyKey"\)/);
    assert.equal(fs.readdirSync(dir).filter(name => name.startsWith(file.slice(0, 13))).length, 1);
});
