const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { FIELD_LABELS, LABEL_FIELDS, missingBusinessData } = require('../src/plugins/labeling/shared/label-fields');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/labeling', file), 'utf8');
const page = read('dashboard/labeling-page.tsx');

test('ECOMM-179: pulsar una plantilla solo la elige; «Editar» y «Eliminar» van en el encabezado', () => {
    const strip = read('dashboard/template-strip.tsx');
    assert.match(strip, /onClick=\{\(\) => onSelect\(template\)\}/);
    assert.match(strip, /\{selected && <>[\s\S]*onClick=\{onEdit\}[\s\S]*Editar<\/Button>[\s\S]*onClick=\{onDelete\}[\s\S]*Eliminar<\/Button>/);
    assert.match(strip, /Generarás las etiquetas con <strong>\{selected\.name\}<\/strong>/);
    const select = page.slice(page.indexOf('function selectTemplate('), page.indexOf('function startSelection('));
    assert.doesNotMatch(select, /setEditorOpen\(true\)/);
});

test('ECOMM-179: generar sin plantilla pide elegir una', () => {
    assert.match(page, /export const NO_TEMPLATE_MESSAGE = 'Elige una plantilla en «Plantillas» para generar las etiquetas, o crea una con «Nueva»\.';/);
    const preview = page.slice(page.indexOf('function openPdfPreview()'), page.indexOf('function updateSheetLayout('));
    assert.ok(preview.includes('draft(true)'), 'arma la plantilla para imprimir (ECOMM-217)');
    assert.ok(preview.indexOf('throw new Error(NO_TEMPLATE_MESSAGE)') < preview.indexOf('draft(true)'), 'antes del mensaje de la cuadrícula');
});

test('ECOMM-179: el lienzo conserva la vista dibujada y la variante de ejemplo mientras se actualiza', () => {
    const effect = page.slice(page.indexOf('// ECOMM-179: la vista dibujada anterior se conserva'), page.indexOf('function changeDensity('));
    assert.doesNotMatch(effect.split('const timer')[0], /setRenderedLabel\(null\);\s*const timer/, 'no se borra antes de dibujar');
    assert.match(effect, /\}, 150\);/);
    assert.match(page, /queryKey: \['footwear-label-example', activeChannel\?\.id, exampleProductId, logoSellerId\], queryFn: \(\) => fetchSampleVariant\(exampleProductId, logoSellerId\), enabled: !products\.isLoading, placeholderData: previous => previous/);
});

test('ECOMM-179: editor en tres columnas, zoom en el lienzo y nombre del área al pasar el mouse', () => {
    const columns = ['data-label-left-column', 'data-label-canvas-column', 'data-label-area-column'].map(marker => page.indexOf(marker));
    assert.ok(columns.every((value, index) => value > 0 && (index === 0 || value > columns[index - 1])));
    assert.match(page, /className="space-y-3 border-b p-4 text-sm lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0" data-label-left-column/);
    assert.match(page, /className="min-w-0 space-y-4 p-4 lg:min-h-0 lg:overflow-y-auto lg:border-l" data-label-area-column/);
    assert.match(page, /className="min-h-\[18rem\] flex-1 overflow-auto rounded-md border bg-slate-100 p-4 lg:min-h-0" data-label-canvas-viewport/);
    assert.match(page, /width: fitWidth \? `\$\{Math\.round\(fitWidth \* zoom \/ 100\)\}px` : '100%'/);
    assert.match(page, /aria-label="Acercar"/);
    assert.match(page, /aria-label="Alejar"/);
    assert.match(page, /title=\{area \? areaName\(area\) : undefined\}/);
    assert.match(page, /if \(area\.kind === 'text'\) return `Texto fijo: \$\{area\.text\}`;/);
});

test('ECOMM-179: variables de «Mi negocio» sin dato desactivadas y sin «Texto de barras»', () => {
    const fields = Object.fromEntries(LABEL_FIELDS.map(field => [field.key, field]));
    const business = { website: '', instagram: 'https://instagram.com/taller', facebook: '', tiktok: '' };
    assert.equal(missingBusinessData(fields.qrInstagram, business), null);
    assert.match(missingBusinessData(fields.qrTiktok, business), /TikTok.*Mi almacén/);
    assert.match(missingBusinessData(fields.paginaWeb, business), /página web/);
    assert.match(missingBusinessData(fields.qrFacebook, business), /Facebook/);
    assert.equal(missingBusinessData(fields.nombreNegocio, business), null, 'las demás no dependen de un enlace');
    assert.equal(missingBusinessData(fields.qrTiktok, null), null, 'sin datos del negocio (varios talleres) no se desactiva');
    assert.equal(fields.codigoBarras.legacy, true);
    assert.equal(FIELD_LABELS.codigoBarras, 'Texto de barras', 'las plantillas guardadas la siguen nombrando');
    assert.match(page, /FIELDS\.filter\(field => field\.group === group\.id && !field\.legacy\)/);
    assert.match(page, /disabled=\{!selectedRange \|\| Boolean\(missing\)\}/);
    assert.match(page, /<Link className="underline" to="\/my-warehouse">Mi almacén<\/Link>/);
});

test('ECOMM-179: la hoja de la vista previa se aplica con «Aplicar cambios»', () => {
    const dialog = page.slice(page.indexOf('<Dialog open={Boolean(previewRequest)}'), page.indexOf('<ConfirmDialog'));
    assert.doesNotMatch(dialog, /sheetLayout/, 'los campos editan la hoja en edición');
    assert.match(dialog, /onClick=\{\(\) => \{ setSheetNotice\(''\); setSheetLayout\(sheetEdit\); \}\}>Aplicar cambios<\/Button>/);
    assert.match(dialog, /disabled=\{!pdfPreview \|\| pdfBusy \|\| sheetDirty\}/);
    // El PDF se genera solo con la hoja aplicada.
    assert.match(page, /\}, 500\);\s+return \(\) => \{ active = false; window\.clearTimeout\(timer\); \};\s+\}, \[previewRequest, sheetLayout\]\);/);
});
