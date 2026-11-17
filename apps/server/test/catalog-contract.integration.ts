import assert from 'node:assert/strict';
import {bootstrap, ProductVariant, runMigrations, TransactionalConnection} from '@vendure/core';
import {config} from '../src/vendure-config';
import {footwearCategoryFilter} from '../src/plugins/footwear-catalog/footwear-category.filter';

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
        // ECOMM-80: valores de una categoría y de un taller, con los colores que registraron los talleres.
        const scoped = await call('query($slug:String,$workshop:String){c:footwearFilterValues(collectionSlug:$slug){talla colors{value name hex}} w:footwearFilterValues(workshop:$workshop){colors{value name hex}}}', {slug: 'calzado', workshop: 'nike'});
        assert.equal(scoped.errors, undefined, JSON.stringify(scoped.errors));
        for (const color of [...scoped.data.c.colors, ...scoped.data.w.colors]) {
            assert.ok(color.value && color.name, JSON.stringify(color));
            assert.ok(color.hex === null || /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(color.hex), color.hex);
        }
        const tooLong = await call('query($slug:String){footwearFilterValues(collectionSlug:$slug){talla}}', {slug: 'x'.repeat(201)});
        assert.match(tooLong.errors?.[0]?.message ?? '', /Categoría inválida/);
        // El filtro de categoría produce SQL válido en Postgres y coincide con la regla (sin tipo = Adulto, sin género = Unisex).
        const connection = app.get(TransactionalConnection).rawConnection;
        const categoryIds = async (args: Array<{name: string; value: string}>) => (await footwearCategoryFilter.apply(
            connection.getRepository(ProductVariant).createQueryBuilder('productVariant').select('productVariant.id', 'id'), args).getRawMany()).map(row => Number(row.id)).sort((a, b) => a - b);
        const expectedIds = async (where: string) => (await connection.query(`SELECT v.id FROM product_variant v JOIN product p ON p.id = v."productId"
            WHERE p."deletedAt" IS NULL AND ${where} ORDER BY v.id`)).map((row: {id: number}) => Number(row.id));
        const genero = `coalesce(nullif(btrim(p."customFieldsGenero"), ''), 'Unisex')`, tipo = `coalesce(nullif(btrim(p."customFieldsTipo"), ''), 'Adulto')`;
        assert.deepEqual(await categoryIds([{name: 'generos', value: '["Hombre","Unisex"]'}, {name: 'tipos', value: '["Adulto","Teen"]'}, {name: 'estilos', value: '[]'}]),
            await expectedIds(`${genero} IN ('Hombre','Unisex') AND ${tipo} IN ('Adulto','Teen')`));
        assert.deepEqual(await categoryIds([{name: 'tipos', value: '["Nino"]'}, {name: 'estilos', value: '["Escolares"]'}]),
            await expectedIds(`${tipo} = 'Nino' AND p."customFieldsEstilo" = 'Escolares'`));
        assert.deepEqual(await categoryIds([]), await expectedIds('TRUE'));
        // ECOMM-81: varias tallas a la vez devuelven la unión de cada talla, sin errores de SQL.
        const sizeCount = async (footwear: object) => {
            const found = await call('query($input:SearchInput!){search(input:$input){totalItems}}', {input: {collectionSlug: 'calzado', groupByProduct: true, take: 1, footwear}});
            assert.equal(found.errors, undefined, JSON.stringify(found.errors));
            return found.data.search.totalItems as number;
        };
        const [small, large, both] = [await sizeCount({talla: '24'}), await sizeCount({talla: '40'}), await sizeCount({tallas: ['24', '40']})];
        assert.ok(both >= Math.max(small, large) && both <= small + large, `${small} + ${large} → ${both}`);
        console.log(`calzarteCatalog tipado correcto: ${catalog.items.length} variantes de ${catalog.totalItems}.`);
    } finally { await app.close(); }
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
