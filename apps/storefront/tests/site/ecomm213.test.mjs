import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {distance, searchPages, suggestPage} from '../../src/site/not-found-model.mjs';
import {PILE, leanFor, nextPin, visibleCards} from '../../src/site/footer/pile-model.mjs';
import {foldText, highlightParts} from '../../src/lib/text-match.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const PAGES = [
    {title: 'Explorar calzado', href: '/search', section: 'Tienda'}, {title: 'Ver talleres', href: '/workshops', section: 'Tienda'},
    {title: 'Mis pedidos', href: '/account/orders', section: 'Tu cuenta'}, {title: 'Botas y botines', href: '/collection/botas', section: 'Categoría'},
];

test('ECOMM-213: la 404 sugiere una página solo si la dirección se le parece', () => {
    assert.equal(distance('botas', 'bota'), 1);
    assert.equal(suggestPage('/workshop', PAGES)?.href, '/workshops');
    assert.equal(suggestPage('/acount/order', PAGES)?.href, '/account/orders');
    assert.equal(suggestPage('/collection/bótas', PAGES)?.href, '/collection/botas');
    for (const path of ['/xyz', '/', '/blog/2024/novedades', `/${'a'.repeat(400)}`]) assert.equal(suggestPage(path, PAGES), null, path);
});

test('ECOMM-213: el buscador de la 404 ignora tildes y siempre ofrece buscar en el catálogo', () => {
    assert.deepEqual(searchPages('BOTIN', PAGES).map(page => page.href), ['/collection/botas']);
    assert.deepEqual(searchPages('categoria', PAGES).map(page => page.href), ['/collection/botas']);
    assert.deepEqual(searchPages('  ', PAGES), []);
    const view = read('site/not-found-view.tsx');
    assert.match(view, /\[\.\.\.searchPages\(term, pages\), \{title: t\('searchCatalog'/);
    for (const href of ["'/search'", "'/workshops'", 'href="/"']) assert.ok(view.includes(href), href);
});

test('ECOMM-213: el resaltado conserva el texto original', () => {
    assert.equal(foldText('Envío ÑANDÚ'), 'envio nandu');
    assert.deepEqual(highlightParts('El envío y el ENVIO', 'envio'), [{text: 'El ', hit: false}, {text: 'envío', hit: true}, {text: ' y el ', hit: false}, {text: 'ENVIO', hit: true}]);
    for (const text of ['Çok güzel İzmir', 'Straße', 'talla 38 \u{1D400} fin']) assert.equal(highlightParts(text, 'z').map(part => part.text).join(''), text);
    assert.deepEqual(highlightParts('texto', ''), [{text: 'texto', hit: false}]);
});

test('ECOMM-213: la pila del pie omite las fotos que faltan y deja una sola carta fija', () => {
    assert.deepEqual(visibleCards([]).map(card => card.id), ['note', 'sketch']);
    assert.equal(visibleCards([0, 1, 2, 3]).length, PILE.length);
    assert.deepEqual([nextPin(null, 'note'), nextPin('note', 'note'), nextPin('note', 'sketch')], ['note', null, 'sketch']);
    assert.equal(leanFor(5, 200).tilt, leanFor(1, 200).tilt, 'la inclinación tiene tope');
});

test('ECOMM-213: el pie usa fotos del catálogo, fuente propia y enlaces reales', () => {
    const pile = read('site/footer/tuck-pile.tsx') + read('site/footer.tsx') + read('site/footer/hand-font.ts');
    assert.doesNotMatch(pile, /https?:\/\/|mailto:/, 'sin recursos de terceros');
    const font = new URL('../../src/site/fonts/gochi-hand-400-latin.woff2', import.meta.url);
    assert.equal(readFileSync(font).subarray(0, 4).toString('latin1'), 'wOF2');
    assert.match(read('site/fonts/gochi-hand-OFL.txt'), /SIL Open Font License/i, 'licencia incluida');
    const home = read('site/home/retail-page.tsx');
    for (const [href, key] of [['/search', 'bestPrices'], ['/account/orders', 'fastDelivery'], ['/workshops', 'highQuality']]) assert.match(home, new RegExp(`href: '${href}', title: t\\('features\\.${key}\\.title'\\)`));
});
