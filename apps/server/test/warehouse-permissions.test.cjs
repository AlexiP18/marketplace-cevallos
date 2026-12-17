const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { WarehouseResolver } = require('../src/plugins/warehouse/api/warehouse.resolver');

const KEY = '__permissions__';
const expected = {
    ManageWarehouseDispatch: ['warehouseDispatchOrders', 'warehousePendingProofCount', 'warehousePaymentProof', 'saveWarehousePaymentProof', 'reviewWarehousePayment', 'dispatchWarehouseOrder',
        // ECOMM-141: documentos del despacho y envío al cliente.
        'warehouseDispatchDetails', 'warehouseDispatchDocument', 'addWarehouseDispatchDocument', 'removeWarehouseDispatchDocument', 'sendWarehouseDispatchDocuments',
        // ECOMM-190: entrega al almacén de turno y despacho del envío comunitario.
        'warehouseCommunityDispatch', 'handOverWarehouseCommunityOrder', 'addWarehouseCommunityDocument', 'dispatchWarehouseCommunityShipment'],
    ReadOrder: ['warehouseShelves', 'warehouseInventory', 'warehouseScanLookup', 'warehousePickOrders', 'warehouseKardex', 'warehouseKardexActors',
        // ECOMM-158: trabajo pendiente para el aviso de entrada; el servicio solo cuenta comprobantes a quien puede revisarlos.
        'warehousePendingWork',
        // ECOMM-205: mapa de perchas, tabla de cajas y cajas por reubicar (solo lectura, todo el personal del almacén).
        'warehouseShelfMap', 'warehousePairs', 'warehouseRelocationTasks',
        // ECOMM-209: productos de una percha, por variante y posición (solo lectura).
        'warehouseShelfProducts'],
    ReadProduct: ['warehouseUnlocatedStock', 'receiveWarehouseStock', 'moveWarehouseStock', 'scanWarehousePair',
        // ECOMM-200: serialización, ubicación por escaneo e ingresos con su lote de etiquetas (administrador y bodeguero).
        'serializeWarehouseStock', 'placeWarehousePair', 'warehouseSerializationPending', 'warehouseReceipts',
        // ECOMM-222: variantes que ya tuvieron un ingreso, para la tabla de «Ingreso del taller» (solo lectura).
        'warehouseReceivedVariants'],
    UpdateSeller: ['createWarehouseShelf', 'placeWarehouseStock', 'adjustWarehouseStock',
        // ECOMM-205: niveles y columnas de una percha (solo el administrador).
        'updateWarehouseShelf'],
};

test('cada operación de bodega exige el permiso de su rol y no solo Authenticated', () => {
    const proto = WarehouseResolver.prototype;
    const methods = Object.getOwnPropertyNames(proto).filter(name => name !== 'constructor');
    const seen = new Set();
    for (const [permission, names] of Object.entries(expected)) {
        for (const name of names) {
            const granted = Reflect.getMetadata(KEY, proto[name]);
            assert.deepEqual(granted, [permission], `${name} debe exigir ${permission}`);
            seen.add(name);
        }
    }
    assert.deepEqual(methods.filter(name => !seen.has(name)), [], 'toda operación nueva debe declarar su permiso en este mapa');
});
