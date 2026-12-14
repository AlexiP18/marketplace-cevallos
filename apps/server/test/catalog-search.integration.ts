import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {bootstrapWorker, ConfigService, runMigrations, ChannelService, ProductService, ProductVariantService, ProductOptionGroupService, ProductOptionService, RequestContextService, TransactionalConnection, User, Injector} from '@vendure/core';
import {config} from '../src/vendure-config';
import {LogicalOperator} from '@vendure/common/lib/generated-types';
import {CatalogAttribute, normalizedFootwearFilters} from '../src/plugins/footwear-catalog/services/catalog-attribute';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {PublicCatalogService} from '../src/plugins/footwear-catalog/services/public-catalog.service';
import {ModuleRef} from '@nestjs/core';
import { receiveOnShelf } from './support/receive-on-shelf';

async function main() {
    assert.match(process.env.MARKETPLACE_TEST_DB || '', /^vendure_mq_test_\d+$/);
    assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database = process.env.MARKETPLACE_TEST_DB;
    await runMigrations(config);
    const worker = await bootstrapWorker(config); await worker.startJobQueue();
    const app = worker.app;
    try {
        const connection = app.get(TransactionalConnection), channels = app.get(ChannelService);
        const user = await connection.rawConnection.getRepository(User).findOneOrFail({where: {identifier: process.env.SUPERADMIN_USERNAME}, relations: ['roles.channels']});
        const ctx = await app.get(RequestContextService).create({apiType: 'shop', channelOrToken: await channels.getDefaultChannel(), user});
        const sellers = await connection.rawConnection.query('SELECT "channelId" AS id FROM seller_profile WHERE status=\'ACTIVE\' ORDER BY id LIMIT 2');
        assert.equal(sellers.length, 2);
        const sellerCtx = ctx.copy(); (sellerCtx as any)._channel = await channels.findOne(ctx, sellers[0].id);
        const otherCtx = ctx.copy(); (otherCtx as any)._channel = await channels.findOne(ctx, sellers[1].id);
        const stamp = Date.now();
        const product = await app.get(ProductService).create(sellerCtx, {translations: [{languageCode: ctx.languageCode, name: 'Calzado índice', slug: `catalog-${stamp}`, description: 'Calzado artesanal'}], customFields: {capellada: ['Cuero'], suela: ['TR']}});
        const groups = app.get(ProductOptionGroupService), options = app.get(ProductOptionService);
        const size = await groups.create(sellerCtx, {code: `calzado-talla-${stamp}`, translations: [{languageCode: ctx.languageCode, name: 'Talla'}]});
        const cut = await groups.create(sellerCtx, {code: `calzado-capellada-${stamp}`, translations: [{languageCode: ctx.languageCode, name: 'Capellada'}]});
        for (const group of [size, cut]) await app.get(ProductService).addOptionGroupToProduct(sellerCtx, product.id, group.id);
        async function option(group: any, name: string) { return options.create(sellerCtx, group, {code: name.toLowerCase(), translations: [{languageCode: ctx.languageCode, name}]}); }
        const s38 = await option(size, '38'), s39 = await option(size, '39'), leather = await option(cut, 'Cuero'), synthetic = await option(cut, 'Sintético');
        const variants = await app.get(ProductVariantService).create(sellerCtx, [
            {productId: product.id, sku: '', price: 1000, optionIds: [s38.id, leather.id], translations: [{languageCode: ctx.languageCode, name: '38 Cuero'}], customFields: {colores: [{nombre: 'Rojo', codigo: '#FF0000'}]}},
            {productId: product.id, sku: '', price: 2000, optionIds: [s39.id, synthetic.id], translations: [{languageCode: ctx.languageCode, name: '39 Sintético'}], customFields: {colores: [{nombre: 'Azul', codigo: '#0000FF'}]}},
        ]);
        const sql = connection.rawConnection.query.bind(connection.rawConnection);
        const catalog = app.get(CatalogAttribute);
        // Worker boot also initializes the configured strategy; initialize explicitly if no Shop resolver was created.
        await catalog.init(new Injector(app.get(ModuleRef)));
        // Crear productos, variantes o stock encola trabajos de DefaultSearchPlugin («update-search-index») que reescriben
        // search_index_item en segundo plano. La prueba escribe sus propias filas del índice: espera a que esos trabajos
        // terminen antes de escribirlas, o uno tardío las sobrescribe (falla intermitente de getCollectionIds, ECOMM-182).
        const jobs = app.get(ConfigService).jobQueueOptions.jobQueueStrategy as any;
        async function waitForSearchIndex() {
            const deadline = Date.now() + 60000;
            // Tres lecturas seguidas sin trabajos pendientes: el evento que encola el trabajo puede llegar unos milisegundos tarde.
            for (let quiet = 0; quiet < 3;) {
                assert.ok(Date.now() < deadline, 'La cola update-search-index no terminó en 60 s');
                const {totalItems} = await jobs.findMany({take: 1, filter: {queueName: {eq: 'update-search-index'}, isSettled: {eq: false}}});
                quiet = totalItems ? 0 : quiet + 1;
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
        await waitForSearchIndex();
        const [template] = await sql('SELECT to_jsonb(si) AS row FROM search_index_item si LIMIT 1');
        assert.ok(template);
        async function index(ids: number[]) {
            // Reemplaza la fila que haya dejado el índice nativo en este canal e idioma: la prueba controla su contenido.
            await sql('DELETE FROM search_index_item WHERE "productVariantId"=ANY($1::int[]) AND "channelId"=$2 AND "languageCode"=$3', [ids, ctx.channelId, ctx.languageCode]);
            await sql(`INSERT INTO search_index_item SELECT projected.* FROM product_variant v
                CROSS JOIN LATERAL jsonb_populate_record(NULL::search_index_item,$1::jsonb || jsonb_build_object(
                'productVariantId',v.id,'productId',v."productId",'sku',v.sku,'productName','Calzado índice','productVariantName','Variante','enabled',true,
                'languageCode',$3::text,'channelId',$4::integer,'channelIds',$4::text,'price',1000,'priceWithTax',1000,
                'description','Calzado artesanal','facetIds','','facetValueIds','','collectionIds','','collectionSlugs','')) projected
                WHERE v.id=ANY($2::int[]) ON CONFLICT DO NOTHING`, [template.row, ids, ctx.languageCode, ctx.channelId]);
        }
        await index(variants.map(v => Number(v.id)));
        const filter = {talla: '38', color: 'ROJO', capellada: 'Cuero', suela: 'TR'};
        const attributes = (await sql('SELECT attributes FROM footwear_catalog_attribute WHERE "variantId"=$1', [variants[0].id]))[0].attributes;
        for (const [key, value] of Object.entries(normalizedFootwearFilters(filter))) assert.ok(value.every(item => attributes[key]?.includes(item)), `Proyección ${key}: ${JSON.stringify(attributes)}`);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 1, JSON.stringify(await sql('SELECT p.enabled AS product,v.enabled AS variant,si.* FROM product_variant v JOIN product p ON p.id=v."productId" LEFT JOIN search_index_item si ON si."productVariantId"=v.id WHERE v.id=$1', [variants[0].id])));
        assert.equal(await catalog.getTotalCount(ctx, {footwear: {...filter, talla: '39'}}, true), 0, 'No combinar atributos de variantes distintas');
        assert.equal(await catalog.getTotalCount(otherCtx, {footwear: filter}, true), 0, 'No filtrar otro canal');
        const found = await catalog.getSearchResults(ctx, {footwear: filter, groupByProduct: true}, true);
        assert.equal(String(found[0].productId), String(product.id));
        assert.equal((found[0].price as any).min, 1000);
        const shared = {footwear: filter,groupByProduct:true};
        const runSearch = (catalog as any).runSearch.bind(catalog);
        let statements = 0;
        (catalog as any).runSearch = (...args: any[]) => {statements++; return runSearch(...args);};
        await Promise.all([catalog.getSearchResults(ctx,shared,true),catalog.getTotalCount(ctx,shared,true),catalog.getFacetValueIds(ctx,shared,true),catalog.getCollectionIds(ctx,shared,true)]);
        assert.equal(statements,1,'Una sola consulta para una búsqueda y sus metadatos');
        assert.equal(await catalog.getTotalCount(otherCtx,shared,true),0);
        assert.equal(statements,2,'El resultado no se comparte entre contextos/canales');
        (catalog as any).runSearch = runSearch;
        assert.equal((await catalog.getSearchResults(ctx,{footwear:filter,groupByProduct:true,skip:1,take:1},true)).length,0);
        assert.equal(await catalog.getTotalCount(ctx,{footwear:filter,groupByProduct:true,skip:1,take:1},true),1);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, term: 'artesanal'}, true), 1, 'Conservar búsqueda en descripción');
        assert.deepEqual(await catalog.getFacetValueIds(ctx, {footwear: filter}, true), new Map());
        assert.deepEqual(await catalog.getCollectionIds(ctx, {footwear: filter}, true), new Map());
        await sql('UPDATE search_index_item SET "facetValueIds"=\'1,2\',"collectionIds"=\'10,20\',"collectionSlugs"=\'mujer,calzado\' WHERE "productVariantId"=$1', [variants[0].id]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, facetValueFilters: [{or:['2','3']}]}, true), 1);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, facetValueIds:['0','1'],facetValueOperator:LogicalOperator.OR}, true), 1);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, facetValueIds:['0','1'],facetValueOperator:LogicalOperator.AND}, true), 0);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, collectionId:'10',collectionIds:['20']}, true), 1);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter, collectionId:'99',collectionIds:['10']}, true), 0);
        assert.deepEqual(await catalog.getCollectionIds(ctx, {footwear: filter,groupByProduct:true}, true), new Map([['10',1],['20',1]]));
        await sql('UPDATE search_index_item SET "facetValueIds"=\'\',"collectionIds"=\'\',"collectionSlugs"=\'\' WHERE "productVariantId"=$1', [variants[0].id]);
        // ECOMM-109: la horma ya no existe; el filtro antiguo se acepta pero no filtra y sus valores salen vacíos.
        assert.deepEqual((await catalog.filterValues(ctx)).horma, []);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: {...filter, horma: 'Anatomica'} as any}, true), 1);
        assert.throws(() => normalizedFootwearFilters({suela: 'x'.repeat(101)}));
        assert.throws(() => normalizedFootwearFilters({talla: {} as any}));
        // Projection changes must commit/roll back with the source, without relying on an indexing job.
        await assert.rejects(connection.withTransaction(sellerCtx, async tx => {
            await connection.getRepository(tx, 'Product').query('UPDATE product SET "customFieldsSuela"=\'["Prueba"]\' WHERE id=$1', [product.id]);
            const [row] = await connection.getRepository(tx, 'Product').query('SELECT attributes FROM footwear_catalog_attribute WHERE "variantId"=$1', [variants[0].id]);
            assert.deepEqual(row.attributes.suela, ['prueba']); throw new Error('rollback de prueba');
        }), /rollback de prueba/);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 1);
        await sql('UPDATE product_option_translation SET name=\'Nobuk\' WHERE "baseId"=$1', [leather.id]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 0);
        await sql('UPDATE product_option_translation SET name=\'Cuero\' WHERE "baseId"=$1', [leather.id]);
        await sql('DELETE FROM product_variant_options_product_option WHERE "productVariantId"=$1 AND "productOptionId"=$2', [variants[0].id, s38.id]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 0);
        await sql('INSERT INTO product_variant_options_product_option VALUES ($1,$2)', [variants[0].id, s38.id]);
        await sql('UPDATE product SET enabled=false WHERE id=$1', [product.id]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 0);
        await sql('UPDATE product SET enabled=true WHERE id=$1', [product.id]);
        await sql('DELETE FROM product_variant_channels_channel WHERE "productVariantId"=$1 AND "channelId"=$2', [variants[0].id, ctx.channelId]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 0, 'Retirar publicación sin esperar al índice nativo');
        await sql('INSERT INTO product_variant_channels_channel VALUES ($1,$2)', [variants[0].id, ctx.channelId]);
        await sql('UPDATE product_option SET "deletedAt"=now() WHERE id=$1', [s38.id]);
        assert.equal(await catalog.getTotalCount(ctx, {footwear: filter}, true), 0);
        await sql('UPDATE product_option SET "deletedAt"=NULL WHERE id=$1', [s38.id]);

        const publicCatalog = app.get(PublicCatalogService);
        const [workshop] = await sql('SELECT code FROM channel WHERE id=$1', [sellerCtx.channelId]);
        const publicResult = await publicCatalog.list(ctx, {footwear: filter, workshop: workshop.code});
        assert.equal(publicResult.items.length, 1, 'Catálogo público con filtros reales');
        assert.equal(publicResult.items[0].channelCode, workshop.code);
        assert.equal(publicResult.items[0].lengthMm, null, 'No inventar equivalencias de talla');
        assert.equal(publicResult.items[0].municipalVerified, false, 'No inventar un sello municipal');
        assert.equal((await publicCatalog.list(otherCtx, {footwear: filter})).items.length, 0, 'No filtrar variantes de otro canal');
        assert.equal((await publicCatalog.list(ctx, {footwear: filter,workshop:'no-such-workshop'})).items.length, 0);
        await assert.rejects(publicCatalog.list(ctx,{term:'x'.repeat(101)}));

        const warehouse = app.get(WarehouseService);
        const shelf = await connection.withTransaction(sellerCtx,tx=>warehouse.createShelf(tx,{code:`CATALOG-${stamp}`}));
        await sql('UPDATE product_variant SET "trackInventory"=\'TRUE\',"useGlobalOutOfStockThreshold"=false,"outOfStockThreshold"=0 WHERE id=ANY($1::int[])',[variants.map(v=>Number(v.id))]);
        await receiveOnShelf(connection, warehouse, sellerCtx, {variantId:variants[0].id,shelf,quantity:2});
        await waitForSearchIndex();
        await sql('UPDATE search_index_item SET "inStock"=true WHERE "productId"=$1',[product.id]);
        const liveFilter = {workshop:workshop.code,term:'Calzado índice',inStock:true};
        assert.equal((await publicCatalog.list(ctx,liveFilter)).totalItems,1,'Filtrar saldo real aunque el índice marque todo disponible');
        const livePage = await publicCatalog.list(ctx,{...liveFilter,skip:1,take:1});
        assert.equal(livePage.items.length,0);assert.equal(livePage.totalItems,1,'Filtrar stock antes de paginar y contar');
        await sql('UPDATE stock_level SET "stockAllocated"="stockOnHand" WHERE "productVariantId"=$1',[variants[0].id]);
        assert.equal((await publicCatalog.list(ctx,liveFilter)).totalItems,0,'Una reserva se refleja sin esperar el índice');
        await sql('UPDATE stock_level SET "stockAllocated"=0 WHERE "productVariantId"=$1',[variants[0].id]);
        await sql('UPDATE product_variant SET "outOfStockThreshold"=2 WHERE id=$1',[variants[0].id]);
        assert.equal((await publicCatalog.list(ctx,liveFilter)).totalItems,0,'Respetar el umbral de venta de Vendure');
        await sql('UPDATE product_variant SET "outOfStockThreshold"=0,"trackInventory"=\'FALSE\' WHERE id=$1',[variants[0].id]);
        assert.equal((await publicCatalog.list(ctx,liveFilter)).totalItems,0,'Stock sin seguimiento requiere consulta al taller');
        await sql('UPDATE product_variant SET "trackInventory"=\'TRUE\' WHERE id=$1',[variants[0].id]);

        if (process.env.CATALOG_FUNCTIONAL_ONLY === '1') {console.log('PASS: filtros, sincronización, rollback, canales, paginación y consulta compartida por búsqueda.'); return;}

        const count = 20000;
        // Bulk fixture only: compute the same projection once after loading sources; synchronization was tested above.
        await sql('ALTER TABLE product_variant DISABLE TRIGGER footwear_variant_attributes');
        await sql('ALTER TABLE product_variant_options_product_option DISABLE TRIGGER footwear_variant_options');
        const seeded = await sql(`WITH template AS (SELECT to_jsonb(v) AS row FROM product_variant v WHERE id=$1), inserted AS (
            INSERT INTO product_variant SELECT projected.* FROM template CROSS JOIN generate_series(1,$3::int) n
                CROSS JOIN LATERAL jsonb_populate_record(NULL::product_variant,row || jsonb_build_object(
                'id',nextval(pg_get_serial_sequence('product_variant','id')),'sku','PERF-'||$2::text||'-'||n::text,
                'customFieldsColores',jsonb_build_array(jsonb_build_object('nombre',CASE WHEN n%100=0 THEN 'Rojo' ELSE 'Azul' END))
            )) projected RETURNING id)
            SELECT array_agg(id) AS ids FROM inserted`, [variants[0].id, stamp, count]);
        const ids: number[] = seeded[0].ids;
        await sql('INSERT INTO product_variant_channels_channel SELECT unnest($1::int[]),$2', [ids, ctx.channelId]);
        await sql('INSERT INTO product_variant_options_product_option SELECT unnest($1::int[]),unnest($2::int[])', [ids, ids.map(() => Number(s38.id))]);
        await sql('INSERT INTO product_variant_options_product_option SELECT unnest($1::int[]),unnest($2::int[])', [ids, ids.map(() => Number(leather.id))]);
        await sql('ANALYZE product_variant');
        await sql('ANALYZE product_variant_options_product_option');
        await sql('INSERT INTO footwear_catalog_attribute SELECT id,footwear_attributes_for(id) FROM product_variant WHERE id=ANY($1::int[])', [ids]);
        await sql('ALTER TABLE product_variant ENABLE TRIGGER footwear_variant_attributes');
        await sql('ALTER TABLE product_variant_options_product_option ENABLE TRIGGER footwear_variant_options');
        await index(ids);
        for (const table of ['footwear_catalog_attribute', 'product_variant', 'product', 'product_variant_channels_channel', 'search_index_item']) await sql(`ANALYZE ${table}`);
        await sql('VACUUM (ANALYZE) footwear_catalog_attribute');
        const plan = await (catalog as any).query(ctx, {footwear: filter}, true).select('si.productVariantId').getQueryAndParameters();
        const explained = (await sql('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+plan[0], plan[1]))[0]['QUERY PLAN'][0];
        if (process.env.CATALOG_REPORT) await writeFile(process.env.CATALOG_REPORT+'.plan.json', JSON.stringify(explained,null,2)+'\n');
        assert.match(JSON.stringify(explained), /footwear_catalog_attributes_gin/, 'El plan real debe elegir GIN sin desactivar Seq Scan');
        async function search() {
            const input = {footwear: filter, take: 12, groupByProduct: true};
            const start = performance.now();
            const [items, total] = await Promise.all([catalog.getSearchResults(ctx,input,true),catalog.getTotalCount(ctx,input,true),catalog.getFacetValueIds(ctx,input,true),catalog.getCollectionIds(ctx,input,true)]);
            assert.equal(items.length,1); assert.equal(total,1);
            return performance.now()-start;
        }
        for (let i=0;i<10;i++) await search();
        const times=[]; for (let i=0;i<100;i++) times.push(await search());
        times.sort((a,b)=>a-b);
        const report={measuredAt:new Date().toISOString(),scope:'Real search strategy: results, count, facets and collections. Excludes HTTP. 20000 generated variants of one product plus functional fixtures; 1% selectivity. No forced planner settings.',variants:count,samples:100,p50Ms:times[49],p95Ms:times[94],maxMs:times[99],explain:explained};
        console.log('CATALOG_RESULT '+JSON.stringify(report));
        if (process.env.CATALOG_REPORT) await writeFile(process.env.CATALOG_REPORT,JSON.stringify(report,null,2)+'\n');
        assert.ok(report.p95Ms<=85, `Catálogo p95=${report.p95Ms.toFixed(2)}ms supera 85ms`);

        // ECOMM-182: filtro `inStock` del catálogo público y actualización de atributos con la misma cardinalidad.
        const [{location}] = await sql('SELECT "stockLocationId" AS location FROM warehouse_shelf WHERE id=$1',[shelf.id]);
        await sql('INSERT INTO product_variant_channels_channel SELECT unnest($1::int[]),$2 ON CONFLICT DO NOTHING',[ids,sellerCtx.channelId]);
        await sql('INSERT INTO stock_level("stockOnHand","stockAllocated","productVariantId","stockLocationId") SELECT CASE WHEN n%2=0 THEN 5 ELSE 0 END,0,id,$2 FROM unnest($1::int[]) WITH ORDINALITY AS v(id,n) ON CONFLICT ("productVariantId","stockLocationId") DO UPDATE SET "stockOnHand"=excluded."stockOnHand","stockAllocated"=0',[ids,location]);
        for (const table of ['product_variant_channels_channel','stock_level']) await sql(`ANALYZE ${table}`);
        const summary = (values:number[]) => {const v=[...values].sort((x,y)=>x-y);return {samples:v.length,p50Ms:v[Math.ceil(v.length*.5)-1],p95Ms:v[Math.ceil(v.length*.95)-1],maxMs:v[v.length-1]};};
        const stockInput = () => ({footwear:filter,take:12,groupByProduct:true,publicCatalog:true,inStock:true});
        async function searchInStock() {
            const input=stockInput(),start=performance.now();
            const [items,total]=await Promise.all([catalog.getSearchResults(ctx,input,true),catalog.getTotalCount(ctx,input,true),catalog.getFacetValueIds(ctx,input,true),catalog.getCollectionIds(ctx,input,true)]);
            const ms=performance.now()-start;
            assert.equal(items.length,1);assert.equal(total,1);
            return ms;
        }
        const explainInStock = async () => {
            const [text,params]=(catalog as any).query(ctx,stockInput(),true).select('si.productVariantId').getQueryAndParameters();
            return (await sql('EXPLAIN (ANALYZE, BUFFERS) '+text,params)).map((row:any)=>row['QUERY PLAN']).join('\n') as string;
        };
        for (let i=0;i<10;i++) await searchInStock();
        const inStockTimes:number[]=[];for (let i=0;i<100;i++) inStockTimes.push(await searchInStock());
        const planBefore=await explainInStock();
        // Una variante por vez: el disparador recalcula su proyección y el índice GIN; la búsqueda siguiente ya la ve.
        const variantUpdates:number[]=[],searchAfterUpdate:number[]=[];
        for (let i=0;i<100;i++) {
            const start=performance.now();
            await sql('UPDATE product_variant SET "customFieldsColores"=\'[{"nombre":"Rojo"}]\' WHERE id=$1',[ids[i]]);
            variantUpdates.push(performance.now()-start);searchAfterUpdate.push(await searchInStock());
        }
        // Un atributo del producto recalcula la proyección de todas sus variantes (20 000 filas).
        const productUpdates:number[]=[],searchAfterProductUpdate:number[]=[];
        for (const suela of ['PU','TR']) {
            const start=performance.now();
            await sql('UPDATE product SET "customFieldsSuela"=$2 WHERE id=$1',[product.id,JSON.stringify([suela])]);
            productUpdates.push(performance.now()-start);
            if (suela==='TR') for (let i=0;i<10;i++) searchAfterProductUpdate.push(await searchInStock());
        }
        const planAfter=await explainInStock();
        const inStock={measuredAt:new Date().toISOString(),scope:'Estrategia de búsqueda del catálogo público con inStock=true y publicCatalog=true (resultados, total, facetas y colecciones), sin HTTP. 20000 variantes de un producto, la mitad con saldo; selectividad de atributos 1 %.',
            search:summary(inStockTimes),variantUpdate:summary(variantUpdates),searchAfterVariantUpdate:summary(searchAfterUpdate),productUpdate20000:summary(productUpdates),searchAfterProductUpdate:summary(searchAfterProductUpdate),
            ginBefore:planBefore.includes('footwear_catalog_attributes_gin'),ginAfter:planAfter.includes('footwear_catalog_attributes_gin')};
        console.log('CATALOG_INSTOCK_RESULT '+JSON.stringify(inStock));
        if (process.env.CATALOG_REPORT) {
            await writeFile(process.env.CATALOG_REPORT+'.instock.json',JSON.stringify(inStock,null,2)+'\n');
            await writeFile(process.env.CATALOG_REPORT+'.instock.txt',`-- inStock=true, antes de las actualizaciones\n${planBefore}\n\n-- inStock=true, después de 100 actualizaciones de variante y 2 de producto (20 000 proyecciones cada una)\n${planAfter}\n`);
        }
        assert.ok(inStock.ginBefore && inStock.ginAfter,'El plan con inStock debe elegir GIN');
        assert.ok(inStock.search.p95Ms<=85,`Catálogo con inStock p95=${inStock.search.p95Ms.toFixed(2)}ms supera 85ms`);
    } finally {await app.close();}
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
