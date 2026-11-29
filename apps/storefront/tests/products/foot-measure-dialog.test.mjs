import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-121: «Mide tu pie» tiene cabecera y pie fijos con el contenido desplazable entre ellos', () => {
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /showCloseButton=\{false\} className="flex max-h-\[92svh\] flex-col gap-0 overflow-hidden p-0/);
    const header = dialog.slice(dialog.indexOf('<header'), dialog.indexOf('</header>'));
    assert.match(header, /<Ruler/);
    assert.match(header, /<DialogTitle/);
    assert.match(header, /<DialogClose/);
    assert.match(dialog, /min-h-0 flex-1 space-y-5 overflow-y-auto/);
    const footer = dialog.slice(dialog.indexOf('<footer'), dialog.indexOf('</footer>'));
    assert.match(footer, /measureFooterTip/);
    assert.match(footer, /measureClose/);
    assert.match(footer, /onPick\(size\)/);
});

test('ECOMM-121: la tabla marca los números del producto: disponibles, agotados y los que no se fabrican', () => {
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /!availableSizes \? null : !offered\.has\(entry\) \? 'missing' : soldOutSet\.has\(entry\) \? 'soldOut' : 'available'/);
    assert.match(dialog, /data-stock=\{status \?\? undefined\}/);
    assert.match(dialog, /\{availableSizes && <th scope="col"[^>]*>\{t\('sizeStockColumn'\)\}/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/products/messages/${locale}.json`)).Product;
        for (const key of ['measureClose', 'measureFooterTip', 'sizeStockColumn', 'sizeLegendAvailable', 'sizeLegendSoldOut', 'sizeLegendMissing']) assert.ok(messages[key], `${locale}: ${key}`);
    }
});

test('ECOMM-121: la galería de la ficha se fija bajo el encabezado visible, con o sin barra de menús', () => {
    const page = read('features/products/routes/page.tsx');
    assert.match(page, /product-gallery lg:sticky lg:self-start/);
    assert.doesNotMatch(page, /lg:top-40/);
    const css = read('app/[locale]/globals.css');
    assert.match(css, /\.product-gallery \{ top: calc\(var\(--header-offset, 9rem\) \+ 1\.25rem\)/);
    const bar = read('site/navigation/navbar/menu-bar.tsx');
    assert.match(bar, /'--header-offset', `\$\{\(header\?\.offsetHeight \?\? 0\) \+ \(state\.current\.hidden \? 0 : bar\.offsetHeight\)\}px`/);
});

test('Opcion 2: el medidor ofrece control numerico directo y botones de ajuste fino accesibles', () => {
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /type="number"/);
    assert.match(dialog, /aria-label=\{t\('footLengthDirectInput'\)\}/);
    assert.match(dialog, /aria-label=\{t\('decreaseFootLength'\)\}/);
    assert.match(dialog, /aria-label=\{t\('increaseFootLength'\)\}/);
    assert.match(dialog, /min-h-11 min-w-11/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/products/messages/${locale}.json`)).Product;
        for (const key of ['decreaseFootLength', 'increaseFootLength', 'footLengthDirectInput']) {
            assert.ok(messages[key], `${locale}: ${key}`);
        }
    }
});
