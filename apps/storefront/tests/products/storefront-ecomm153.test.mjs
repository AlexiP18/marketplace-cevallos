import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/products/product-options.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const {getSelectableOptionIds, toggleOption} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const messages = (feature, namespace) => Object.fromEntries(['es', 'en', 'de'].map(locale => [locale, JSON.parse(read(`features/${feature}/messages/${locale}.json`))[namespace]]));

test('ECOMM-153: un segundo clic en la opción elegida la quita y libera las de las otras filas', () => {
    const groups = [{id: 'color', options: [{id: 'negro'}, {id: 'cafe'}]}, {id: 'talla', options: [{id: '38'}, {id: '39'}]}];
    const variants = [{stockLevel: 'IN_STOCK', options: [{id: 'negro'}, {id: '38'}]}, {stockLevel: 'IN_STOCK', options: [{id: 'cafe'}, {id: '39'}]}];
    let selected = toggleOption({}, 'color', 'negro');
    assert.deepEqual(selected, {color: 'negro'});
    assert.ok(!getSelectableOptionIds(variants, groups, selected).has('39'), 'con negro, el 39 queda desactivado');
    selected = toggleOption(selected, 'color', 'negro');
    assert.deepEqual(selected, {});
    assert.ok(getSelectableOptionIds(variants, groups, selected).has('39'), 'al quitar negro, el 39 vuelve a poder elegirse');
    assert.deepEqual(toggleOption({color: 'negro', talla: '38'}, 'color', 'cafe'), {color: 'cafe', talla: '38'}, 'otra opción de la fila la reemplaza');

    const info = read('features/products/components/product-info.tsx');
    assert.match(info, /setSelectedOptions\(\(prev\) => toggleOption\(prev, groupId, optionId\)\);/);
    assert.match(info, /if \(deselecting\) params\.delete\(group\.code\);/, 'la URL también pierde la opción');
    assert.match(info, /if \(selectedOptions\[group\.id\] !== option\.id\) return;\s*event\.preventDefault\(\);\s*handleOptionChange\(group\.id, option\.id\);/, 'clic sobre la opción elegida');
    assert.match(info, /\(event\.key === ' ' \|\| event\.key === 'Enter'\) && selectedOptions\[group\.id\] === option\.id/, 'también con el teclado');
    assert.match(info, /<RotateCcw className="size-4" aria-hidden="true"\/>\s*\{t\('clearSelection'\)\}/, '«Limpiar selección» con icono');
});

test('ECOMM-153: «Mide tu pie» dice «Sin stock» y ofrece preguntar al taller por WhatsApp', () => {
    const product = messages('products', 'Product');
    assert.deepEqual([product.es.sizeLegendMissing, product.en.sizeLegendMissing, product.de.sizeLegendMissing], ['Sin stock', 'Out of stock', 'Nicht vorrätig']);
    for (const locale of ['es', 'en', 'de']) for (const key of ['sizeAskHint', 'sizeAskWhatsapp', 'sizeAskMessage', 'optionDeselectHint']) assert.ok(product[locale][key], `${locale}.${key}`);
    assert.match(product.es.sizeAskMessage, /\{size\}.*¿Qué números tienen disponibles\?/);
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /productWhatsappHref\(whatsapp\.whatsapp, t\('sizeAskMessage', \{workshop: whatsapp\.workshopName, product: productName \?\? '', size\}\)\)/);
    assert.match(dialog, /\(soldOut \|\| \(!available && availableSizes && availableSizes\.length > 0\)\) && askHref && <div/);
    assert.match(read('features/products/size-guide-panel.tsx'), /whatsapp=\{whatsapp\} productName=\{productName\}/);
    assert.match(read('features/products/routes/page.tsx'), /whatsapp=\{whatsappContacts\[String\(product\.id\)\] \?\? null\}/);
});

test('ECOMM-153: el modal del comprobante rechazado tiene cabecera, cuerpo y pie', () => {
    const progress = read('features/orders/order-progress.tsx');
    const dialog = progress.slice(progress.indexOf('export function ProofRejectedDialog'));
    assert.match(dialog, /showCloseButton=\{false\} className="flex max-h-\[92svh\] flex-col gap-0 overflow-hidden p-0/);
    assert.ok(dialog.indexOf('data-dialog-header') < dialog.indexOf('data-dialog-body') && dialog.indexOf('data-dialog-body') < dialog.indexOf('data-dialog-footer'));
    assert.match(dialog, /min-h-0 flex-1 overflow-y-auto px-5 py-5" data-dialog-body/, 'solo el cuerpo se desplaza');
    for (const [locale, values] of Object.entries(messages('orders', 'OrderProgress'))) assert.ok(values.rejectedFooterTip, locale);
});

test('ECOMM-153: el paso de pago ofrece pedir más tiempo, una rebaja o ayuda por WhatsApp', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /t\(deadline \? "whatsappMoreTimeMessage" : "whatsappMoreTimeMessageNoDeadline", quickVars\)/);
    assert.match(panel, /t\("whatsappDiscountMessage", quickVars\)/);
    assert.match(panel, /t\("whatsappHelpMessage", quickVars\)/);
    assert.match(panel, /label=\{t\(`whatsappQuick\.\$\{item\.key\}`\)\}/);
    const checkout = messages('checkout', 'Checkout');
    assert.deepEqual(checkout.es.whatsappQuick, {moreTime: 'Solicitar más tiempo', discount: 'Solicitar una rebaja', help: 'Pedir ayuda'});
    for (const locale of ['en', 'de']) assert.deepEqual(Object.keys(checkout[locale].whatsappQuick), ['moreTime', 'discount', 'help'], locale);
    assert.match(checkout.es.whatsappMoreTimeMessage, /\{code\}.*\{deadline\}/);
});
