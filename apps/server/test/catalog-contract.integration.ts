import assert from 'node:assert/strict';
import {bootstrap, runMigrations} from '@vendure/core';
import {config} from '../src/vendure-config';

// Verifica que el esquema de la API de tienda compila con el contrato tipado de calzarteCatalog
// y que el resolver respeta sus campos no nulos sobre la copia temporal de la base.
async function main() {
    assert.match(process.env.MARKETPLACE_TEST_DB || '', /^vendure_mq_test_\d+$/);
    assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database = process.env.MARKETPLACE_TEST_DB;
    const port = 3900 + Math.floor(Math.random() * 90);
    (config.apiOptions as any).port = port;
    await runMigrations(config);
    const app = await bootstrap(config);
    try {
        const call = async (query: string, variables?: object) => (await fetch(`http://127.0.0.1:${port}/shop-api`, {
            method: 'POST', headers: {'content-type': 'application/json', 'apollo-require-preflight': 'true'}, body: JSON.stringify({query, variables}),
        })).json() as Promise<{data?: any; errors?: Array<{message: string}>}>;
        const fields = `items{id productId sku name slug image priceWithTax currency stockAvailable channelCode workshop municipalVerified size lengthMm color material sole shelves}
            totalItems workshops{code name} filters{talla color capellada suela horma} elapsedMs`;
        const result = await call(`query($input:SearchInput!){calzarteCatalog(input:$input){${fields}}}`, {input: {take: 5, skip: 0, groupByProduct: false}});
        assert.equal(result.errors, undefined, JSON.stringify(result.errors));
        const catalog = result.data.calzarteCatalog;
        assert.ok(Array.isArray(catalog.items) && Array.isArray(catalog.workshops));
        assert.equal(typeof catalog.totalItems, 'number');
        assert.equal(typeof catalog.elapsedMs, 'number');
        for (const key of ['talla', 'color', 'capellada', 'suela', 'horma']) assert.ok(Array.isArray(catalog.filters[key]), key);
        // El antiguo escalar JSON ya no admite consultar sin selección de campos.
        const legacy = await call('query($input:SearchInput!){calzarteCatalog(input:$input)}', {input: {take: 1}});
        assert.ok(legacy.errors?.length, 'La consulta sin selección debe rechazarse');
        const filters = await call('{footwearFilterValues{talla color capellada suela horma}}');
        assert.equal(filters.errors, undefined, JSON.stringify(filters.errors));
        console.log(`calzarteCatalog tipado correcto: ${catalog.items.length} variantes de ${catalog.totalItems}.`);
    } finally { await app.close(); }
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
