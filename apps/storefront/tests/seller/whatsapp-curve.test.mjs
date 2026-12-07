import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {IntlMessageFormat} from 'intl-messageformat';

const transpile = file => ts.transpileModule(readFileSync(new URL(`../../src/features/seller/workshops/${file}`, import.meta.url), 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
// ECOMM-195: contact.ts reexporta la validación de Google Maps de google-maps.ts; un módulo data: no resuelve rutas relativas.
// ECOMM-194: también importa lib/whatsapp-link.mjs, que se resuelve con la ruta del archivo.
const code = transpile('contact.ts').replace("'./google-maps'", `'data:text/javascript;base64,${Buffer.from(transpile('google-maps.ts')).toString('base64')}'`)
    .replace("'../../../lib/whatsapp-link.mjs'", `'${new URL('../../src/lib/whatsapp-link.mjs', import.meta.url)}'`);
const {curveLines, messageImageUrl} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la curva del mensaje lleva solo las tallas con pares, en orden de talla (ECOMM-83)', () => {
    assert.deepEqual(curveLines([{size: '40', quantity: 2}, {size: '38', quantity: 0}, {size: '9', quantity: 1}, {size: '39', quantity: 3}, {size: '41', quantity: -1}]),
        [{size: '9', quantity: 1}, {size: '39', quantity: 3}, {size: '40', quantity: 2}]);
    assert.deepEqual(curveLines([{size: '38', quantity: 0}]), []);
});

test('la imagen solo se enlaza si es https o el servidor local de desarrollo', () => {
    assert.equal(messageImageUrl('https://api.calzarte.ec/assets/preview/73/samba.webp'), 'https://api.calzarte.ec/assets/preview/73/samba.webp');
    assert.equal(messageImageUrl('http://localhost:3000/assets/a.webp'), 'http://localhost:3000/assets/a.webp');
    for (const value of ['http://10.0.0.5/assets/a.webp', 'javascript:alert(1)', 'preview/73/a.webp', 'https://user:clave@api.calzarte.ec/a.webp', '', null]) {
        assert.equal(messageImageUrl(value), null, String(value));
    }
});

test('la tarjeta mayorista envía la curva armada y el botón arma el mensaje con imagen, tallas y pares, sin precios (ECOMM-93)', () => {
    const card = read('features/catalog/components/product-card.tsx');
    assert.match(card, /curve=\{total > 0 \? \{/);
    assert.doesNotMatch(card.slice(card.indexOf('<WholesaleQuote')), /total: money/, 'la curva no lleva precio');
    assert.match(card, /lines: variants\.map\(\(v\) => \(\{ size: v\.size \|\| "—", quantity: counts\[v\.id\] \|\| 0 \}\)\)/);
    assert.match(card, /image: variant\.image/);
    const button = read('features/seller/workshops/product-whatsapp.tsx');
    assert.match(button, /if \(wholesale && lines\.length\)/);
    const order = ['whatsappWholesaleIntro', 'whatsappWholesaleImage', 'whatsappWholesaleCurve', 'whatsappWholesaleLine', 'whatsappWholesaleTotal', 'whatsappWholesaleAskPrice', 'whatsappWholesaleLink'].map(key => button.indexOf(`t('${key}'`));
    assert.match(button, /t\('whatsappWholesaleTotal', \{count: pairs\}\)/, 'el total son pares, no dinero');
    assert.deepEqual([...order].sort((a, b) => a - b), order, 'la imagen va antes que la ficha: WhatsApp muestra la vista previa del primer enlace');
    assert.ok(order.every(index => index > 0));
    assert.match(button, /\.filter\(Boolean\)\.join\('\\n'\)/);
});

test('los mensajes de la curva existen en los tres idiomas y cuentan pares en singular y plural', () => {
    const keys = ['whatsappWholesaleIntro', 'whatsappColor', 'whatsappUpper', 'whatsappSole', 'whatsappWholesaleImage', 'whatsappWholesaleCurve', 'whatsappWholesaleLine', 'whatsappWholesaleTotal', 'whatsappWholesaleAskPrice', 'whatsappWholesaleLink'];
    const expected = {es: ['• Talla 38: 1 par', '• Talla 39: 3 pares'], en: ['• Size 38: 1 pair', '• Size 39: 3 pairs'], de: ['• Größe 38: 1 Paar', '• Größe 39: 3 Paare']};
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/seller/messages/${locale}.json`)).Workshops;
        for (const key of keys) assert.ok(messages[key], `${locale}.${key}`);
        const line = new IntlMessageFormat(messages.whatsappWholesaleLine, locale);
        assert.deepEqual([line.format({size: '38', count: 1}), line.format({size: '39', count: 3})], expected[locale]);
        const total = new IntlMessageFormat(messages.whatsappWholesaleTotal, locale);
        assert.match(total.format({count: 6}), /6 /);
        assert.doesNotMatch(`${messages.whatsappWholesaleTotal} ${messages.whatsappWholesaleIntro} ${messages.whatsappWholesaleAskPrice}`, /\{total\}|\$/, `${locale}: sin precios en la cotización (ECOMM-93)`);
        assert.equal(total.format({count: 1}), expected[locale][0].replace(/• \S+ 38: /, `${messages.whatsappWholesaleTotal.split('{')[0]}`), `${locale}: singular`);
    }
});

test('la ficha del producto ofrece consultar al taller por WhatsApp (ECOMM-91)', () => {
    const page = readFileSync(new URL('../../src/features/products/routes/page.tsx', import.meta.url), 'utf8');
    assert.match(page, /<Suspense fallback=\{null\}><ProductWhatsappContact productId=\{String\(product\.id\)\} productName=\{product\.name\} productSlug=\{product\.slug\} \/><\/Suspense>/);
    const contact = readFileSync(new URL('../../src/features/seller/workshops/product-whatsapp-contact.tsx', import.meta.url), 'utf8');
    assert.match(contact, /\(await getProductWhatsappContacts\(\[productId\]\)\)\[productId\]/, 'el mismo contacto que las tarjetas');
    assert.match(contact, /if \(!contact\) return null;/, 'sin WhatsApp visible del taller no se muestra');
});
