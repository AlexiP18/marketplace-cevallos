import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const transpile = file => ts.transpileModule(readFileSync(new URL(`../../src/features/seller/workshops/${file}`, import.meta.url), 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const dataUrl = code => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
// ECOMM-195: contact.ts reexporta la validación de Google Maps de google-maps.ts; un módulo data: no resuelve rutas relativas.
// ECOMM-194: también importa lib/whatsapp-link.mjs, que se resuelve con la ruta del archivo.
const code = transpile('contact.ts').replace("'./google-maps'", `'${dataUrl(transpile('google-maps.ts'))}'`)
    .replace("'../../../lib/whatsapp-link.mjs'", `'${new URL('../../src/lib/whatsapp-link.mjs', import.meta.url)}'`);
const {ecuadorPhoneDigits, safeHttpsUrl, workshopContactLinks} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('normaliza teléfonos de Ecuador en los formatos guardados por los talleres', () => {
    assert.equal(ecuadorPhoneDigits('097 465 4654'), '593974654654');
    assert.equal(ecuadorPhoneDigits('09748754879'), null, 'once dígitos no es un número válido');
    assert.equal(ecuadorPhoneDigits('0991234567'), '593991234567');
    assert.equal(ecuadorPhoneDigits('+593 99 123 4567'), '593991234567');
    assert.equal(ecuadorPhoneDigits('032 345 678'), '59332345678', 'fijo con código de provincia');
    assert.equal(ecuadorPhoneDigits('llamar al 099'), null);
    assert.equal(ecuadorPhoneDigits(''), null);
});

test('solo admite enlaces https', () => {
    assert.equal(safeHttpsUrl('https://instagram.com/tallercolibri'), 'https://instagram.com/tallercolibri');
    assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
    assert.equal(safeHttpsUrl('http://facebook.com/x'), null);
    assert.equal(safeHttpsUrl('https://localhost'), null);
    assert.equal(safeHttpsUrl('no es una url'), null);
});

test('arma los enlaces de contacto de un taller y descarta los inválidos', () => {
    const links = workshopContactLinks('097 897 8465', {
        whatsapp: '097 897 8465', facebook: 'https://www.facebook.com/profile.php?id=1', instagram: '', tiktok: 'javascript:alert(1)', website: 'https://portafolio.example.com/',
    });
    assert.deepEqual(links.map(link => [link.kind, link.href]), [
        ['phone', 'tel:+593978978465'],
        ['whatsapp', 'https://wa.me/593978978465'],
        ['facebook', 'https://www.facebook.com/profile.php?id=1'],
        ['website', 'https://portafolio.example.com/'],
    ]);
    assert.equal(links.find(link => link.kind === 'facebook').label, 'facebook.com');
    assert.deepEqual(workshopContactLinks(null, null), []);
});

const {productWhatsappHref} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('arma el enlace de WhatsApp del producto con el mensaje y solo para celulares de Ecuador (ECOMM-72)', () => {
    const href = productWhatsappHref('593962646958', 'Hola, Nike. Quiero información sobre «Samba»: https://tienda.ec/es/product/samba?x=1&y=2');
    assert.equal(href, 'https://wa.me/593962646958?text=' + encodeURIComponent('Hola, Nike. Quiero información sobre «Samba»: https://tienda.ec/es/product/samba?x=1&y=2'));
    for (const value of ['0962646958', '59332345678', '+593962646958', '593962646958&text=x', '', null]) assert.equal(productWhatsappHref(value, 'x'), null, String(value));
});

test('las tarjetas reciben el WhatsApp en lote, sin una consulta por producto', () => {
    const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
    for (const path of ['features/products/product-grid.tsx', 'features/products/featured-products.tsx', 'features/products/components/related-products.tsx', 'features/catalog/data.ts']) {
        assert.match(read(path), /getProductWhatsappContacts\(/, path);
    }
    assert.match(read('features/products/components/product-card.tsx'), /<ProductWhatsappButton contact=\{whatsapp\}/);
    assert.match(read('features/catalog/components/product-card.tsx'), /<ProductWhatsappButton\s+contact=\{variant\.whatsapp\}/);
});

const {safeGoogleMapsUrl} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('la tienda solo enlaza a Google Maps con https y dominios de Google (ECOMM-76)', () => {
    assert.equal(safeGoogleMapsUrl('https://maps.app.goo.gl/AbC123'), 'https://maps.app.goo.gl/AbC123');
    assert.equal(safeGoogleMapsUrl(' https://www.google.com/maps/place/Cevallos '), 'https://www.google.com/maps/place/Cevallos');
    for (const value of ['http://maps.app.goo.gl/x', 'https://evil.com/maps', 'https://www.google.com/search', 'javascript:alert(1)', '', null]) assert.equal(safeGoogleMapsUrl(value), null, String(value));
    const page = readFileSync(new URL('../../src/features/seller/workshops/routes/detail-page.tsx', import.meta.url), 'utf8');
    assert.match(page, /const mapsUrl = \(storefront\?\.showAddress \?\? true\) \? safeGoogleMapsUrl\(workshop\.socialLinks\?\.googleMaps\) : null;/);
});
