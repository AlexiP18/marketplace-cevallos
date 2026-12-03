import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {nextMenuBarState} from '../../src/site/navigation/navbar/menu-bar-scroll.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la barra de menús se esconde al bajar y vuelve al subir (ECOMM-115)', () => {
    let state = {hidden: false, anchorY: 0};
    const scroll = y => (state = nextMenuBarState({...state, y}));
    assert.equal(scroll(120).hidden, false, 'cerca del inicio siempre se ve');
    assert.equal(scroll(400).hidden, true, 'al bajar se esconde');
    assert.equal(scroll(900).hidden, true);
    assert.equal(scroll(895).hidden, true, 'un temblor pequeño hacia arriba no la muestra');
    assert.equal(scroll(860).hidden, false, 'al subir vuelve');
    assert.equal(scroll(866).hidden, false, 'un temblor pequeño hacia abajo no la esconde');
    assert.equal(scroll(1200).hidden, true);
    assert.equal(scroll(40).hidden, false, 'al volver arriba se ve');
    assert.equal(nextMenuBarState({hidden: true, anchorY: 500, y: -30}).hidden, false, 'el rebote elástico de iOS cuenta como el inicio');
});

test('esconder la barra no cambia la altura de la página', () => {
    const css = read('app/[locale]/globals.css');
    assert.match(css, /\.header-menubar \{ position: absolute; inset: 100% 0 auto;/, 'cuelga del encabezado sin ocupar lugar');
    assert.match(css, /\.header-menubar\[data-hidden\] \{ transform: translateY\(-100%\);/, 'se desliza, no colapsa');
    assert.match(css, /\.header-main \{ box-shadow: 0 0 0 100vmax/, 'el fondo de la fila tapa la barra también a los costados');
    assert.match(css, /\.header-menubar-spacer \{ height: var\(--menu-bar-height/);
    assert.match(css, /prefers-reduced-motion: reduce\) \{ \.header-menubar(, \.product-gallery)?(, \.search-filter-panel)? \{ transition: none; \} \}/);
    const navbar = read('site/navigation/navbar.tsx');
    assert.match(navbar, /<MenuBar>/);
    assert.match(navbar, /<div className="header-menubar-spacer" aria-hidden="true"\/>/);
    const bar = read('site/navigation/navbar/menu-bar.tsx');
    assert.match(bar, /bar\.contains\(active\) && active\.matches\(':focus-visible'\)\) \|\| bar\.querySelector\('\[aria-expanded="true"\]'\)/, 'con foco de teclado o un menú abierto no se esconde');
    assert.doesNotMatch(bar, /const busy = bar\.contains\(document\.activeElement\)/, 'tras un clic en un enlace, la barra sigue escondiéndose');
    assert.match(bar, /onFocus=\{show\}/, 'al llegar con el teclado reaparece');
});
