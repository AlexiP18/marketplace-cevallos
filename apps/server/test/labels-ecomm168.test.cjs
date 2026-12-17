const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { LabelTemplateService } = require('../src/plugins/labeling/services/label-template.service');
const { BARCODE_REQUIRED_MESSAGE, designHasPickingQr, PICKING_QR_REQUIRED_MESSAGE } = require('../src/plugins/labeling/shared/label-fields');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const area = field => ({ type: 'group', data: { field, grid: { fromColumn: 0, toColumn: 3, fromRow: 0, toRow: 3 } } });
// ECOMM-217: el mínimo se mide en la etiqueta impresa (105 × 59,4 mm para 70 × 40): 3 de 12 columnas dan 26 mm y faltan 33.
const smallBarcode = { type: 'group', data: { field: 'barcode', grid: { fromColumn: 0, toColumn: 2, fromRow: 4, toRow: 5 } } };
const wideBarcode = { type: 'group', data: { field: 'barcode', grid: { fromColumn: 0, toColumn: 11, fromRow: 4, toRow: 7 } } };

test('ECOMM-168: el diseño debe incluir el QR de alistamiento', () => {
    assert.equal(designHasPickingQr([area('talla'), area('qr')]), true);
    assert.equal(designHasPickingQr([area('qrTaller'), area('qrLink')]), false, 'otro QR no lo reemplaza');
    assert.equal(designHasPickingQr([]), false);
    assert.equal(designHasPickingQr(undefined), false);
});

test('ECOMM-168: el servidor no guarda una plantilla sin el QR de alistamiento', async () => {
    const saved = [];
    const service = Object.create(LabelTemplateService.prototype);
    service.connection = { getRepository: () => ({ save: async value => { saved.push(value); return value; }, findOne: async () => null }) };
    const ctx = { channel: { id: 1 }, channelId: 1 };
    const input = objects => ({ name: 'Caja', widthMm: 70, heightMm: 40, design: JSON.stringify({ objects }) });
    await assert.rejects(service.save(ctx, input([area('talla')])), error => error.message === PICKING_QR_REQUIRED_MESSAGE);
    assert.equal(saved.length, 0);
    // ECOMM-205: con el QR pero sin el código de barras tampoco se guarda.
    await assert.rejects(service.save(ctx, input([area('talla'), area('qr')])), error => error.message === BARCODE_REQUIRED_MESSAGE);
    assert.equal(saved.length, 0);
    await assert.rejects(service.save(ctx, input([area('talla'), area('qr'), smallBarcode])), /muy chico para una pistola 1D/);
    assert.equal(saved.length, 0);
    await service.save(ctx, input([area('talla'), area('qr'), wideBarcode]));
    assert.equal(saved.length, 1);
});

test('ECOMM-168 y ECOMM-179: el editor va en un modal que abren «Nueva» y «Editar»', () => {
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    const dialog = page.slice(page.indexOf('<Dialog open={editorOpen}'), page.indexOf('<LabelBatchGenerator'));
    for (const block of ['data-label-properties', 'data-label-variables', 'Áreas de la etiqueta', 'labelCanvas.current = element', '<AreaInspector']) assert.ok(dialog.includes(block), block);
    assert.match(page, /function newTemplate\(\) \{\s+resetTemplate\(\);\s+setEditorOpen\(true\);/);
    // ECOMM-179: pulsar una plantilla solo la elige; «Editar» del encabezado abre el editor.
    assert.doesNotMatch(page, /setMessage\(loadedAreas\.length[^\n]+\n\s+setEditorOpen\(true\);/, 'elegir una plantilla no abre el editor');
    assert.match(page, /onSelect=\{selectTemplate\} onEdit=\{\(\) => setEditorOpen\(true\)\} onDelete=\{\(\) => setConfirmDeleteTemplate\(true\)\}/);
    assert.match(page, /\}, \[canvasElement\]\);/, 'el lienzo se mide al aparecer en el modal');
    assert.match(page, /if \(!hasPickingQr\) throw new Error\(PICKING_QR_REQUIRED_MESSAGE\);/, 'tampoco se generan etiquetas sin el QR');
    // ECOMM-206: el aviso es un mensaje flotante con «Ir a Códigos» (antes, un bloque sobre el lienzo).
    assert.match(page, /toast\.error\([\s\S]*action: \{ label: 'Ir a Códigos', onClick: showPickingQrField \}/);
    assert.match(page, /const required = field\.key === PICKING_QR_FIELD;/);
});
