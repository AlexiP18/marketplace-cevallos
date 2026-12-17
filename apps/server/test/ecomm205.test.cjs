const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');

const layout = require('../src/plugins/warehouse/shelf-layout');
const { descriptiveSku, VariantSkuSubscriber } = require('../src/plugins/footwear-catalog/services/variant-sku.subscriber');
const fields = require('../src/plugins/labeling/shared/label-fields');
const reprint = require('../src/plugins/labeling/shared/receipt-reprint');
const reasons = require('../src/plugins/warehouse/adjustment-reasons');
const { WarehousePairService } = require('../src/plugins/warehouse/services/warehouse-pair.service');
const { WarehouseControlService } = require('../src/plugins/warehouse/services/warehouse-control.service');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const { LabelPdfService, labelsPerBatch } = require('../src/plugins/labeling/services/label-pdf.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const BATCH_A = '0b8f4c1e-2d3a-4f5b-9c6d-7e8f9a0b1c2d';
const BATCH_B = '1c9f5d2e-3e4b-4a6c-8d7e-8f9a0b1c2d3e';

test('ECOMM-205: la forma de la percha admite niveles y columnas por nivel, y rechaza lo que no encaja', () => {
    assert.deepEqual(layout.normalizeShelfLayout(undefined, undefined), { levels: 1, columnsPerLevel: [] });
    assert.deepEqual(layout.normalizeShelfLayout(3, [4, 4, 2]), { levels: 3, columnsPerLevel: [4, 4, 2] });
    assert.deepEqual(layout.normalizeShelfLayout(2, [0, 0]), { levels: 2, columnsPerLevel: [] }, 'todo en cero es sin columnas');
    assert.throws(() => layout.normalizeShelfLayout(0, []), /de 1 a 20 niveles/);
    assert.throws(() => layout.normalizeShelfLayout(21, []), /de 1 a 20 niveles/);
    assert.throws(() => layout.normalizeShelfLayout(2.5, []), /de 1 a 20 niveles/);
    assert.throws(() => layout.normalizeShelfLayout(3, [4, 4]), /columnas de cada nivel/);
    assert.throws(() => layout.normalizeShelfLayout(2, [4, 31]), /de 0 a 30 columnas/);
    assert.throws(() => layout.normalizeShelfLayout(2, layout.parseColumnsText('4, x')), /de 0 a 30 columnas/);
    assert.deepEqual(layout.parseColumnsText(' 4, 4;2 '), [4, 4, 2]);
    assert.deepEqual(layout.parseColumnsText(''), []);
    assert.equal(layout.layoutSummary({ levels: 3, columnsPerLevel: [4, 4, 2] }), '3 niveles · columnas 4, 4, 2');
    assert.equal(layout.layoutSummary({ levels: 1, columnsPerLevel: [] }), '1 nivel, sin columnas');
});

test('ECOMM-205: la posición se valida con la forma de la percha y se ordena por nivel y columna', () => {
    const simple = { levels: 1, columnsPerLevel: [] };
    const shelf = { levels: 3, columnsPerLevel: [4, 0, 2] };
    assert.deepEqual(layout.validatePosition(simple, null, null), { level: 1, column: null }, 'una percha sin divisiones no pide nada');
    assert.throws(() => layout.validatePosition(shelf, null, null), /Elige el nivel/);
    assert.throws(() => layout.validatePosition(shelf, 4, null), /3 niveles/);
    assert.throws(() => layout.validatePosition(shelf, 1, null), /Elige la columna del nivel 1/);
    assert.throws(() => layout.validatePosition(shelf, 1, 5), /4 columnas/);
    assert.throws(() => layout.validatePosition(shelf, 2, 1), /nivel 2 no tiene columnas/);
    assert.deepEqual(layout.validatePosition(shelf, 1, 3), { level: 1, column: 3 });
    assert.deepEqual(layout.validatePosition(shelf, '2', ''), { level: 2, column: null });
    assert.equal(layout.positionFits({ levels: 2, columnsPerLevel: [2, 0] }, { level: 1, column: 3 }), false);
    assert.equal(layout.positionFits({ levels: 2, columnsPerLevel: [] }, { level: 3, column: null }), false);
    assert.equal(layout.positionFits({ levels: 2, columnsPerLevel: [] }, { level: null, column: null }), true);
    assert.equal(layout.positionCode({ level: 2, column: 3 }), 'N2-C3');
    assert.equal(layout.positionCode({ level: 1, column: null }), 'N1');
    assert.equal(layout.positionText({ level: 2, column: 3 }), 'nivel 2, columna 3');
    const sorted = [{ level: null, column: null }, { level: 2, column: 1 }, { level: 1, column: 3 }, { level: 1, column: 1 }].sort(layout.comparePositions);
    assert.deepEqual(sorted.map(layout.positionCode), ['N1-C1', 'N1-C3', 'N2-C1', '']);
});

test('ECOMM-205: el SKU nuevo describe el modelo, el color, la capellada, la suela y la talla', () => {
    const options = [
        { groupCode: 'calzado-talla-97', code: 'talla-22' }, { groupCode: 'calzado-suela-97', code: 'pvc' },
        { groupCode: 'calzado-color-97', code: 'azul-marino' }, { groupCode: 'calzado-capellada-97', code: 'cuero' },
    ];
    assert.equal(descriptiveSku('VA-01', options), 'VA-01-AZULMARINO-CUERO-PVC-22');
    assert.equal(descriptiveSku('Botín niño', [{ groupCode: 'color', code: 'café' }, { groupCode: 'otro', code: 'x1' }]), 'BOTIN-NINO-CAFE-X1');
    assert.equal(descriptiveSku('', options), '', 'sin código del modelo queda el SKU al azar');
    assert.equal(descriptiveSku('VA-01', []), '');
    assert.match(descriptiveSku('VA-01', options), /^[A-Z0-9][A-Z0-9._-]{0,159}$/, 'cumple el CHECK del SKU');
});

test('ECOMM-205: al crear la variante el SKU descriptivo toma el siguiente sufijo libre y es su código de barras', async () => {
    const calls = [];
    const manager = {
        query: async (sql, params) => {
            calls.push(sql);
            if (sql.includes('FROM product WHERE')) return [{ code: 'VA-01' }];
            if (sql.includes('FROM product_option o')) return [{ id: 1, code: 'rojo', groupCode: 'calzado-color-97' }, { id: 2, code: 'talla-22', groupCode: 'calzado-talla-97' }];
            if (sql.includes('pg_advisory_xact_lock')) return [];
            if (sql.includes('FROM product_variant WHERE sku')) return [{ sku: 'VA-01-ROJO-22' }, { sku: 'VA-01-ROJO-22-2' }];
            throw new Error(`consulta inesperada: ${sql} ${params}`);
        },
    };
    const subscriber = new VariantSkuSubscriber({ rawConnection: { subscribers: [] } });
    const entity = { sku: 'X', product: { id: 97 }, options: [{ id: 1 }, { id: 2 }], customFields: { colores: [] } };
    await subscriber.beforeInsert({ entity, manager });
    assert.equal(entity.sku, 'VA-01-ROJO-22-3');
    assert.equal(entity.customFields.codigoBarras, entity.sku);
    assert.deepEqual(entity.customFields.colores, []);
    assert.ok(calls.some(sql => sql.includes('pg_advisory_xact_lock')), 'dos variantes iguales a la vez no eligen el mismo sufijo');
    // Sin código del modelo, se queda el SKU único al azar.
    const plain = { sku: 'X', product: { id: 98 }, options: [{ id: 1 }], customFields: {} };
    await subscriber.beforeInsert({ entity: plain, manager: { query: async sql => sql.includes('FROM product WHERE') ? [{ code: null }] : [{ id: 1, code: 'rojo', groupCode: 'color' }] } });
    assert.match(plain.sku, /^PV-[A-F0-9]{32}$/);
});

test('ECOMM-205: toda plantilla lleva el QR de alistamiento y el código de barras', () => {
    const area = field => ({ data: { field } });
    assert.equal(fields.missingRequiredField([area('talla')]), fields.PICKING_QR_REQUIRED_MESSAGE);
    assert.equal(fields.missingRequiredField([area('qr')]), fields.BARCODE_REQUIRED_MESSAGE);
    assert.equal(fields.missingRequiredField([area('qr'), area('barcode')]), null);
    assert.equal(fields.missingRequiredField([area('qr'), area('codigoBarras')]), fields.BARCODE_REQUIRED_MESSAGE, 'el texto del número no reemplaza al código de barras');
    assert.deepEqual(fields.REQUIRED_LABEL_FIELDS, ['qr', 'barcode']);
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    assert.match(page, /if \(!hasBarcode\) throw new Error\(BARCODE_REQUIRED_MESSAGE\);/);
    // ECOMM-206: el aviso pasó de un bloque sobre el lienzo a un mensaje flotante; guardar sigue bloqueado.
    assert.match(page, /async function save\(\) \{\s+if \(warnMissingCodes\(\)\) return;/);
    assert.match(page, /`No se guardó: falta el \$\{missing\[0\] === 'QR de alistamiento' \? 'QR de alistamiento' : 'código de barras'\}\.`/);
});

test('ECOMM-205: el PDF rechaza una plantilla sin código de barras', async () => {
    const service = new LabelPdfService({}, { findOne: async () => ({ id: 9 }) }, {}, {}, { privateFiles: '/tmp' });
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const input = objects => ({ draft: { widthMm: 60, heightMm: 40, design: JSON.stringify({ objects }) }, items: [{ variantId: 9, quantity: 1 }], layout: { paper: 'a4', columns: 1, rows: 1, marginLeftMm: 0, marginRightMm: 0, marginTopMm: 0, marginBottomMm: 0 } });
    await assert.rejects(service.validate(ctx, input([{ data: { field: 'qr' } }])), error => error.message === fields.BARCODE_REQUIRED_MESSAGE);
});

test('ECOMM-205: un PDF imprime varios ingresos con sus propios QR y registra cada impresión', async () => {
    // ECOMM-223: la vista previa no registra nada; cada ingreso registra sus etiquetas al descargar o imprimir.
    const printed = [];
    const summaries = { [BATCH_A]: { variantId: '11', count: 3 }, [BATCH_B]: { variantId: '12', count: 2 } };
    const labelCodes = { batchSummary: async (_ctx, batch) => summaries[batch] ?? null, recordPrint: async (_ctx, batch, labels) => { printed.push([batch, labels]); } };
    const service = new LabelPdfService({}, { findOne: async () => ({ id: 1 }) }, labelCodes, {}, { privateFiles: '/tmp' });
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const design = JSON.stringify({ objects: [{ data: { field: 'qr' } }, { data: { field: 'barcode' } }] });
    const base = { draft: { widthMm: 60, heightMm: 40, design }, layout: { paper: 'a4', columns: 1, rows: 1, marginLeftMm: 0, marginRightMm: 0, marginTopMm: 0, marginBottomMm: 0 } };
    const batches = [{ variantId: '11', batch: BATCH_A }, { variantId: '12', batch: BATCH_B }];
    const code = await service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 3 }, { variantId: '12', quantity: 2 }, { variantId: '13', quantity: 0 }], reprintBatches: batches });
    assert.match(code, /^[a-f0-9-]{36}$/);
    assert.notEqual(code, BATCH_A);
    assert.deepEqual(printed, [], 'pedir la vista previa no es imprimir');
    assert.deepEqual([...labelsPerBatch(3, 1, [[BATCH_A, 3]]), ...labelsPerBatch(2, 1, [[BATCH_B, 2]])], [[BATCH_A, 3], [BATCH_B, 2]]);
    await assert.rejects(service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 1 }, { variantId: '12', quantity: 3 }], reprintBatches: batches }), /2 pares/, 'no se piden más etiquetas que pares');
    assert.equal(printed.length, 0, 'un PDF rechazado no deja registro de ninguno de sus ingresos');
    await assert.rejects(service.validate(ctx, { ...base, items: [{ variantId: '14', quantity: 1 }], reprintBatches: batches }), /no tiene un ingreso/);
    await assert.rejects(service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 1 }], reprintBatches: [{ variantId: '11', batch: 'x' }] }), /lotes de etiquetas no son válidos/);
    // Cada variante usa los QR de su propio lote, desde el primero.
    const source = read('src/plugins/labeling/services/label-pdf.service.ts');
    // ECOMM-212: los de un ingreso salen de sus pares; un lote sin ingreso (reemplazo de QR) sigue usando sus códigos.
    assert.match(source, /this\.labelCodes\.receiptLabels\(ctx, batch, input\.onlyReception === true, missing, reprint\)/);
    assert.match(source, /issueLabels\(ctx, variant\.id, batch, 0,/);
});

test('ECOMM-205: el enlace a Etiquetas lleva uno o varios ingresos y se lee sin aceptar datos incompletos', () => {
    assert.deepEqual(reprint.receiptReprintSearch([{ batch: BATCH_A, variantId: '11', pairs: 3 }]), { lote: BATCH_A, variante: '11', pares: '3' });
    const many = reprint.receiptReprintSearch([{ batch: BATCH_A, variantId: '11', pairs: 3 }, { batch: BATCH_B, variantId: '12', pairs: 2 }]);
    assert.deepEqual(many, { lotes: `${BATCH_A}:11:3,${BATCH_B}:12:2` });
    assert.deepEqual(reprint.parseReprintList(many.lotes), [{ batch: BATCH_A, variantId: '11', pairs: 3 }, { batch: BATCH_B, variantId: '12', pairs: 2 }]);
    // ECOMM-212: una variante puede venir en varios ingresos; lo que no se repite es el ingreso.
    assert.equal(reprint.parseReprintList(`${BATCH_A}:11:3,${BATCH_B}:11:2`).length, 2);
    assert.deepEqual(reprint.parseReprintList(`${BATCH_A}:11:3,${BATCH_A}:12:2`), [], 'un ingreso no se repite');
    assert.deepEqual(reprint.parseReprintList(`${BATCH_A}:11:0`), []);
    assert.deepEqual(reprint.parseReprintList('x:11:3'), []);
    const model = read('src/plugins/labeling/dashboard/labeling-model.ts');
    assert.match(model, /export function readReceiptReprints\(search: string\): ReceiptReprint\[\]/);
});

test('ECOMM-205: un PDF con varios ingresos cuenta como una impresión en el aviso de Etiquetas', () => {
    const source = read('src/plugins/labeling/dashboard/labeling-model.ts');
    const pick = name => { const start = source.indexOf(`export function ${name}`); return source.slice(start, source.indexOf('\n}\n', start) + 2).replace(/export function/, 'function'); };
    const strip = body => body.replace(/\(lists: BatchPrint\[\]\[\]\): BatchPrint\[\]/, '(lists)').replace(/\(prints: BatchPrint\[\]\)/, '(prints)').replace(/\(_, index\)/, '(_, index)');
    const { printRounds, previousPrintsText } = new Function(`${strip(pick('printRounds'))}\n${strip(pick('previousPrintsText'))}\nreturn { printRounds, previousPrintsText };`)();
    const row = (minute, labels, actorName = 'Ana') => ({ createdAt: `2026-12-10T18:${minute}:00Z`, labels, actorName });
    const rounds = printRounds([[row(40, 1), row(45, 1)], [row(40, 2), row(46, 2, 'Luis')]]);
    assert.deepEqual(rounds, [row(40, 3), row(46, 3, 'Luis')]);
    assert.match(previousPrintsText(rounds), /^Ya se imprimió 2 veces; la última, 3 etiquetas el .* por Luis\.$/);
    assert.deepEqual(printRounds([[row(40, 2)]]), [row(40, 2)], 'un solo ingreso queda igual');
    assert.deepEqual(printRounds([[], []]), []);
});

test('ECOMM-205: la baja de un par exige un código de motivo y el kardex lo admite', async () => {
    assert.deepEqual([...reasons.WRITE_OFF_REASONS], ['ROBO', 'DETERIORO', 'PERDIDA', 'OTRO']);
    assert.equal(reasons.kardexReasonLabel('ROBO'), 'Robo');
    assert.equal(reasons.kardexReasonLabel('DIFERENCIA_CONTEO'), 'Diferencia de conteo');
    assert.equal(reasons.kardexReasonLabel('X'), '');
    const migration = read('src/migrations/1791780900000-warehouse-shelf-positions.ts');
    for (const code of new Set([...reasons.ADJUSTMENT_REASONS, ...reasons.WRITE_OFF_REASONS])) assert.ok(migration.includes(`'${code}'`), `el CHECK del kardex admite ${code}`);
    const roles = [];
    const control = new WarehouseControlService({}, { actor: async (_ctx, allowed) => { roles.push(allowed); } }, {}, {});
    await assert.rejects(control.writeOff({}, { code: 'SBX1:x', state: 'PERDIDO', reason: 'No aparece en la percha' }), /Elige el motivo de la baja/);
    assert.deepEqual(roles, [['ADMINISTRADOR']], 'solo el administrador da de baja');
});

test('ECOMM-205: la posición acompaña al par en su percha y la marca «por reubicar» se pone al liberar y se quita al ubicar', async () => {
    const saved = [];
    const events = [];
    const connection = { getRepository: () => ({ save: async pair => { saved.push({ ...pair }); return pair; }, insert: async event => { events.push(event); } }) };
    const service = new WarehousePairService(connection, {});
    const ctx = { channelId: 6 };
    const pair = { id: 1, labelCodeId: 5, state: 'EN_PERCHA', stockLocationId: 30, orderLineId: null, shelfLevel: 2, shelfColumn: 3, relocationPendingAt: null };
    await service.transition(ctx, pair, { state: 'ALISTADO', orderLineId: 99 }, { type: 'ALISTADO', actorUserId: 1 });
    assert.deepEqual([pair.shelfLevel, pair.shelfColumn], [2, 3], 'alistado conserva su posición');
    await service.transition(ctx, pair, { state: 'EN_PERCHA', orderLineId: null, relocationPending: true }, { type: 'LIBERADO', actorUserId: 1 });
    assert.ok(pair.relocationPendingAt instanceof Date, 'liberado queda por reubicar');
    assert.deepEqual([pair.shelfLevel, pair.shelfColumn], [2, 3]);
    await service.transition(ctx, pair, { state: 'EN_PERCHA', position: { level: 1, column: null }, relocationPending: false }, { type: 'REUBICADO', actorUserId: 1 });
    assert.equal(pair.relocationPendingAt, null);
    assert.deepEqual([pair.shelfLevel, pair.shelfColumn], [1, null]);
    await service.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: 31 }, { type: 'TRASLADADO', actorUserId: 1 });
    assert.deepEqual([pair.shelfLevel, pair.shelfColumn], [null, null], 'otra percha sin posición elegida queda sin posición');
    pair.shelfLevel = 1; pair.relocationPendingAt = new Date();
    await service.transition(ctx, pair, { state: 'CUARENTENA', stockLocationId: 40 }, { type: 'AISLADO', actorUserId: 1 });
    assert.deepEqual([pair.shelfLevel, pair.shelfColumn, pair.relocationPendingAt], [null, null, null], 'fuera de la percha no hay posición ni tarea');
    assert.equal(events.length, 5);
    const source = read('src/plugins/warehouse/services/warehouse-pair.service.ts');
    assert.match(source, /if \(pair\?\.state === 'ALISTADO'\) await this\.transition\(ctx, pair, \{ state: 'EN_PERCHA', orderLineId: null, relocationPending: true \}/);
    // El evento LIBERADO guarda la línea del pedido cancelado: la tarea «por reubicar» muestra su código.
    assert.match(source, /type: 'LIBERADO', actorUserId, note: 'Pedido cancelado: por reubicar', orderLineId: scan\.orderLineId \}/);
});

test('ECOMM-205: no se quita de una percha un nivel o una columna que tiene cajas', async () => {
    const service = Object.create(WarehouseService.prototype);
    const shelf = { id: 3, description: '', levels: 3, columnsPerLevel: [4, 4, 2], stockLocation: { id: 30 } };
    let savedShelf = null;
    service.actor = async () => ({ channel: { id: 6 }, slug: 'taller' });
    service.shelf = async () => shelf;
    service.connection = { getRepository: () => ({ query: async () => [{ level: 3, column: 2, count: 2 }, { level: 1, column: 4, count: 1 }], save: async value => { savedShelf = value; } }) };
    await assert.rejects(service.updateShelf({}, { id: 3, levels: 2, columnsPerLevel: [3, 3] }), /Hay 3 pares en N3-C2, N1-C4, que ya no existirían/);
    await assert.rejects(service.updateShelf({}, { id: 3, levels: 2, columnsPerLevel: [4, 3] }), /Hay 2 pares en N3-C2, que ya no existiría\./, 'N1-C4 sigue existiendo con 4 columnas en el nivel 1');
    assert.equal(savedShelf, null);
    await assert.rejects(service.updateShelf({}, { id: 3, levels: 2, columnsPerLevel: [4] }), /columnas de cada nivel/);
});

test('ECOMM-205: la migración va después de ECOMM-203 y agrega forma, posición, tarea e impresiones', () => {
    const dir = path.join(__dirname, '../src/migrations');
    const files = fs.readdirSync(dir).filter(name => name.endsWith('.ts')).sort();
    // ECOMM-207 agrega una migración posterior: se comprueba el orden con la de ECOMM-203, no que sea la última.
    assert.equal(files.indexOf('1791780900000-warehouse-shelf-positions.ts'), files.indexOf('1791780800000-shipping-carrier-contacts.ts') + 1);
    assert.ok(files.includes('1791780800000-shipping-carrier-contacts.ts'));
    const sql = read('src/migrations/1791780900000-warehouse-shelf-positions.ts');
    for (const piece of ['"levels" integer NOT NULL DEFAULT 1', '"columnsPerLevel" integer array', '"shelfLevel" integer', '"shelfColumn" integer', '"relocationPendingAt" TIMESTAMP',
        'CREATE TABLE "label_print"', 'warehouse_pair_position_check', 'warehouse_shelf_layout_check']) assert.ok(sql.includes(piece), piece);
    const { WarehouseShelfPositions1791780900000 } = require('../src/migrations/1791780900000-warehouse-shelf-positions');
    assert.equal(typeof WarehouseShelfPositions1791780900000.prototype.down, 'function');
});

test('ECOMM-205: API, rutas y pantallas de perchas con niveles, mapa, tareas, conteo y Catálogo', () => {
    const schema = read('src/plugins/warehouse/api/warehouse.graphql.ts');
    for (const piece of ['warehouseShelfMap: WarehouseShelfMap!', 'warehousePairs(filter: WarehousePairFilter): WarehousePairList!', 'warehouseRelocationTasks: [WarehouseRelocationTask!]!',
        'updateWarehouseShelf(input: UpdateWarehouseShelfInput!): WarehouseShelf!', 'reasonCode: String! }', 'level: Int column: Int }']) assert.ok(schema.includes(piece), piece);
    assert.match(read('src/plugins/warehouse/dashboard/index.tsx'), /path: '\/warehouse\/map'[\s\S]{0,120}title: 'Mapa de perchas'/);
    const placement = read('src/plugins/warehouse/dashboard/pair-operations.tsx');
    // La percha se escanea primero; luego nivel y columna; luego cada caja.
    assert.ok(placement.indexOf('1. Percha</legend>') > -1 && placement.indexOf('1. Percha</legend>') < placement.indexOf('2. Posición en') && placement.indexOf('2. Posición en') < placement.indexOf('. Etiqueta de cada caja'));
    assert.match(placement, /shelf: shelf\.scanCode, shelfCode: shelf\.code, level: level \? Number\(level\) : null, column: column \? Number\(column\) : null/);
    const count = read('src/plugins/warehouse/dashboard/cycle-count-card.tsx');
    for (const piece of ['Faltantes (', 'Mal ubicados (', 'Sobrantes o inconsistentes (', 'Traer a ${current.shelfCode}', 'data-count-shelf-scan']) assert.ok(count.includes(piece), piece);
    const picking = read('src/plugins/warehouse/dashboard/picking-view.tsx');
    assert.match(picking, /data-relocation-warning/);
    assert.match(picking, /data-pick-positions/);
    // Regresión de la fusión con ECOMM-200: la tabla de combinaciones usa el tipo de entrada actual del ingreso.
    const matrix = read('src/plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx');
    assert.match(matrix, /mutation ReceiveFootwearStock\(\$input: WarehouseReceiveInput!\)/);
    // ECOMM-220: las etiquetas de lo ingresado se imprimen desde Bodega.
    assert.match(matrix, /<Link to="\/warehouse\/receipts"[^>]*>(?:<MapPin[^>]*>)?Ir a Recepción y perchas<\/Link>/);
    assert.doesNotMatch(matrix, /to="\/etiquetas"/);
    assert.doesNotMatch(matrix, /from '\.\.\/\.\.\/\.\.\/warehouse\//, 'Catálogo no importa código de Bodega');
    const control = read('src/plugins/warehouse/dashboard/control-page.tsx');
    assert.match(control, /reasonCode: writeOffReason/);
    assert.match(control, /Despachado el <strong>/);
});
