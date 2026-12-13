import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-213: las preguntas se buscan sin tildes y se filtran por tema de cada público', async () => {
    const {searchFaqs, topicOf} = await import('../../src/features/support/faq-search.ts');
    const faqs = [
        {id: '1', category: 'Pagos', question: '¿Cómo pago?', answer: 'Por transferencia.', audience: 'buyer'},
        {id: '2', category: 'Envíos', question: '¿Cuánto tarda el envío?', answer: 'Depende del taller.', audience: 'buyer'},
        {id: '3', category: 'Pagos', question: '¿Cuándo cobro?', answer: 'Al aprobar la transferencia.', audience: 'seller'},
    ];
    const ids = (query, topic = null) => searchFaqs(faqs, query, topic).map(faq => faq.id);
    assert.deepEqual(ids('ENVIO'), ['2']);
    assert.deepEqual(ids('transferencia'), ['1', '3'], 'también busca en la respuesta');
    assert.deepEqual(ids('', topicOf(faqs[0])), ['1'], '«Pagos» de compradores no mezcla el de talleres');
    assert.deepEqual(ids('transferencia', 'seller:Pagos'), ['3']);
    assert.deepEqual(ids('nada'), []);
});

test('ECOMM-213: las respuestas cerradas siguen en la página y cada pregunta tiene enlace', () => {
    const browser = read('features/support/components/faq-browser.tsx');
    assert.match(browser, /<AccordionPrimitive\.Root hiddenUntilFound/);
    assert.match(browser, /id=\{`faq-\$\{faq\.id\}`\}/);
    assert.match(browser, /state === 'failed' \? 'linkFailed'/, 'si no se pudo copiar, lo dice');
});
