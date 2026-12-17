import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('components/ui/fluid-grid-layout.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const grid = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const json = path => JSON.parse(read(path));

test('ECOMM-244: la galería amplía la foto elegida a todo el ancho de su fila y su vecina cambia de fila', () => {
    const start = grid.initialLayout(['a', 'b', 'c', 'd']);
    assert.deepEqual(start, {row1: ['a', 'b'], row2: ['c']}, 'hasta tres: dos arriba y la tercera sola abajo');
    assert.deepEqual(grid.placement(start, 'c'), {gridRow: 2, gridColumn: '1 / span 2', expanded: true});
    const a = grid.expandLayout(start, 'a');
    assert.deepEqual(a, {row1: ['a'], row2: ['b', 'c']}, 'la vecina baja y la otra fila queda con dos');
    assert.deepEqual(grid.placement(a, 'a'), {gridRow: 1, gridColumn: '1 / span 2', expanded: true});
    assert.deepEqual(grid.placement(a, 'c'), {gridRow: 2, gridColumn: '2', expanded: false});
    assert.equal(grid.expandLayout(a, 'a'), a, 'la ampliada no cambia nada');
    const c = grid.expandLayout(a, 'c');
    assert.deepEqual(c, {row1: ['b', 'a'], row2: ['c']}, 'desde la segunda fila, su vecina sube');
    // Las tres fotos siempre ocupan lugares distintos.
    for (const layout of [start, a, c, grid.expandLayout(c, 'b')]) {
        const spots = ['a', 'b', 'c'].map(id => { const p = grid.placement(layout, id); return `${p.gridRow}:${p.gridColumn}`; });
        assert.equal(new Set(spots).size, 3, JSON.stringify(layout));
        assert.equal(layout.row1.length + layout.row2.length, 3);
    }
    assert.deepEqual(grid.initialLayout(['a', 'b']), {row1: ['a'], row2: ['b']});
    assert.deepEqual(grid.initialLayout(['a']), {row1: ['a'], row2: []});
    assert.equal(grid.expandLayout(grid.initialLayout(['a', 'b']), 'b').row2[0], 'b', 'con dos, cada una ya ocupa su fila');
});

test('ECOMM-244: la galería usa teclado, enlaces y movimiento corto, sin dependencias nuevas', () => {
    const component = read('components/ui/fluid-expanding-grid.tsx');
    assert.match(component, /from 'motion\/react'/);
    assert.doesNotMatch(component, /framer-motion/);
    assert.match(component, /const transition = reduce \? \{duration: 0\} : \{type: 'tween' as const, duration: 0\.35/, 'sin movimiento con «reducir movimiento» y menos de 500 ms');
    assert.doesNotMatch(component, /duration-(?:[6-9]\d\d|1000)/);
    assert.match(component, /<button type="button" aria-pressed=\{expanded\} aria-label=\{item\.expandLabel\}/);
    assert.match(component, /<Link href=\{item\.href\} aria-label=\{item\.linkLabel\}[\s\S]*?size-11/, 'cada foto enlaza a su producto o taller con un objetivo de 44 px');
    assert.match(component, /className="object-contain"/, 'la foto del modelo se ve completa');
    const pkg = json('../package.json');
    assert.ok(!pkg.dependencies['framer-motion'], 'la tienda ya tiene motion');
    assert.match(read('features/collections/collection-hero.tsx'), /<FluidExpandingGrid id=\{`collection-\$\{slug\}`\} items=\{gallery\} label=\{t\('hero\.gallery'\)\}\/>/);
    assert.match(read('features/collections/data.ts'), /sample: \{\.\.\.scope, take: 3\}/);
    assert.match(component, /const shown = items\.slice\(0, 3\);/);
    assert.match(read('features/seller/workshops/workshops-hero.tsx'), /<FluidExpandingGrid id="workshops-gallery" items=\{gallery\} label=\{t\('hero\.logos'\)\}\/>/);
    for (const lang of ['es', 'en', 'de']) {
        const hero = json(`features/collections/messages/${lang}.json`).Collection.hero;
        for (const key of ['gallery', 'expand', 'view']) assert.ok(hero[key], `${lang} Collection.hero.${key}`);
        const workshops = json(`features/seller/messages/${lang}.json`).Workshops.hero;
        for (const key of ['expand', 'view']) assert.ok(workshops[key], `${lang} Workshops.hero.${key}`);
    }
});

test('ECOMM-244: las tarjetas de talleres se inclinan solo con el mouse y sin «reducir movimiento»', () => {
    const tilt = read('components/ui/tilt-effect.tsx');
    assert.match(tilt, /if \(reduce \|\| event\.pointerType !== 'mouse' \|\| !ref\.current\) return;/);
    assert.match(tilt, /onPointerLeave=\{reset\}/, 'vuelve a su lugar');
    assert.match(tilt, /style=\{reduce \? undefined : \{rotateX, rotateY\}\}/);
    assert.match(read('features/seller/workshops/routes/list-page.tsx'), /<li key=\{workshop\.id\}><TiltEffect className="h-full">/);
});

test('ECOMM-244: la cinta del inicio muestra tarjetas con logo, fondo y cifras de cada taller', () => {
    const ticker = read('components/ui/wordmark-ticker.tsx');
    assert.match(ticker, /<TickerCard logo=\{logo\} focusable=\{copy === 0\}\/>/);
    assert.match(ticker, /className="absolute left-1\/2 top-1\/2 -z-10 size-48 [^"]*blur-md"/, 'el logo también va de fondo, centrado');
    const home = read('site/home/workshop-ticker.tsx');
    assert.match(home, /getWorkshopStats\(workshop\.slug, locale, currencyCode\)\.catch/, 'sin cifras, la tarjeta sigue');
    assert.match(read('features/seller/workshops/data.ts'), /search\(input: \$input\) \{ totalItems items \{ currencyCode priceWithTax/);
    for (const lang of ['es', 'en', 'de']) {
        const messages = json(`site/home/messages/${lang}.json`).Home;
        for (const key of ['tickerModels', 'tickerFrom']) assert.ok(messages[key], `${lang} Home.${key}`);
    }
});

test('ECOMM-244: «Trabaja con nosotros» sin antetítulo, título, descripción ni cinta a la vista', () => {
    const joinUs = read('site/home/join-us.tsx');
    assert.match(joinUs, /<h2 id="join-us-title" className="sr-only">\{t\('joinUs\.title'\)\}<\/h2>/, 'la sección conserva su encabezado para lectores');
    assert.doesNotMatch(joinUs, /joinUs\.eyebrow|joinUs\.intro|photo-wheel-eyebrow/);
    assert.match(joinUs, /<StepStack/, 'se mantiene el mazo de pasos');
    assert.doesNotMatch(joinUs, /marquee/, 'sin la cinta «Trabaja con nosotros»');
    assert.match(read('components/ui/step-stack.tsx'), /\{marquee && <div aria-hidden="true"/);
    for (const lang of ['es', 'en', 'de']) assert.equal(json(`site/home/messages/${lang}.json`).Home.joinUs.marquee, undefined, lang);
});
