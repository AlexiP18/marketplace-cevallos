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
