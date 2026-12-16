import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

// ECOMM-232 reemplazó el carrusel continuo de ECOMM-89 por un anillo 3D; los datos, el enlace y el logo no cambian.
test('el inicio muestra los talleres en un anillo con su cantidad de productos (ECOMM-89, ECOMM-232)', () => {
    const directory = read('features/seller/discovery.tsx');
    assert.match(directory, /Promise\.all\(\[getWorkshops\(locale\), getWorkshopProductCounts\(locale\)\]\)/);
    assert.match(directory, /t\('carousel\.products', \{count: counts\[workshop\.slug\] \?\? 0\}\)/, 'un taller sin productos muestra cero');
    assert.match(directory, /<WorkshopRing slides=\{slides\}/);
    assert.match(read('features/seller/workshops/data.ts'), /workshopProductCounts \{ workshopSlug products \}/);
    const ring = read('features/seller/workshops/workshop-ring.tsx');
    assert.match(ring, /'use client'/);
    assert.match(ring, /href=\{`\/workshops\/\$\{slide\.slug\}`\}/, 'cada tarjeta lleva a su taller');
    assert.match(ring, /slide\.logo \? <Image src=\{slide\.logo\}/, 'logo o iniciales');
});

test('el anillo es accesible: solo la tarjeta del frente se enfoca, gira con flechas y teclado, y no avanza solo', () => {
    const ring = read('components/ui/spin-ring.tsx');
    assert.match(ring, /role="region" aria-roledescription=\{labels\.roledescription\} aria-label=\{labels\.region\}/);
    assert.match(ring, /aria-hidden=\{!front \|\| undefined\}/, 'las laterales no se leen');
    assert.match(read('features/seller/workshops/workshop-ring.tsx'), /tabIndex=\{front \? undefined : -1\}/, 'ni se enfocan');
    assert.match(ring, /if \(e\.key === 'ArrowRight'\)/);
    assert.match(ring, /aria-label=\{label\} onClick=\{\(\) => step\(d\)\}/, 'botones anterior y siguiente');
    assert.match(ring, /<p className="min-w-0 text-sm" aria-live="polite">/);
    assert.match(ring, /const SPIN = \{duration: 0\.45,/, 'cada giro dura 450 ms');
    // ECOMM-197: sin botón de pausa; el anillo no avanza solo, así que tampoco lo necesita.
    assert.doesNotMatch(ring, /aria-pressed|workshop-pause|setPaused|setInterval/);
    assert.match(ring, /if \(reduce\) \{\s*ring\.set\(to\);/, 'con movimiento reducido el cambio es inmediato');
    const css = read('app/[locale]/globals.css');
    assert.doesNotMatch(css, /workshop-marquee|workshop-track/, 'sin la cinta continua');
    const block = css.slice(css.indexOf('/* Anillo de talleres'), css.indexOf('/* Aviso de Mayorista B2B'));
    for (const ms of block.matchAll(/(\d+)ms/g)) assert.ok(Number(ms[1]) <= 500, `${ms[0]} supera 500 ms`);
    assert.doesNotMatch(block, /infinite/);
});

test('los textos del anillo existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const {carousel, ring} = JSON.parse(read(`features/seller/messages/${lang}.json`)).Workshops;
        for (const key of ['region', 'roledescription', 'products']) assert.ok(carousel[key], `${lang} ${key}`);
        for (const key of ['previous', 'next', 'position', 'unit']) assert.ok(ring[key], `${lang} ring.${key}`);
        assert.match(ring.position, /\{current\}.*\{total\}/, `${lang}: posición`);
        assert.equal(carousel.pause ?? carousel.play, undefined, `${lang}: sin textos del botón de pausa`);
        assert.match(carousel.products, /=0 \{/, `${lang}: caso sin productos`);
    }
});
