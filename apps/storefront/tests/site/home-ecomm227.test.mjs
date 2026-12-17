import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path).replace(/^import .*$/gm, '').replace(/^'use client';$/m, ''), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.Preserve}}).outputText.replace(/export function HeroWheel[\s\S]*$/, '')).toString('base64')}`);

test('ECOMM-227: el calzado del hero se baraja en cada carga sin perder ni repetir modelos', async () => {
    // ECOMM-229: el barajado vive en lib/shuffle.ts y lo comparten la rueda y la vitrina del taller.
    const {shuffle} = await load('lib/shuffle.ts');
    assert.match(read('site/home/hero-wheel.tsx'), /import \{shuffle\} from '@\/lib\/shuffle';/);
    const list = ['a', 'b', 'c', 'd', 'e'];
    const seq = [0.9, 0.1, 0.5, 0.3];
    const out = shuffle(list, () => seq.shift() ?? 0);
    assert.deepEqual([...out].sort(), list, 'mismos modelos');
    assert.notDeepEqual(out, list, 'otro orden');
    assert.deepEqual(list, ['a', 'b', 'c', 'd', 'e'], 'no cambia la lista del servidor');
    // El orden se decide en el navegador, después de cargar: la portada conserva su caché.
    assert.match(read('site/home/hero-wheel.tsx'), /useEffect\(\(\) => \{\s+setItems\(shuffle\(products\)/);
    assert.match(read('features/products/featured-products.tsx'), /export async function getHeroWheelProducts\(currencyCode: string\) \{\s+'use cache'/);
});

test('ECOMM-227: la rueda no bloquea el desplazamiento, se puede pausar y solo la primera copia de cada foto es enfocable', () => {
    const wheel = read('components/ui/photo-wheel.tsx');
    assert.doesNotMatch(wheel, /preventDefault/);
    assert.match(wheel, /addEventListener\("wheel", onWheel, \{passive: true\}\)/);
    assert.match(wheel, /touch-pan-y overflow-clip/);
    assert.doesNotMatch(wheel, /gsap/, 'sin dependencia nueva');
    assert.match(wheel, /aria-pressed=\{paused\}/);
    assert.match(wheel, /tabIndex=\{first \? undefined : -1\}\s+aria-hidden=\{first \? undefined : true\}/);
    assert.match(wheel, /prefers-reduced-motion: reduce/);
    assert.match(wheel, /href=\{item\.href\}/);
});

test('ECOMM-227: acordeón de categorías y cinta de talleres en el inicio', () => {
    const home = read('site/home/retail-page.tsx');
    assert.ok(home.indexOf('<HeroSection/>') < home.indexOf('<WorkshopTicker/>'), 'la cinta va bajo el hero');
    const categories = read('site/home/category-navigation.tsx');
    assert.match(categories, /<InteractiveImageAccordion/);
    assert.match(categories, /\.filter\(panel => panel\.models !== 0\)/, 'sin categorías vacías');
    const accordion = read('components/ui/interactive-image-accordion.tsx');
    assert.match(accordion, /onFocus=\{\(\) => setActive\(index\)\}/, 'el teclado abre el panel');
    assert.match(accordion, /duration-300/);
    const ticker = read('components/ui/wordmark-ticker.tsx');
    assert.match(ticker, /onClickCapture=\{event => \{ if \(moved\.current > 4\)/, 'tras arrastrar no navega');
    // ECOMM-244: cada taller es una tarjeta.
    assert.match(ticker, /<TickerCard logo=\{logo\} focusable=\{copy === 0\}\/>/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = json(`site/home/messages/${locale}.json`);
        for (const key of ['wheelLabel', 'wheelPause', 'wheelPlay', 'wheelFrom']) assert.ok(messages.Hero[key], `${locale} Hero.${key}`);
        for (const key of ['categoriesDescription', 'categoriesAction', 'categoryModels', 'categoryFrom', 'tickerTitle', 'tickerPause', 'tickerPlay']) assert.ok(messages.Home[key], `${locale} Home.${key}`);
    }
});
