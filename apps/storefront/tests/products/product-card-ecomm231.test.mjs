import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la tarjeta de producto usa el estilo «Product Card» con datos reales (ECOMM-231)', () => {
    const card = read('features/products/components/product-card.tsx');
    assert.match(card, /<BackgroundGradient className="h-full rounded-xl">/);
    assert.match(card, /<ProductCardMedia className=\{cn\('aspect-\[4\/3\] w-full shrink-0'/, 'foto 4:3');
    assert.match(card, /const inStock = product\.inStock !== false;/, 'disponibilidad del índice');
    // ECOMM-233: la disponibilidad pasó a `ProductCardBuy`, que parte de la del índice.
    assert.match(card, /<ProductCardBuy productId=\{String\(product\.productId\)\} slug=\{product\.slug\} name=\{product\.productName\} inStock=\{inStock\} stock=\{stock\}\/>/);
    assert.match(read('features/products/components/product-card-buy.tsx'), /<ProductCardStock status=\{inStock \? 'in-stock' : 'out-of-stock'\} label=\{t\(inStock \? 'inStock' : 'outOfStock'\)\}\/>/);
    assert.match(read('features/products/graphql.ts'), /currencyCode\n        inStock\n    \}/);
    // Sin datos inventados: ni calificación ni comparar.
    assert.doesNotMatch(card, /rating|compare/i);
});

// ECOMM-233: el enlace extendido pasó del botón al nombre del producto; el botón principal es «Elegir talla».
test('el nombre es el enlace a la ficha y cubre la tarjeta; el botón principal mide 44 px', () => {
    const card = read('features/products/components/product-card.tsx');
    assert.match(card, /<Link href=\{`\/product\/\$\{product\.slug\}`\} data-card-link=""/);
    assert.match(card, /after:absolute after:inset-0/, 'la foto también abre la ficha');
    assert.match(card, /focus-visible:after:outline-2/, 'foco visible alrededor de la tarjeta');
    assert.match(card, /data-card-link=""[\s\S]*?>\s*\{product\.productName\}\s*<\/Link>/, 'el enlace se llama como el producto');
    assert.match(read('features/products/components/product-card-buy.tsx'), /<PopoverTrigger render=\{<Button className="min-h-11 w-full font-semibold"\/>\}>/, 'objetivo de 44 px');
    // El taller, «Elegir talla» y WhatsApp quedan encima del enlace extendido.
    assert.match(card, /className="product-card-workshop relative z-\[1\]/);
    assert.match(read('features/products/components/product-card-buy.tsx'), /<div className="relative z-\[1\] mt-auto">/);
    assert.match(card, /\{whatsapp && <div className="relative z-\[1\]">/);
});

test('el borde degradado aparece al pasar el cursor o enfocar, sin bucle y con movimiento reducido', () => {
    const css = read('app/[locale]/globals.css');
    const block = css.slice(css.indexOf('.background-gradient {'), css.indexOf('.save-product {'));
    assert.match(block, /\.background-gradient:hover::after, \.background-gradient:focus-within::after \{ opacity: 1;/);
    assert.match(block, /transition: opacity 300ms ease-out, background-position 450ms ease-out;/);
    for (const ms of block.matchAll(/(\d+)ms/g)) assert.ok(Number(ms[1]) <= 500, `${ms[0]} supera 500 ms`);
    assert.doesNotMatch(block, /infinite|animation:/, 'sin bucle');
    assert.match(block, /@media \(prefers-reduced-motion: reduce\) \{ \.background-gradient::before, \.background-gradient::after \{ transition: none; \} \}/);
    assert.doesNotMatch(read('components/ui/background-gradient.tsx'), /from ['"](framer-motion|motion)/, 'solo CSS');
});
