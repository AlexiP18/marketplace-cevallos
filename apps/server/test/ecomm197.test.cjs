const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-197: Mi almacén y la edición del vendedor van en pestañas, y al guardar se abre la pestaña del error', () => {
    const form = read('multivendor/dashboard/seller-profile-edit.tsx');
    assert.match(form, /<form id=\{formId\} noValidate onSubmit=/, 'la validación la hace el formulario para poder cambiar de pestaña');
    for (const tab of ['business', 'tax', 'payments']) {
        assert.match(form, new RegExp(`<TabsContent value="${tab}" keepMounted data-edit-tab="${tab}"`), `${tab}: sus campos se envían aunque la pestaña esté oculta`);
    }
    assert.match(form, /\{editAdministrator && <TabsTrigger value="administrator"/, 'la pestaña Administrador solo cuando se puede editar');
    assert.match(form, /\{editAdministrator && <TabsContent value="administrator" keepMounted data-edit-tab="administrator"/);
    assert.match(form, /if \(showFirstInvalid\(event\.currentTarget\)\) return;/);
    assert.match(form, /querySelector<[^>]+>\('input:invalid, select:invalid, textarea:invalid'\)/);
    assert.match(form, /closest<HTMLElement>\('\[data-edit-tab\]'\)\?\.dataset\.editTab/);
    assert.match(form, /requestAnimationFrame\(\(\) => \{ invalid\.focus\(\); invalid\.reportValidity\(\); \}\)/);
    assert.match(form, /fail\('Ingresa un RUC ecuatoriano válido\.', 'tax'\)/);
    assert.match(form, /fail\('Selecciona al menos una modalidad de pago\.', 'payments'\)/);
    assert.match(form, /if \(emailTaken && editAdministrator\) setTab\('administrator'\);/);
    // ECOMM-196: el recorrido de Mi almacén sigue encontrando sus elementos.
    assert.match(form, /<Card data-tour="business-data">/);
    assert.match(form, /<TabsTrigger value="payments" className=\{tabTrigger\} data-tour="payment-data">/);
});

test('ECOMM-197: el detalle del vendedor muestra su información en pestañas', () => {
    const detail = read('multivendor/dashboard/seller-profile-detail.tsx');
    assert.match(detail, /<Tabs defaultValue="business">/);
    const tabs = [...detail.matchAll(/<TabsTrigger value="([a-z]+)"/g)].map(match => match[1]);
    assert.deepEqual(tabs, ['business', 'tax', 'administrator', 'payments', 'consents', 'system']);
    for (const tab of tabs) assert.match(detail, new RegExp(`<TabsContent value="${tab}"`));
    assert.doesNotMatch(detail, /<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">\n\s+\{\/\* Datos del Negocio \*\/\}/, 'sin la cuadrícula de bloques');
    assert.match(detail, /<SellerConsentsCard sellerProfileId=\{String\(profile\.id\)\} \/>/);
});

test('ECOMM-197: «Página en la tienda» con vista previa que sigue el desplazamiento e interruptores con icono', () => {
    const css = read('multivendor/dashboard/my-warehouse.css');
    assert.match(css, /\.my-warehouse-preview \{\s*order: 0;\s*position: sticky;\s*top: 1rem;/);
    assert.match(css, /\[data-slot="sidebar-inset"\]:has\(\.my-warehouse-preview\) \{\s*overflow-x: clip;/, 'el overflow-x: hidden de Vendure anulaba sticky');
    const page = read('multivendor/dashboard/my-warehouse.tsx');
    assert.match(page, /<Switch checked=\{settings\[key\]\} onCheckedChange=\{checked => set\(key, checked\)\} \/>/);
    assert.doesNotMatch(page, /type="checkbox" checked=\{settings\[key\]\}/);
    const visibility = [...page.matchAll(/\['(show[A-Za-z]+)', '[^']+', ([A-Za-z]+)\]/g)].map(match => [match[1], match[2]]);
    assert.deepEqual(visibility, [['showAddress', 'MapPin'], ['showPhone', 'Phone'], ['showEmail', 'Mail'], ['showWhatsapp', 'MessageCircle'], ['showSocial', 'Globe']], 'ECOMM-198: sin el enlace al catálogo mayorista');
    assert.match(page, /\{settings\[key\] \? 'Visible' : 'Oculto'\}/, 'el estado no depende solo del color');
    const schedule = read('multivendor/dashboard/schedule-editor.tsx');
    assert.doesNotMatch(schedule, /Así se verá en tu página|workshopScheduleLines/);
    assert.match(schedule, />Quitar horario<\/button>/);
    assert.match(page, /\{settings\.schedule && <p className="whitespace-pre-line"><span className="font-semibold">Horario: <\/span>\{settings\.schedule\}<\/p>\}/, 'la vista previa muestra el horario');
});
