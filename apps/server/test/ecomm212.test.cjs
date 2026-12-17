require('ts-node/register/transpile-only');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const reprint = require('../src/plugins/labeling/shared/receipt-reprint');
const pending = require('../src/plugins/warehouse/dashboard/pending-reception');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { WarehouseReceptionResolver } = require('../src/plugins/warehouse/api/warehouse-reception.resolver');
const { WarehouseReceptionService } = require('../src/plugins/warehouse/services/warehouse-reception.service');
const { LabelPdfService, labelsPerBatch } = require('../src/plugins/labeling/services/label-pdf.service');

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const product = (id, talla) => ({ productId: id, productName: `Modelo ${id}`, productCode: `M-${id}`, variantName: '', attributes: { talla, color: 'Azul', capellada: 'Lona', suela: 'TR' }, colorCodes: ['#0000ff'], featuredAsset: null });
const receipt = (id, talla, extra = {}) => ({ id, createdAt: '2026-12-13T10:00:00Z', variantId: `9${talla}`, sku: `M-1-${talla}`, quantity: 3, pending: 2, unprinted: 2, labelBatchId: A, reason: 'Ingreso', groupId: null, groupName: null, product: product('1', talla), ...extra });

test('ECOMM-212: rechazar es solo del administrador; ver y unir, también del bodeguero', () => {
    const { PERMISSIONS_METADATA_KEY } = require('@vendure/core');
    const granted = name => Reflect.getMetadata(PERMISSIONS_METADATA_KEY, WarehouseReceptionResolver.prototype[name]);
    assert.deepEqual(Object.getOwnPropertyNames(WarehouseReceptionResolver.prototype).filter(name => name !== 'constructor').sort(), ['mergeWarehouseReceipts', 'rejectWarehousePending', 'warehousePendingReception', 'warehouseSimilarReceipts']);
    assert.deepEqual(granted('warehouseSimilarReceipts'), ['ReadProduct']);
    assert.deepEqual(granted('rejectWarehousePending'), ['UpdateSeller']);
    assert.deepEqual(granted('mergeWarehouseReceipts'), ['ReadProduct']);
    assert.deepEqual(granted('warehousePendingReception'), ['ReadProduct']);
});

test('ECOMM-212: el servicio revisa el rol, el motivo y la selección antes de tocar el stock', async () => {
    const roles = [];
    const service = new WarehouseReceptionService({}, { actor: async (_ctx, allowed) => { roles.push(allowed); return {}; } }, {}, {});
    const reject = input => service.reject({}, { receiptIds: ['1'], reasonCode: 'ERROR_REGISTRO', reason: 'Remisión duplicada', ...input });
    await assert.rejects(reject({ reasonCode: 'ROBO' }), /motivo del rechazo/);
    await assert.rejects(reject({ reason: 'corto' }), /al menos 8 caracteres/);
    await assert.rejects(reject({ reasonCode: 'OTRO', reason: 'diez letras' }), /al menos 15 caracteres/);
    await assert.rejects(reject({ receiptIds: [] }), /Elige los pares/);
    await assert.rejects(reject({ receiptIds: ['1 OR 1=1'] }), /no es válida/);
    assert.ok(roles.every(allowed => allowed.join() === 'ADMINISTRADOR'));
    roles.length = 0;
    const merge = input => service.merge({}, { name: 'Remisión 8', requestKey: 'x', ...input });
    await assert.rejects(merge({ receiptIds: ['1', '2'] }), /clave de la solicitud/);
    await assert.rejects(merge({ legacy: [{ variantId: '1', sourceLocationId: '2' }] }), /clave de la solicitud/);
    assert.deepEqual(roles, [['ADMINISTRADOR', 'BODEGUERO'], ['ADMINISTRADOR']], 'el stock anterior sin QR es solo del administrador');
});

test('ECOMM-212: el panel separa los ingresos unidos, deja fuera lo reservado y busca por características', () => {
    const orders = pending.pendingOrders({
        receipts: [receipt('1', '38', { orderNumber: 1 }), receipt('2', '36', { groupId: C, groupName: 'Remisión 8', orderNumber: 2 }), receipt('3', '37', { groupId: C, groupName: 'Remisión 8', orderNumber: 2 })],
        legacy: [{ variantId: '7', sourceLocationId: '4', sku: 'VIEJO', sourceName: 'Bodega', onHand: 5, allocated: 2, product: null }, { variantId: '8', sourceLocationId: '4', sku: 'RESERVADO', sourceName: 'Bodega', onHand: 2, allocated: 2, product: null }],
    });
    // ECOMM-221: cada ingreso suelto es su propia orden y el stock sin QR va aparte (antes, todos en un grupo sin nombre).
    assert.deepEqual(orders.map(order => [order.name, order.rows.map(row => [row.sku, row.pairs])]), [['Remisión 8', [['M-1-36', 2], ['M-1-37', 2]]], ['Orden n.º 1', [['M-1-38', 2]]], ['Stock anterior sin QR', [['VIEJO', 3]]]]);
    const row = orders[0].rows[0];
    assert.ok(pending.matchesPending(row, 'talla 36') && pending.matchesPending(row, 'AZUL remisión') && pending.matchesPending(row, ''));
    assert.ok(!pending.matchesPending(row, 'rojo'));
});

test('ECOMM-212: las etiquetas salen en una hoja por producto, en partes si pasan de 1000, y solo de cajas sin percha', () => {
    const row = (batch, id, variantId, pairs) => ({ labelBatchId: batch, variantId, pairs, product: product(id, '38'), sku: 'X' });
    const sheets = pending.labelSheets([row(A, '1', '11', 600), row(B, '1', '11', 500), row(C, '2', '12', 3), row(C, '2', '13', 0)]);
    assert.deepEqual(sheets.map(sheet => [sheet.title, sheet.pairs, sheet.search]), [
        ['Modelo 1, parte 1 de 2', 600, { lote: A, variante: '11', pares: '600', solo: 'recepcion' }],
        ['Modelo 1, parte 2 de 2', 500, { lote: B, variante: '11', pares: '500', solo: 'recepcion' }],
        ['Modelo 2', 3, { lote: C, variante: '12', pares: '3', solo: 'recepcion' }]]);
    // Dos ingresos de la misma variante caben en un enlace; el mismo lote dos veces, no.
    const { lotes } = reprint.receiptReprintSearch([{ batch: A, variantId: '11', pairs: 2 }, { batch: B, variantId: '11', pairs: 3 }]);
    assert.equal(reprint.parseReprintList(lotes).length, 2);
    assert.deepEqual(reprint.parseReprintList(`${A}:11:2,${A}:11:3`), []);
});

test('ECOMM-212: una hoja con varios ingresos de la misma variante los llena en orden y cuenta solo lo que sigue sin percha', async () => {
    const printed = [], asked = [];
    const counts = { [A]: 2, [B]: 3 };
    const service = new LabelPdfService({}, { findOne: async () => ({ id: 1 }) }, {
        batchSummary: async (_ctx, batch, only) => { asked.push(only); return { variantId: '11', count: counts[batch] }; },
        recordPrint: async (_ctx, batch, labels) => { printed.push([batch, labels]); },
    }, {}, { privateFiles: '/tmp' });
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const base = { draft: { widthMm: 60, heightMm: 40, design: JSON.stringify({ objects: [{ data: { field: 'qr' } }, { data: { field: 'barcode' } }] }) }, layout: { paper: 'a4', columns: 1, rows: 1, marginLeftMm: 0, marginRightMm: 0, marginTopMm: 0, marginBottomMm: 0 },
        reprintBatches: [{ variantId: '11', batch: A }, { variantId: '11', batch: B }], onlyReception: true };
    // ECOMM-223: validar no registra; el reparto por ingreso se registra al descargar o imprimir.
    await service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 4 }] });
    assert.deepEqual(labelsPerBatch(4, 1, [[A, 2], [B, 2]]), [[A, 2], [B, 2]]);
    await service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 9, copiesPerPair: 2 }] });
    assert.deepEqual(labelsPerBatch(9, 2, [[A, 2], [B, 3]]), [[A, 4], [B, 5]], 'con dos por par, la última etiqueta suelta no se cuenta doble');
    await assert.rejects(service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 6 }] }), /tienen 5 pares/);
    await assert.rejects(service.validate(ctx, { ...base, items: [{ variantId: '11', quantity: 1 }], reprintBatches: [base.reprintBatches[0], base.reprintBatches[0]] }), /no son válidos/);
    assert.equal(printed.length, 0);
    assert.ok(asked.every(only => only === true));
});

test('ECOMM-212: buscar la variante de cada celda no recorre la lista entera', () => {
    let reads = 0;
    const variants = Array.from({ length: 675 }, (_, index) => ({ id: `v${index}`, get optionIds() { reads++; return [`c${index % 9}`, `t${index % 25}`, `u${Math.floor(index / 225)}`, `n${index}`]; }, stock: 0 }));
    for (let index = 0; index < 675; index++) assert.equal(grid.variantForCell(variants, [`n${index}`, `u${Math.floor(index / 225)}`, `t${index % 25}`, `c${index % 9}`])?.id, `v${index}`);
    assert.equal(reads, 675, 'cada variante se lee una vez, no una por celda');
    const twins = [{ id: 'primera', optionIds: ['a', 'b'], stock: 0 }, { id: 'segunda', optionIds: ['b', 'a'], stock: 0 }];
    assert.equal(grid.variantForCell(twins, ['a', 'b']).id, 'primera');
    assert.equal(grid.variantForCell(twins, ['a']), undefined);
});

test('ECOMM-212: el modal de la percha, los avisos y los modales de Perchas y ubicaciones', () => {
    const dialog = read('src/plugins/warehouse/dashboard/shelf-detail-dialog.tsx');
    const left = dialog.slice(dialog.indexOf('lg:col-start-1 lg:row-span-2'), dialog.indexOf('id="shelf-products-title"'));
    assert.ok(left.indexOf('facts.map') > 0 && left.indexOf('facts.map') < left.indexOf('<ShelfPositionPlacement'), 'el escaneo va a la izquierda, debajo de los datos de la percha (ECOMM-214)');
    assert.match(dialog, /shelf-products-title" className="min-w-0 space-y-2 lg:col-start-2/, 'los productos van a la derecha');
    // ECOMM-217: la tabla vive en su propio archivo.
    assert.match(dialog, /<ShelfProductTable [^>]*showPosition=\{!picked\}/, 'la posición solo en la tabla de toda la percha');
    assert.match(read('src/plugins/warehouse/dashboard/shelf-product-table.tsx'), /\{showPosition && <th scope="col" className="p-2">Posición<\/th>\}/);
    const save = read('src/plugins/warehouse/dashboard/placement-save.tsx');
    assert.match(save, /showActionToast\(text, 'success', <ProductSummary product=\{box\.product\}/, 'cada lectura avisa con el calzado de la caja');
    const view = read('src/plugins/warehouse/dashboard/receipts-view.tsx');
    assert.match(view, /const MODALS = \['ubicar', 'existencias'\] as const;/, 'los enlaces anteriores abren los modales');
    assert.match(view, /data-tour="place-boxes"/);
    assert.match(view, /data-tour="located-stock"/);
});
