require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const queue = require('../src/plugins/warehouse/dashboard/placement-queue');
const filters = require('../src/plugins/warehouse/dashboard/shelf-product-filters');
const choice = require('../src/plugins/warehouse/dashboard/variant-choice');
const pending = require('../src/plugins/warehouse/dashboard/pending-reception');
const { placementBlock } = require('../src/plugins/warehouse/pair-states');
const { similarReceiptsText } = require('../src/plugins/shared/similar-receipts');
const { WarehouseReceptionService } = require('../src/plugins/warehouse/services/warehouse-reception.service');

const target = (level, column = null) => ({ shelf: 'SBS1:x', shelfCode: 'P-A01', level, column });
const box = (code, where = target(2, 1)) => ({ code, sku: `SKU-${code}`, product: null, target: where });
const reception = { state: 'EN_RECEPCION', shelfCode: 'RECEPCION', position: '', relocationPending: false };

test('ECOMM-214: una caja leída espera en la lista una sola vez y puede cambiar de lugar antes de guardar', () => {
    let state = queue.stageBox([], box('a'), reception);
    assert.deepEqual([state.outcome, state.queue.length], ['added', 1]);
    state = queue.stageBox(state.queue, box('b', target(1)), reception);
    const again = queue.stageBox(state.queue, box('a'), reception);
    assert.deepEqual([again.outcome, again.queue.length], ['repeated', 2]);
    const moved = queue.stageBox(state.queue, box('a', target(1)), reception);
    assert.equal(moved.outcome, 'moved');
    assert.deepEqual(moved.queue.map(item => [item.code, item.target.level]), [['a', 1], ['b', 1]]);
    assert.equal(queue.queueSummary(state.queue), 'P-A01 N2-C1 (1) y P-A01 N1 (1)');
    assert.equal(queue.queueSummary(moved.queue), 'P-A01 N1');
});

test('ECOMM-214: una caja que ya está guardada en ese lugar no se vuelve a guardar; una por reubicar sí se confirma', () => {
    const there = { state: 'EN_PERCHA', shelfCode: 'P-A01', position: 'N2-C1', relocationPending: false };
    assert.deepEqual(queue.stageBox([box('a', target(1))], box('a'), there), { queue: [], outcome: 'already-there' });
    assert.equal(queue.stageBox([], box('a'), { ...there, relocationPending: true }).outcome, 'added');
    assert.equal(queue.stageBox([], box('a'), { ...there, position: 'N2-C2' }).outcome, 'added');
    assert.equal(queue.stageBox([], box('a'), { ...there, shelfCode: 'P-A02' }).outcome, 'added');
});

test('ECOMM-214: la lectura rechaza las mismas cajas que rechaza el guardado', () => {
    for (const state of ['EN_RECEPCION', 'EN_PERCHA']) assert.equal(placementBlock(state, false), '');
    for (const state of ['CUARENTENA', 'DANADO', 'IMPAR', 'PERDIDO']) {
        assert.match(placementBlock(state, false), /solo un administrador/);
        assert.equal(placementBlock(state, true), '');
    }
    for (const state of ['ALISTADO', 'DESPACHADO', 'ANULADO']) assert.match(placementBlock(state, true), /No se puede ubicar este par/);
    const service = read('warehouse/services/warehouse.service.ts');
    assert.equal(service.match(/placementBlock\(/g).length, 2, 'placePair y scanLookup usan la misma regla');
});

test('ECOMM-214: los filtros de la percha buscan sin tildes y ofrecen solo lo que hay', () => {
    const row = (talla, color, extra = {}) => ({ variantId: talla, sku: `S-${talla}`, variantName: '', level: 1, column: 1, pairs: 1, picked: 0, relocation: 0, product: { productName: 'Botín Andino', productCode: 'BA-1', attributes: { talla, color, capellada: 'Cuero', suela: 'TR' } }, ...extra });
    const rows = [row('38', 'Café'), row('9', 'Negro', { level: 2, picked: 1 }), row('40', 'Café', { product: null })];
    const options = filters.shelfFilterOptions(rows);
    assert.deepEqual([options.talla, options.color, options.levels, options.picked, options.relocation], [['9', '38'], ['Café', 'Negro'], [1, 2], true, false]);
    const run = change => filters.filterShelfProducts(rows, { ...filters.NO_SHELF_FILTERS, ...change }).map(item => item.variantId);
    assert.deepEqual(run({}), ['38', '9', '40']);
    assert.deepEqual(run({ search: 'botin cafe' }), ['38']);
    assert.deepEqual(run({ search: 's-40' }), ['40'], 'una caja sin ficha se encuentra por su SKU');
    assert.deepEqual(run({ color: 'Negro', level: '2', status: 'picked' }), ['9']);
    assert.deepEqual(run({ color: 'Negro', level: '1' }), []);
    assert.equal(filters.activeShelfFilters({ ...filters.NO_SHELF_FILTERS, search: ' ', color: 'Negro' }), 1);
});

const option = (id, name) => ({ id, name });
const groups = [
    { id: '4', code: 'calzado-talla-7', options: [option('t40', '40'), option('t9', '9'), option('t38', '38')] },
    { id: '1', code: 'calzado-color-7', options: [{ ...option('cN', 'Negro'), customFields: { colores: [{ codigo: '#000000' }, { codigo: 'x' }] } }, option('cR', 'Rojo'), option('cSin', 'Sin variantes')] },
    { id: '2', code: 'calzado-capellada', options: [option('uC', 'Cuero'), option('uL', 'Lona')] },
    { id: '3', code: 'calzado-suela', options: [option('sT', 'TR')] },
];
const variant = (id, ...optionIds) => ({ id, sku: `SKU-${id}`, optionIds });
const variants = [variant('1', 'cN', 'uC', 'sT', 't38'), variant('2', 'cN', 'uC', 'sT', 't9'), variant('3', 'cN', 'uL', 'sT', 't40'), variant('4', 'cR', 'uC', 'sT', 't38')];

test('ECOMM-214: la variante se elige por color, capellada, suela y número, solo con lo que existe en el producto', () => {
    const start = choice.choiceSteps(groups, variants, {});
    assert.deepEqual(start.steps.map(step => [step.label, step.waiting]), [['Combinación de color', false], ['Capellada', true], ['Suela', true], ['Número', true]]);
    assert.deepEqual(start.steps[0].options.map(item => item.name), ['Negro', 'Rojo'], 'un color sin variantes no aparece');
    const black = choice.choiceSteps(groups, variants, { color: 'cN', capellada: 'uC' });
    assert.equal(black.steps[2].value, 'sT', 'la única suela queda elegida');
    assert.deepEqual(black.steps[3].options.map(item => item.name), ['9', '38'], 'los números, de menor a mayor');
    const done = choice.choiceSteps(groups, variants, { color: 'cN', capellada: 'uC', talla: 't38' });
    assert.deepEqual(done.matches.map(item => item.id), ['1']);
    // Al cambiar el color, lo que ya no existe se descarta y lo que queda único se elige.
    const red = choice.choiceSteps(groups, variants, { color: 'cR', capellada: 'uL', talla: 't40' });
    assert.deepEqual([red.steps.map(step => step.value), red.matches.map(item => item.id)], [['cR', 'uC', 'sT', 't38'], ['4']]);
});

test('ECOMM-214: una etiqueta leída completa los pasos, y un producto sin suela no la pide', () => {
    const picks = choice.picksOf(groups, variants[2]);
    assert.deepEqual(picks, { color: 'cN', capellada: 'uL', suela: 'sT', talla: 't40' });
    const { steps, matches } = choice.choiceSteps(groups, variants, picks);
    const info = choice.chosenProductInfo({ id: '7', name: 'Botín', customFields: { codigo: 'B-7' } }, matches[0], steps);
    assert.deepEqual([info.productCode, info.attributes, info.colorCodes], ['B-7', { talla: '40', color: 'Negro', capellada: 'Lona', suela: 'TR' }, ['#000000']]);
    const simple = choice.choiceSteps(groups, [variant('5', 'cN', 'uC', 't38')], {});
    assert.deepEqual(simple.steps.map(step => step.key), ['color', 'capellada', 'talla']);
    assert.deepEqual(choice.choiceSteps([], [variant('6')], {}).matches.map(item => item.id), ['6'], 'un producto de una sola variante no pide nada');
});

test('ECOMM-214: el destino de los pares elegidos se usa solo si es el mismo para todos', () => {
    const row = code => ({ key: code, sku: 'S', product: null, pairs: 1, receipt: { destinationShelfCode: code } });
    assert.equal(pending.commonDestination([row('P-A01'), row('P-A01')]), 'P-A01');
    assert.equal(pending.commonDestination([row('P-A01'), row('P-A02')]), '');
    assert.equal(pending.commonDestination([row('P-A01'), { key: 'l', sku: 'S', product: null, pairs: 1 }]), '');
    assert.equal(pending.commonDestination([]), '');
});

test('ECOMM-214: el aviso de ingreso repetido dice qué, cuánto y hace cuánto', async () => {
    const row = (sku, quantity, minutesAgo) => ({ variantId: '1', sku, quantity, minutesAgo, reason: 'Remisión 8' });
    assert.match(similarReceiptsText([row('A', 1, 0)]), /^Ya se registró 1 par de A hace un momento \(«Remisión 8»\)\. /);
    assert.match(similarReceiptsText([row('A', 3, 5)]), /^Ya se registraron 3 pares de A hace 5 min /);
    assert.match(similarReceiptsText([row('A', 3, 59), row('B', 2, 60), row('C', 2, 200), row('D', 1, 5), row('E', 1, 5)]), /3 pares de A hace 59 min .*B hace 1 hora .*C hace 3 horas .* y 2 más\./);
    const asked = [];
    const service = new WarehouseReceptionService({}, { actor: async (_ctx, roles) => { asked.push(roles.join()); } }, { similarReceipts: async (_ctx, items) => items }, {});
    assert.deepEqual(await service.similar({}, [{ variantId: '5', quantity: 2 }]), [{ variantId: 5, quantity: 2, requestKey: null }]);
    await assert.rejects(service.similar({}, [{ variantId: 'x', quantity: 2 }]), /no es válida/);
    assert.deepEqual([...new Set(asked)], ['ADMINISTRADOR,BODEGUERO']);
});

test('ECOMM-214: ninguna pantalla ni el API ingresan pares directo a una percha', () => {
    const api = read('warehouse/api/warehouse.graphql.ts');
    assert.match(api, /input WarehouseReceiveInput \{ variantId: ID! destinationShelfId: ID quantity/);
    assert.match(read('warehouse/services/warehouse.service.ts'), /locationId: location\.id, state: 'EN_RECEPCION',/);
    const form = read('warehouse/dashboard/stock-movement-form.tsx');
    assert.match(form, /destinationShelfId: shelf\?\.id \?\? null/);
    assert.match(form, /Elige la percha que quieres ajustar/, 'el ajuste sí lleva percha');
    assert.match(read('warehouse/dashboard/index.tsx'), /blockId: 'stock', order: 'replace'/);
});

test('ECOMM-214: los dos modales de ubicación guardan con botón y preguntan al salir', () => {
    for (const file of ['shelf-detail-dialog.tsx', 'stock-dialogs.tsx']) {
        const source = read(`warehouse/dashboard/${file}`);
        assert.match(source, /if \(!open\) guard\.requestClose\(\)/, file);
        assert.match(source, /<PlacementSaveBar queue=\{queue\} \/>/, file);
        assert.match(source, /\{guard\.dialog\}/, file);
    }
    const save = read('warehouse/dashboard/placement-save.tsx');
    for (const text of ['Seguir ubicando', 'Salir sin guardar', 'Guardar y salir']) assert.ok(save.includes(text), text);
    assert.match(save, /enableBeforeUnload: \(\) => pending\.current/);
    assert.match(save, /if \(!last \|\| last\.error\) return;/, 'la última lectura se quita sola; un rechazo espera la siguiente');
});
