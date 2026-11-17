const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { WholesaleQuoteFaqs1791777600000 } = require('../src/migrations/1791777600000-wholesale-quote-faqs');
const { validateFaqInput } = require('../src/plugins/support/support-rules');

test('las preguntas frecuentes de compra al por mayor pasan a cotización, sin pisar respuestas editadas (ECOMM-91)', async () => {
    const queries = [];
    const runner = { query: async (sql, params) => { queries.push({ sql, params }); } };
    const migration = new WholesaleQuoteFaqs1791777600000();
    await migration.up(runner);
    assert.equal(queries.length, 2);
    for (const { sql, params: [question, before, after] } of queries) {
        assert.match(sql, /SET "answer" = \$3[\s\S]*"question" = \$1 AND "answer" = \$2/, 'solo si la respuesta sigue siendo la original');
        assert.equal(validateFaqInput({ audience: 'BUYER', category: 'General', question, answer: after }).error, undefined, question);
        assert.doesNotMatch(after, /agrégala al carrito|Necesitas tu cédula|es obligatoria/);
        assert.ok(before.length > 0);
    }
    assert.match(queries[1].params[2], /Cotizar curva por WhatsApp[\s\S]*Compra al detal/);
    queries.length = 0;
    await migration.down(runner);
    assert.match(queries[0].sql, /SET "answer" = \$2[\s\S]*"answer" = \$3/, 'al revertir, solo las que siguen con el texto nuevo');
    assert.equal(fs.readFileSync(path.join(__dirname, '../src/migrations/1791777600000-wholesale-quote-faqs.ts'), 'utf8').match(/^export /gm).length, 1, 'TypeORM instancia cada exportación');
});

test('ECOMM-93 encadena las respuestas de ECOMM-91: sin precios y con cédula o RUC para cotizar', async () => {
    const { WholesaleQuoteIdentificationFaqs1791777700000 } = require('../src/migrations/1791777700000-wholesale-quote-identification-faqs');
    const previous = [];
    await new WholesaleQuoteFaqs1791777600000().up({ query: async (sql, params) => { previous.push(params); } });
    const queries = [];
    await new WholesaleQuoteIdentificationFaqs1791777700000().up({ query: async (sql, params) => { queries.push({ sql, params }); } });
    assert.equal(queries.length, 2);
    for (const [index, { sql, params: [question, before, after] }] of queries.entries()) {
        assert.equal(question, previous[index][0]);
        assert.equal(before, previous[index][2], 'parte del texto que dejó ECOMM-91');
        assert.match(sql, /"answer" = \$2/, 'no pisa respuestas editadas');
        assert.equal(validateFaqInput({ audience: 'BUYER', category: 'General', question, answer: after }).error, undefined, question);
        assert.match(after, /cédula o RUC|cédula o el RUC|necesaria para cotizar/);
    }
    assert.match(queries[1].params[2], /no se muestran precios[\s\S]*precio mayorista por contacto directo/);
    assert.equal(fs.readFileSync(path.join(__dirname, '../src/migrations/1791777700000-wholesale-quote-identification-faqs.ts'), 'utf8').match(/^export /gm).length, 1);
});
