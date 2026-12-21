import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));

// ECOMM-245 quitó la galería que se expande de los encabezados (requisito eliminado); sus pruebas salen con ella.
test('ECOMM-245: la galería que se expande ya no está en el código', () => {
    assert.throws(() => read('components/ui/fluid-expanding-grid.tsx'), {code: 'ENOENT'});
    assert.throws(() => read('components/ui/fluid-grid-layout.ts'), {code: 'ENOENT'});
    assert.doesNotMatch(read('features/collections/collection-hero.tsx'), /FluidExpandingGrid/);
    assert.doesNotMatch(read('features/seller/workshops/workshops-hero.tsx'), /FluidExpandingGrid/);
    assert.ok(!json('../package.json').dependencies['framer-motion'], 'la tienda sigue usando motion');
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
