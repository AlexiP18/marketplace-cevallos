import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el inicio muestra los talleres en un carrusel continuo con su cantidad de productos (ECOMM-89)', () => {
    const directory = read('features/seller/discovery.tsx');
    assert.match(directory, /Promise\.all\(\[getWorkshops\(locale\), getWorkshopProductCounts\(locale\)\]\)/);
    assert.match(directory, /t\('carousel\.products', \{count: counts\[workshop\.slug\] \?\? 0\}\)/, 'un taller sin productos muestra cero');
    assert.match(read('features/seller/workshops/data.ts'), /workshopProductCounts \{ workshopSlug products \}/);
    const carousel = read('features/seller/workshops/workshop-carousel.tsx');
    assert.match(carousel, /'use client'/);
    assert.match(carousel, /href=\{`\/workshops\/\$\{slide\.slug\}`\}/, 'cada tarjeta lleva a su taller');
    assert.match(carousel, /slide\.logo \? <Image src=\{slide\.logo\}/, 'logo o iniciales');
});

test('el carrusel es accesible: copias ocultas al teclado y al lector, pausa al pasar o mantener y sin animación con movimiento reducido', () => {
    const carousel = read('features/seller/workshops/workshop-carousel.tsx');
    assert.match(carousel, /role="region" aria-roledescription=\{labels\.roledescription\} aria-label=\{labels\.region\}/);
    assert.match(carousel, /\{\.\.\.\(duplicate \? \{'aria-hidden': true, 'data-copy': ''\} : \{\}\)\}/, 'la segunda fila no se recorre con lector');
    assert.match(carousel, /\{\.\.\.\(copy \? \{'aria-hidden': true, 'data-copy': ''\} : \{\}\)\}/);
    assert.match(carousel, /tabIndex=\{copy \? -1 : undefined\} aria-hidden=\{copy \|\| undefined\}/, 'ni con teclado');
    // ECOMM-115: `inert` bloquea el clic; cuando la copia era la tarjeta visible, el taller no se abría.
    assert.doesNotMatch(carousel, /inert: true/);
    // ECOMM-197: sin botón de pausa; se detiene con el mouse encima, con el foco o al mantener pulsado.
    assert.doesNotMatch(carousel, /aria-pressed|workshop-pause|setPaused/);
    assert.match(carousel, /Math\.ceil\(MIN_SLIDES \/ slides\.length\)/, 'con pocos talleres se repiten para llenar la fila');
    const css = read('app/[locale]/globals.css');
    assert.match(css, /@keyframes workshop-marquee \{ from \{ transform: translateX\(0\); \} to \{ transform: translateX\(-50%\); \} \}/);
    assert.match(css, /\.workshop-carousel:hover \.workshop-track, \.workshop-carousel:focus-within \.workshop-track, \.workshop-carousel:active \.workshop-track \{ animation-play-state: paused; \}/);
    assert.doesNotMatch(css, /workshop-pause|data-paused/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.workshop-track \{ animation: none; \}/);
});

test('los textos del carrusel existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const carousel = JSON.parse(read(`features/seller/messages/${lang}.json`)).Workshops.carousel;
        for (const key of ['region', 'roledescription', 'products']) assert.ok(carousel[key], `${lang} ${key}`);
        assert.equal(carousel.pause ?? carousel.play, undefined, `${lang}: sin textos del botón de pausa`);
        assert.match(carousel.products, /=0 \{/, `${lang}: caso sin productos`);
    }
});
