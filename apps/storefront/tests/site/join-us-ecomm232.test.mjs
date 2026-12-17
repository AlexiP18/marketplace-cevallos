import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('«Trabaja con nosotros» cuenta los pasos del registro de taller y termina en el registro (ECOMM-232)', () => {
    const joinUs = read('site/home/join-us.tsx');
    assert.match(joinUs, /export const JOIN_STEPS = \['place', 'business', 'tax', 'admin', 'payments', 'review'\] as const;/);
    // Los pasos 2 a 5 son los del formulario real.
    const form = read('features/seller/seller-registration-form.tsx');
    for (const key of ['stepBusiness', 'stepTax', 'stepAdmin', 'stepPayments']) assert.match(form, new RegExp(`t\\('${key}'\\)`));
    assert.match(joinUs, /<Link href="\/seller-registration"/);
    assert.match(joinUs, /\{t\('sellAction'\)\}/);
    const page = read('site/home/retail-page.tsx');
    assert.match(page, /<Suspense><JoinUs\/><\/Suspense>/);
    assert.doesNotMatch(page, /maker-invitation/, 'reemplaza a la invitación anterior');
    for (const lang of ['es', 'en', 'de']) {
        const {joinUs: texts} = JSON.parse(read(`site/home/messages/${lang}.json`)).Home;
        // ECOMM-244: sin antetítulo, descripción ni cinta; el título queda para lectores de pantalla.
        for (const key of ['title', 'stepLabel']) assert.ok(texts[key], `${lang} ${key}`);
        for (const step of ['place', 'business', 'tax', 'admin', 'payments', 'review']) {
            assert.ok(texts.steps[step]?.title && texts.steps[step]?.line, `${lang} ${step}`);
        }
    }
});

test('el mazo sigue al desplazamiento, se detiene al asentarse y tiene versión sin movimiento', () => {
    const stack = read('components/ui/step-stack.tsx');
    assert.match(stack, /if \(visible && moving\) raf = requestAnimationFrame\(frame\);\s*else running = false;/, 'sin cuadros en reposo');
    assert.match(stack, /window\.addEventListener\('scroll', wake, \{passive: true\}\);/);
    assert.doesNotMatch(stack, /clock|Math\.sin\(clock/, 'sin deriva ni balanceo continuos');
    assert.match(stack, /if \(matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\) return;/);
    assert.match(stack, /className=\{`relative motion-reduce:hidden \$\{className\}`\}/);
    assert.match(stack, /<div className="hidden motion-reduce:block">\{still\}<\/div>/);
    // El mazo es decorativo; los lectores reciben la lista de pasos.
    assert.match(stack, /<div data-deck="" className="[^"]*" style=\{\{perspectiveOrigin: '0 0'\}\} aria-hidden="true">/);
    assert.match(stack, /<ol className="sr-only">\{steps\.map\(\(s, i\) => <li key=\{i\}>\{s\.label\}<\/li>\)\}<\/ol>/);
    assert.doesNotMatch(stack, /fonts\.googleapis/);
});
