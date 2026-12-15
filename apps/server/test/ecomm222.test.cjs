const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node/register/transpile-only');

const grid = require('../src/plugins/shared/variant-grid');
const { receiptGrid, receivedOnly, sizesInUse } = require('../src/plugins/warehouse/dashboard/receipt-grid');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

const option = (id, name) => ({ id, name });
const groups = [
    { id: '1', code: 'calzado-color-7', options: [option('cA', 'Azul'), option('cB', 'Blanco')] },
    { id: '2', code: 'calzado-talla-7', options: ['21', '22', '29', '37'].map(size => option(`t${size}`, size)) },
];
const variant = (id, color, size) => ({ id, sku: `SKU-${id}`, optionIds: [color, `t${size}`], stockLevels: [] });
const variants = [variant('1', 'cA', '22'), variant('2', 'cA', '37'), variant('3', 'cB', '21'), variant('4', 'cB', '22'), variant('5', 'cB', '29')];

test('ECOMM-222: el ingreso del taller no ofrece tallas de la ficha que nunca entraron', () => {
    const { variants: own, missing } = receivedOnly(variants, ['1', 3, '4']);
    assert.deepEqual([own.map(item => item.id), missing], [['1', '3', '4'], 2]);
    const data = receiptGrid(groups, own, null);
    assert.deepEqual(data.sizes.map(size => size.name), ['21', '22'], 'sin 29 ni 37, que solo están en la ficha');
    assert.equal(receivedOnly(variants, []).variants.length, 0, 'sin ingresos no hay tabla');
});

test('ECOMM-222: con un filtro, la tabla deja solo las tallas de las filas a la vista', () => {
    const data = receiptGrid(groups, receivedOnly(variants, ['1', '3', '4']).variants, null);
    const applies = (row, size) => Boolean(grid.variantForCell(data.variants, grid.cellOptionIds(row, size)));
    const view = grid.filterGrid(data.rows, data.sizes, data.variants, { ...grid.NO_FILTERS, colors: ['cA'] }, applies);
    assert.deepEqual(view.sizes.map(size => size.name), ['21', '22']);
    assert.deepEqual(sizesInUse(view.rows, view.sizes, applies).map(size => size.name), ['22'], 'Azul nunca tuvo la 21');
    assert.deepEqual(sizesInUse(data.rows, data.sizes, applies).map(size => size.name), ['21', '22']);
});

test('ECOMM-222: el ajuste por cantidad no suma pares, aunque lo pida el Administrador', async () => {
    const service = Object.assign(Object.create(WarehouseService.prototype), {
        actor: async (_ctx, roles) => { assert.deepEqual(roles, ['ADMINISTRADOR']); return {}; },
        shelf: async () => ({ code: 'P-A01', stockLocation: { id: 15 } }),
        variant: async () => ({ id: '5' }),
        connection: { getRepository: () => { throw new Error('no debe llegar al stock'); } },
    });
    const input = { variantId: '5', shelfId: '9', reason: 'Apareció una caja', reasonCode: 'DIFERENCIA_CONTEO' };
    for (const quantity of [1, 25, 0, 1.5]) await assert.rejects(service.adjust({}, { ...input, quantity }), /solo se dan de baja pares sin QR.*Ingreso del taller/);
});

test('ECOMM-222: la baja de pares sin QR solo se ofrece si los hay, y la página lleva a Control de pares', () => {
    const form = read('warehouse/dashboard/stock-movement-form.tsx');
    assert.match(form, /const canWriteOff = admin && withoutQr\.length > 0;/);
    assert.match(form, /\{canWriteOff && <div hidden=\{receiving\}/);
    assert.match(form, /to="\/warehouse\/control"/);
    for (const file of ['warehouse/dashboard/stock-movement-form.tsx', 'warehouse/dashboard/receipts-view.tsx', 'multivendor/dashboard/warehouse-tours.ts']) assert.doesNotMatch(read(file), /Reponer o ajustar|Ajuste justificado/, file);
    assert.match(read('warehouse/dashboard/workshop-receipt.tsx'), /receivedOnly\(data\?\.footwearVariantGrid \?\? \[\], data\?\.warehouseReceivedVariants \?\? \[\]\)/);
});
