import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/support/contact-links.ts', import.meta.url), 'utf8');
// ECOMM-194: el módulo importa lib/whatsapp-link.mjs; desde una URL data: el import relativo se resuelve con la ruta del archivo.
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText
    .replace("'../../lib/whatsapp-link.mjs'", `'${new URL('../../src/lib/whatsapp-link.mjs', import.meta.url)}'`);
const {supportContactLinks, groupFaqs} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('los contactos de soporte se enlazan solo con datos válidos (ECOMM-85)', () => {
    assert.deepEqual(supportContactLinks({email: 'soporte@calzarte.ec', phone: '03 274 1234', whatsapp: '096 264 6958', hours: 'Lunes'}), [
        {kind: 'email', href: 'mailto:soporte@calzarte.ec', label: 'soporte@calzarte.ec'},
        {kind: 'phone', href: 'tel:+59332741234', label: '03 274 1234'},
        {kind: 'whatsapp', href: 'https://wa.me/593962646958', label: '096 264 6958'},
    ]);
    assert.deepEqual(supportContactLinks({email: 'x"@y', phone: '123', whatsapp: '03 274 1234', hours: null}), [], 'un fijo no es WhatsApp');
    assert.deepEqual(supportContactLinks(null), []);
});

test('agrupa las preguntas por tema en el orden en que aparecen', () => {
    const faqs = [{id: '1', category: 'Pagos', question: 'a', answer: 'x'}, {id: '2', category: 'Cuenta', question: 'b', answer: 'x'}, {id: '3', category: 'Pagos', question: 'c', answer: 'x'}];
    assert.deepEqual(groupFaqs(faqs).map(group => [group.category, group.items.map(item => item.id)]), [['Pagos', ['1', '3']], ['Cuenta', ['2']]]);
});

test('la página de ayuda tiene ruta propia y enlaces desde la barra, el menú, el pie y la ficha', () => {
    assert.equal(read('app/[locale]/help/page.tsx').trim(), "export {default, generateMetadata} from '@/features/support/routes/page';");
    const page = read('features/support/routes/page.tsx');
    assert.match(page, /\{links\.length > 0 && <aside/, 'sin contactos no hay sección de soporte');
    assert.match(page, /buyer.*seller.*supportContact/s);
    assert.match(read('features/support/data.ts'), /'use cache';\s*cacheLife\('minutes'\);\s*cacheTag\('support'\);/);
    assert.match(read('site/navigation/navbar.tsx'), /href="\/help"[^>]*><LifeBuoy/);
    assert.match(read('site/navigation/navbar/mobile-nav.tsx'), /href="\/help"/);
    assert.match(read('site/footer.tsx'), /href="\/help"/);
    assert.match(read('features/products/routes/page.tsx'), /<Link href="\/help"[^>]*>\{t\('faq\.more'\)\}<\/Link>/);
    assert.match(read('site/i18n/messages.ts'), /supportMessageLoaders,/);
});

test('los textos de ayuda existen en los tres idiomas', () => {
    const keys = locale => Object.keys(JSON.parse(read(`features/support/messages/${locale}.json`)).Support).sort();
    assert.deepEqual(keys('en'), keys('es'));
    assert.deepEqual(keys('de'), keys('es'));
    for (const locale of ['es', 'en', 'de']) {
        assert.ok(JSON.parse(read(`site/navigation/messages/${locale}.json`)).Navigation.help, locale);
        assert.ok(JSON.parse(read(`site/messages/${locale}.json`)).Footer.help, locale);
        assert.ok(JSON.parse(read(`features/products/messages/${locale}.json`)).Product.faq.more, locale);
    }
});
