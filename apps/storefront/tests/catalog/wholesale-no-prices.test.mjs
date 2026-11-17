import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('Mayorista B2B no muestra precios: se negocian con el taller (ECOMM-93)', () => {
    const card = read('features/catalog/components/product-card.tsx');
    assert.match(card, /\{mode === "b2b" \? \(\s*<span className="text-right text-xs font-semibold">\{t\("wholesalePriceNegotiable"\)\}<\/span>\s*\) : \(\s*<strong className="font-mono text-xl tabular-nums">/);
    assert.equal((card.match(/money\(/g) || []).length, 1, 'solo el precio al detal');
    assert.match(card, /\{total\} \/ \{t\("pairs", \{ count: target \}\)\}\n/, 'la curva cuenta pares, sin total en dinero');
    const store = read('features/catalog/store.tsx');
    assert.match(store, /\{filters\.modo === "b2b" && \(\s*<aside className="wholesale-notice" aria-labelledby="wholesale-notice-title">/);
    assert.match(store, /<Link href="\/account\/profile"/, 'el aviso lleva a registrar la cédula o el RUC');
});

test('cotizar al por mayor exige sesión y cédula o RUC válida antes de mostrar el WhatsApp (ECOMM-93)', () => {
    const actions = read('features/catalog/actions.ts');
    assert.match(actions, /export async function wholesaleQuoteEligibility\(\)/);
    assert.match(actions, /hasIdentification: Boolean\(identification\) && validateEcuadorId\(identification\)\.valid/);
    const quote = read('features/catalog/components/wholesale-quote.tsx');
    assert.match(quote, /if \(eligibility\.data\?\.loggedIn && eligibility\.data\.hasIdentification\) \{\s*return <ProductWhatsappButton /, 'solo entonces aparece el enlace');
    assert.match(quote, /onClick=\{\(\) => \(eligibility\.data\?\.loggedIn \? setAskIdentification\(true\) : requireLogin\(\)\)\}/);
    assert.match(quote, /void client\.invalidateQueries\(\{ queryKey: ELIGIBILITY \}\)/, 'al guardar la cédula se vuelve a comprobar');
    assert.match(read('features/catalog/components/identification-prompt.tsx'), /saveCustomerIdentification\(value\)/, 'el servidor valida la identificación');
    const card = read('features/catalog/components/product-card.tsx');
    assert.match(card, /\{!demo && mode === "b2b" && \(\s*\/\/ ECOMM-93[^\n]*\n\s*<WholesaleQuote/);
    assert.match(card, /\{!demo && mode !== "b2b" && \(\s*<ProductWhatsappButton contact=\{variant\.whatsapp\}/, 'al detal la consulta sigue libre');
});

test('los textos del aviso y de la cotización existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const catalog = JSON.parse(read(`features/catalog/messages/${lang}.json`)).Catalog;
        for (const key of ['wholesalePriceNegotiable', 'wholesaleNegotiateHint', 'wholesaleNoticeTitle', 'wholesaleNoticeBody', 'wholesaleNoticeIdentification', 'wholesaleNoticeAccount', 'quoteNeedsLogin', 'quoteNeedsIdentification']) {
            assert.ok(catalog[key], `${lang} ${key}`);
        }
        assert.equal(catalog.wholesalePrice, undefined, `${lang}: sin el texto anterior de precio por par`);
    }
    assert.match(read('app/[locale]/globals.css'), /\.dark \.wholesale-notice \{/);
});
