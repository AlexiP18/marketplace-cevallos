/**
 * ECOMM-202: contingencias de bodega (Fase 3), sobre una copia temporal de PostgreSQL.
 * Uso: node test/run-isolated.cjs warehouse-relabel.integration.ts
 *
 * Recorre con el código real: reemplazo del QR legible de un par (en percha y aislado), reemplazo por descarte de QR
 * ilegibles con sus rechazos, reintentos con la misma clave, la reimpresión de un ingreso con los QR vigentes, el
 * conteo abierto que sigue al QR nuevo, el ajuste con código de motivo, las notas del kardex que no se modifican y la
 * lectura de un lector USB con teclado latinoamericano. Reemplazar un QR no mueve stock: el kardex cuadra en cada paso.
 */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {bootstrap,runMigrations,ChannelService,CustomerService,NativeAuthenticationMethod,OrderService,ProductService,ProductVariantService,RequestContextService,StockLevelService,TransactionalConnection,User} from '@vendure/core';
import {PasswordCipher} from '@vendure/core/dist/service/helpers/password-cipher/password-cipher';
import {GlobalFlag} from '@vendure/common/lib/generated-types';
import {config} from '../src/vendure-config';
import {MarketplacePlugin} from '../src/plugins/marketplace/marketplace.plugin';
import {LabelingPlugin} from '../src/plugins/labeling/labeling.plugin';
import {StatisticsPlugin} from '../src/plugins/statistics/statistics.plugin';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {WarehouseControlService} from '../src/plugins/warehouse/services/warehouse-control.service';
import {WarehouseRelabelService} from '../src/plugins/warehouse/services/warehouse-relabel.service';
import {LabelCodeService} from '../src/plugins/labeling/services/label-code.service';
import {marketplaceShippingMethod} from './shipping-fixture';
import { receiveOnShelf } from './support/receive-on-shelf';

async function until(check:()=>Promise<boolean>,message:string){
    const end=Date.now()+60000;
    while(Date.now()<end){if(await check())return;await new Promise(resolve=>setTimeout(resolve,50));}
    throw new Error(message);
}

async function main(){
    const database=process.env.MARKETPLACE_TEST_DB||'';
    assert.match(database,/^vendure_mq_test_\d+$/,'Se requiere una copia temporal de PostgreSQL');assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database=database;config.apiOptions.port=0;
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-relabel-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),orders=app.get(OrderService),control=app.get(WarehouseControlService),relabel=app.get(WarehouseRelabelService),labelCodes=app.get(LabelCodeService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const [seller]=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 1");assert.ok(seller);
        const sellerChannel=(await channels.findOne(ctx,seller.id))!;
        const sellerCtx=ctx.copy();(sellerCtx as any)._channel=sellerChannel;
        await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id]);
        const stamp=Date.now();
        const tx=<T>(work:(c:typeof sellerCtx)=>Promise<T>)=>connection.withTransaction(sellerCtx,work);
        const variant=await newVariant('Prueba reemplazo de QR','Talla 40','a');
        const other=await newVariant('Prueba reemplazo otra talla','Talla 41','b');
        async function newVariant(productName:string,name:string,suffix:string){
            const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:productName,slug:`relabel-${suffix}-${stamp}`,description:''}]});
            const [created]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name}]}]);
            return created;
        }
        const shelfA=await tx(c=>warehouse.createShelf(c,{code:`QRR-${stamp}-A`}));
        const shelfB=await tx(c=>warehouse.createShelf(c,{code:`QRR-${stamp}-B`}));
        const locA=Number(shelfA.stockLocationId),locB=Number(shelfB.stockLocationId);
        const pairs=async(variantId:any=variant.id)=>(await connection.rawConnection.query(`SELECT p.id,c.code,p.state,p."stockLocationId" AS loc,p."orderLineId" AS line FROM warehouse_pair p JOIN label_code c ON c.id=p."labelCodeId" WHERE p."productVariantId"=$1 ORDER BY p.id`,[variantId])).map((row:any)=>({...row,loc:row.loc==null?null:Number(row.loc),line:row.line==null?null:Number(row.line)}));
        const pair=async(code:string)=>(await pairs(variant.id)).concat(await pairs(other.id)).find((row:any)=>row.code===code)!;
        /** ECOMM-222: existencias anteriores al QR. Ningún servicio de Bodega suma por cantidad, así que se cargan directo. */
        async function addWithoutQr(shelf:{stockLocationId?:any},count:number){
            const [level]=await connection.rawConnection.query('SELECT "stockOnHand" AS n FROM stock_level WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[Number(variant.id),Number(shelf.stockLocationId)]);
            await tx(c=>warehouse.adjustStock(c,variant.id,shelf.stockLocationId!,Number(level?.n??0)+count));
        }
        async function check(step:string){
            const rows=await connection.rawConnection.query(`
                SELECT s."productVariantId" AS variant,s."stockLocationId" AS loc,s."stockOnHand" AS "onHand",s."stockAllocated" AS allocated,
                    COALESCE((SELECT sum(CASE m.type WHEN 'ADJUSTMENT' THEN m.quantity WHEN 'SALE' THEN -abs(m.quantity) WHEN 'CANCELLATION' THEN m.quantity WHEN 'RETURN' THEN m.quantity ELSE 0 END) FROM stock_movement m WHERE m."productVariantId"=s."productVariantId" AND m."stockLocationId"=s."stockLocationId"),0)::int AS kardex,
                    (SELECT count(*)::int FROM warehouse_pair p WHERE p."productVariantId"=s."productVariantId" AND p."stockLocationId"=s."stockLocationId" AND p.state IN ('EN_RECEPCION','EN_PERCHA','ALISTADO','CUARENTENA','DANADO','IMPAR')) AS active
                FROM stock_level s WHERE s."productVariantId" = ANY($1::int[])`,[[Number(variant.id),Number(other.id)]]);
            for(const row of rows){
                assert.equal(Number(row.onHand),Number(row.kardex),`${step}: stockOnHand no cuadra con el kardex en ${row.variant}@${row.loc}`);
                assert.ok(Number(row.onHand)>=Number(row.allocated)&&Number(row.allocated)>=0,`${step}: stockOnHand >= stockAllocated >= 0 roto en ${row.variant}@${row.loc}`);
                assert.ok(Number(row.active)<=Number(row.onHand),`${step}: más pares en el almacén (${row.active}) que stock (${row.onHand}) en ${row.variant}@${row.loc}`);
            }
            const [{n:withoutLocation}]=await connection.rawConnection.query(`SELECT count(*)::int AS n FROM warehouse_pair WHERE "productVariantId" = ANY($1::int[]) AND (("stockLocationId" IS NULL) <> (state IN ('DESPACHADO','PERDIDO','ANULADO')))`,[[Number(variant.id),Number(other.id)]]);
            assert.equal(withoutLocation,0,`${step}: solo los pares fuera del almacén quedan sin ubicación`);
            return rows;
        }
        const sellable=async(variantId:any=variant.id)=>(await app.get(StockLevelService).getAvailableStock(sellerCtx,variantId)).stockOnHand;
        const quarantineLoc=async()=>Number((await connection.rawConnection.query(`SELECT "stockLocationId" AS id FROM warehouse_reception_area WHERE "channelId"=$1 AND kind='CUARENTENA'`,[seller.id]))[0]?.id);

        const key=(name:string)=>`qr-${name}-${stamp}`;
        const usb=(code:string)=>code.replace(/^SBX1:/,'SBX1Ñ').replace(/^SBS1:/,'SBS1Ñ').replace(/-/g,"'");
        const onHand=async(loc:number,variantId:any=variant.id)=>Number((await connection.rawConnection.query(`SELECT "stockOnHand" AS n FROM stock_level WHERE "productVariantId"=$1 AND "stockLocationId"=$2`,[variantId,loc]))[0]?.n??0);
        const movements=async()=>Number((await connection.rawConnection.query(`SELECT count(*)::int AS n FROM stock_movement WHERE "productVariantId" = ANY($1::int[])`,[[Number(variant.id),Number(other.id)]]))[0].n);

        // 1. Ingresos: 4 pares de la talla 40 en A y 1 de la talla 41 en B; uno de A se aísla como dañado.
        const receipt=await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:variant.id,shelf:shelfA,quantity:4,reason:'Remisión reemplazo',requestKey:`qrr-a-${stamp}`});
        await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:other.id,shelf:shelfB,quantity:1,reason:'Remisión reemplazo',requestKey:`qrr-b-${stamp}`});
        const [a0,a1,a2,a3]=await pairs();const [b0]=await pairs(other.id);
        await tx(c=>control.isolate(c,{code:a3.code,state:'DANADO',reason:'Caja aplastada'}));
        const [{labelBatchId:receiptBatch}]=await connection.rawConnection.query(`SELECT "labelBatchId" FROM warehouse_receipt WHERE "idempotencyKey"=$1`,[`qrr-a-${stamp}`]);
        assert.ok(receiptBatch&&receipt);
        await check('ingresos');
        const stockBefore=[await onHand(locA),await sellable()];const movementsBefore=await movements();

        // 2. QR legible: el par recibe uno nuevo, el anterior deja de servir y el historial sigue siendo del par.
        const replaced=await tx(c=>relabel.replace(c,{code:a0.code,reason:'Etiqueta rasgada',requestKey:key('uno')}));
        assert.equal(replaced.repeated,false);assert.equal(replaced.codes.length,1);
        const a0new=replaced.codes[0];assert.notEqual(a0new,a0.code);
        const moved=await pair(a0new);assert.equal(moved.id,a0.id);assert.equal(moved.state,'EN_PERCHA');assert.equal(moved.loc,locA);
        await assert.rejects(tx(c=>labelCodes.resolve(c,a0.code)),/reemplazado/);
        await assert.rejects(tx(c=>control.pairInfo(c,a0.code)),/reemplazado/);
        await assert.rejects(tx(c=>relabel.replace(c,{code:a0.code,reason:'Otra vez',requestKey:key('otra')})),/reemplazado/);
        const again=await tx(c=>relabel.replace(c,{code:a0.code,reason:'Etiqueta rasgada',requestKey:key('uno')}));
        assert.deepEqual([again.repeated,again.codes,again.batchId],[true,[a0new],replaced.batchId],'la misma clave devuelve el mismo resultado');
        const info=await tx(c=>control.pairInfo(c,a0new));
        assert.deepEqual(info.events.map((event:any)=>event.type),['QR_REEMPLAZADO','UBICADO','RECIBIDO'],'el historial incluye lo ocurrido con el QR anterior');
        assert.match(info.events[0].note,new RegExp(a0.code.slice(-8)));
        const [old]=await connection.rawConnection.query(`SELECT "voidedAt","replacedById" FROM label_code WHERE code=$1`,[a0.code]);
        assert.ok(old.voidedAt);assert.equal(Number(old.replacedById),Number((await connection.rawConnection.query(`SELECT id FROM label_code WHERE code=$1`,[a0new]))[0].id));
        // La reimpresión del ingreso sale con el QR vigente de cada par.
        const reprint=await tx(c=>labelCodes.issueMany(c,variant.id,receiptBatch,0,4));
        assert.deepEqual(reprint,[a0new,a1.code,a2.code,a3.code]);
        assert.equal(await tx(c=>labelCodes.issueMany(c,variant.id,replaced.batchId,0,1)).then(codes=>codes[0]),a0new,'el lote del reemplazo imprime el QR nuevo');
        // Un par aislado también puede cambiar de QR; uno perdido no.
        const isolatedNew=(await tx(c=>relabel.replace(c,{code:a3.code,reason:'Etiqueta mojada',requestKey:key('aislado')}))).codes[0];
        assert.equal((await pair(isolatedNew)).state,'DANADO');
        await check('reemplazo legible');

        // 3. QR ilegibles por descarte en A (EN_PERCHA: a0 nuevo, a1, a2).
        assert.equal((await tx(c=>relabel.shelfPairs(c,shelfA.code,variant.id))).registered,3);
        const unreadable=(readableCodes:string[],damaged:number,name:string)=>tx(c=>relabel.replaceUnreadable(c,{shelf:shelfA.code,variantId:variant.id,readableCodes,damaged,reason:'QR borroso',requestKey:key(name)}));
        await assert.rejects(unreadable([a0new],1,'faltan'),/quedan 2 pares/);
        await assert.rejects(unreadable([a0new,a1.code],2,'sobran'),/Solo queda 1 par/);
        await assert.rejects(unreadable([a0new,b0.code],1,'variante'),/otra variante/);
        await assert.rejects(unreadable([a0new,isolatedNew],1,'fuera'),/no está registrado/);
        await assert.rejects(unreadable([a0new,a1.code],0,'cero'),/de 1 a 50/);
        const guessed=await unreadable([a0new,a1.code],1,'descarte');
        assert.equal(guessed.codes.length,1);
        const a2new=guessed.codes[0];assert.equal((await pair(a2new)).id,a2.id,'el par sin leer es el que recibe el QR nuevo');
        await assert.rejects(tx(c=>labelCodes.resolve(c,a2.code)),/reemplazado/);
        const retried=await unreadable([a0new,a1.code],1,'descarte');
        assert.deepEqual([retried.repeated,retried.codes],[true,[a2new]],'repetir con la misma clave no reemplaza otro par');
        await assert.rejects(unreadable([a0new,a1.code,a2new],1,'nada'),/ya se leyeron/);
        assert.deepEqual([await onHand(locA),await sellable()],stockBefore,'reemplazar QR no cambia el stock');
        assert.equal(await movements(),movementsBefore,'reemplazar QR no escribe asientos en el kardex');
        await check('reemplazo por descarte');

        // 4. Un conteo abierto sigue al QR nuevo: el par leído no aparece como faltante.
        const opened=await tx(c=>control.startCount(c,shelfA.id));
        await tx(c=>control.scanCount(c,opened.id,a1.code));
        const a1new=(await tx(c=>relabel.replace(c,{code:a1.code,reason:'Etiqueta rota en el conteo',requestKey:key('conteo')}))).codes[0];
        const summary=await tx(c=>control.count(c,opened.id));
        assert.equal(summary.counted,1);
        assert.ok(!summary.missing.some((row:any)=>row.code===a1new),'el par contado con su QR anterior sigue contado');
        assert.equal((await tx(c=>control.scanCount(c,opened.id,a1new))).repeated,true);
        await tx(c=>control.cancelCount(c,opened.id));

        // 5. Ajuste con código de motivo; las notas del kardex no se modifican ni se borran.
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:1,reason:'Sobrante sin etiqueta'})),/motivo/);
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:1,reason:'Sobrante',reasonCode:'OTRO'})),/15 caracteres/);
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:1,reason:'Sobrante sin etiqueta',reasonCode:'INVENTADO'})),/motivo/);
        // ECOMM-222: el ajuste no suma; solo descuenta pares sin QR, y nunca más de los que hay.
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:1,reason:'Sobrante sin etiqueta',reasonCode:'DIFERENCIA_CONTEO'})),/Ingreso del taller/);
        await addWithoutQr(shelfA,2);
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:-3,reason:'Faltan sin etiqueta',reasonCode:'DIFERENCIA_CONTEO'})),/pares sin QR \(2\)/);
        await tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:-1,reason:'Faltante sin etiqueta',reasonCode:'DIFERENCIA_CONTEO'}));
        const kardex=await tx(c=>warehouse.kardex(c,{sku:variant.sku,take:5}));
        const adjustment=kardex.items.find((item:any)=>item.operation==='AJUSTE');
        assert.ok(adjustment);assert.deepEqual([adjustment.reasonCode,adjustment.reason,adjustment.quantity],['DIFERENCIA_CONTEO','Faltante sin etiqueta',-1]);
        await assert.rejects(connection.rawConnection.query(`UPDATE warehouse_movement_note SET reason='cambiado' WHERE "stockMovementId"=$1`,[Number(adjustment.id)]),/no se modifican/);
        await assert.rejects(connection.rawConnection.query(`DELETE FROM warehouse_movement_note WHERE "stockMovementId"=$1`,[Number(adjustment.id)]),/no se modifican/);
        await assert.rejects(connection.rawConnection.query(`UPDATE warehouse_movement_note SET "reasonCode"='OTRO' WHERE "stockMovementId"=$1`,[Number(adjustment.id)]),/no se modifican/);
        await check('ajuste');

        // 6. Lector USB con teclado latinoamericano: `SBX1Ñ…` con apóstrofos se lee como el QR correcto.
        assert.equal((await tx(c=>labelCodes.resolve(c,usb(a1new)))).code,a1new);
        const lookup=await tx(c=>warehouse.scanLookup(c,usb(a1new)));assert.deepEqual([String(lookup.variantId),lookup.pairShelfCode],[String(variant.id),shelfA.code]);
        const [{scanCode}]=await connection.rawConnection.query(`SELECT "scanCode" FROM warehouse_shelf WHERE id=$1`,[shelfA.id]);
        assert.equal((await tx(c=>relabel.shelfPairs(c,usb(scanCode),variant.id))).shelfCode,shelfA.code);
        await check('final');

        console.log(`RELABEL_RESULT ${JSON.stringify({database,variantId:String(variant.id),replaced:[a0new,isolatedNew,a2new,a1new].length})}`);
        console.log('PASS ECOMM-202: reemplazo de QR legible y por descarte, reintentos idempotentes, reimpresión con QR vigentes, conteo que sigue al QR nuevo, ajuste con código de motivo, notas del kardex protegidas y lector USB con teclado latinoamericano.');
    }catch(error){
        console.error(workerLog.slice(-2000));throw error;
    }finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
