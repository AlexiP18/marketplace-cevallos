const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pickAttributes } = require('../src/plugins/warehouse/services/pick-attributes');
const { missingDispatchDocuments } = require('../src/plugins/warehouse/services/dispatch-document');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-180: talla, color, capellada y suela salen de las opciones de la variante', () => {
    assert.deepEqual(pickAttributes([
        { groupCode: 'calzado-talla', name: '38' }, { groupCode: 'color', name: 'Negro' },
        { groupCode: 'capellada', name: 'Cuero' }, { groupCode: 'tipo-suela', name: 'Caucho' },
    ]), { talla: '38', color: 'Negro', capellada: 'Cuero', suela: 'Caucho' });
    assert.deepEqual(pickAttributes([{ groupCode: 'SIZE', name: '40' }]), { talla: '40', color: '', capellada: '', suela: '' }, 'sin opción, vacío');
    assert.deepEqual(pickAttributes([]), { talla: '', color: '', capellada: '', suela: '' });
});

test('ECOMM-180: Alistamiento muestra los atributos del par en la tabla y en el modal', () => {
    const service = read('src/plugins/warehouse/services/warehouse.service.ts');
    assert.match(service, /\.leftJoinAndSelect\('variant\.options', 'option'\)\.leftJoinAndSelect\('option\.group', 'optionGroup'\)\.leftJoinAndSelect\('option\.translations', 'optionTranslation'\)/);
    assert.match(service, /attributes: pickAttributes\(/);
    assert.match(read('src/plugins/warehouse/api/warehouse.graphql.ts'), /type WarehousePickAttributes \{ talla: String! color: String! capellada: String! suela: String! \}/);
    const view = read('src/plugins/warehouse/dashboard/picking-view.tsx');
    assert.match(view, /const ATTRIBUTE_LABELS = \[\['talla', 'Talla'\], \['color', 'Color'\], \['capellada', 'Capellada'\], \['suela', 'Suela'\]\] as const;/);
    const detail = view.slice(view.indexOf('function PickDetail('), view.indexOf('export function PickingView('));
    assert.ok(detail.includes('<PairAttributes line={line} />'), 'en la tabla');
    const list = view.slice(view.indexOf('function ScanList('), view.indexOf('function PickCard('));
    assert.ok(list.includes('<PairAttributes line={line} />'), 'en el modal de escaneo');
});

test('ECOMM-180: los tres documentos son obligatorios para despachar', () => {
    assert.equal(missingDispatchDocuments(['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA']), null);
    assert.equal(missingDispatchDocuments(['GUIA_REMISION', 'GUIA_ENVIO']), 'Adjunta la factura electrónica antes de confirmar el despacho.');
    assert.equal(missingDispatchDocuments([]), 'Adjunta los documentos que faltan: guía de remisión, guía de envío y factura electrónica antes de confirmar el despacho.');
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /disabled=\{busy \|\| !info \|\| missingDocuments\.length > 0\}/);
    assert.match(page, /data-missing-documents/);
    assert.match(page, /Los tres son obligatorios para despachar\./);
    assert.ok(page.indexOf('{!delivery && documentsSection}') < page.indexOf('data-dispatch-form'), 'los documentos van antes del formulario');
});
