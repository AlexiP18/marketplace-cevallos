import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {test} from 'node:test';

const src = path => new URL(`../../src/${path}`, import.meta.url);

test('Plus Jakarta Sans se carga desde el repositorio, sin descargarla de Google al compilar (ECOMM-119)', () => {
    const layout = readFileSync(src('site/locale-layout.tsx'), 'utf8');
    assert.doesNotMatch(layout, /Plus_Jakarta_Sans/, 'no se pide a next/font/google');
    assert.match(layout, /import localFont from "next\/font\/local";/);
    assert.match(layout, /variable: '--font-jakarta'/, 'conserva la variable que usa el CSS');
    for (const weight of ['700', '800']) {
        assert.match(layout, new RegExp(`path: './fonts/plus-jakarta-sans-${weight}-latin.woff2', weight: '${weight}'`));
        const file = src(`site/fonts/plus-jakarta-sans-${weight}-latin.woff2`);
        assert.equal(readFileSync(file).subarray(0, 4).toString('latin1'), 'wOF2', `${weight}: archivo woff2`);
        assert.ok(statSync(file).size > 5000, `${weight}: no está vacío`);
    }
    assert.match(readFileSync(src('site/fonts/OFL.txt'), 'utf8'), /SIL Open Font License, Version 1\.1/, 'licencia incluida');
});

test('Inter y JetBrains Mono se cargan autoalojadas con Fontsource sin pedirlas a Google Fonts', () => {
    const layout = readFileSync(src('site/locale-layout.tsx'), 'utf8');
    assert.doesNotMatch(layout, /next\/font\/google/, 'no usa next/font/google');
    assert.match(layout, /@fontsource-variable\/inter/);
    assert.match(layout, /@fontsource-variable\/jetbrains-mono/);
});
