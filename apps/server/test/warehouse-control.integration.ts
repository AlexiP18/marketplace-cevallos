/**
 * ECOMM-201: control de pares de bodega (Fase 2), sobre una copia temporal de PostgreSQL.
 * Uso: node test/run-isolated.cjs warehouse-control.integration.ts
 *
 * Recorre con el código real: aislar un par (cuarentena, dañado, impar), devolverlo a percha, darlo de baja (anulado o
 * perdido), recuperar un perdido, retirar un par alistado, devolución con cambio de talla y conteo cíclico con sus
 * diferencias aplicadas. Tras cada paso, los saldos de stock_level cuadran con el kardex en todas las ubicaciones
 * (perchas, recepción y cuarentena) y los pares dentro del almacén de cada ubicación no superan su stock.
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
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-control-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),orders=app.get(OrderService),control=app.get(WarehouseControlService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const [seller]=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 1");assert.ok(seller);
        const sellerChannel=(await channels.findOne(ctx,seller.id))!;
        const sellerCtx=ctx.copy();(sellerCtx as any)._channel=sellerChannel;
        await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id]);
        const stamp=Date.now();
        const tx=<T>(work:(c:typeof sellerCtx)=>Promise<T>)=>connection.withTransaction(sellerCtx,work);
        const variant=await newVariant('Prueba control de pares','Talla 40','a');
        const other=await newVariant('Prueba control otra talla','Talla 41','b');
        async function newVariant(productName:string,name:string,suffix:string){
            const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:productName,slug:`control-${suffix}-${stamp}`,description:''}]});
            const [created]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name}]}]);
            return created;
        }
        const shelfA=await tx(c=>warehouse.createShelf(c,{code:`CTL-${stamp}-A`}));
        const shelfB=await tx(c=>warehouse.createShelf(c,{code:`CTL-${stamp}-B`}));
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

        // 1. Ingresos con percha: 4 pares de la talla 40 en A y 2 de la talla 41 en B.
        await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:variant.id,shelf:shelfA,quantity:4,reason:'Remisión control',requestKey:`ctl-a-${stamp}`});
        await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:other.id,shelf:shelfB,quantity:2,reason:'Remisión control',requestKey:`ctl-b-${stamp}`});
        let rows=await pairs();
        const [a0,a1]=rows;
        assert.equal(await sellable(),4);assert.equal(await sellable(other.id),2);
        await check('ingresos');

        // 2. Aislar: deja de venderse y pasa a la ubicación de cuarentena; reclasificar no mueve stock; repetir no hace nada.
        const damaged=await tx(c=>control.isolate(c,{code:a0.code,state:'DANADO',reason:'Suela despegada'}));
        assert.equal(damaged.state,'DANADO');assert.equal(damaged.location,'CUARENTENA');assert.equal(damaged.repeated,false);
        const quarantine=await quarantineLoc();
        assert.equal((await pair(a0.code)).loc,quarantine);
        assert.equal(await sellable(),3,'un par aislado no se vende');
        assert.equal((await tx(c=>control.isolate(c,{code:a0.code,state:'IMPAR',reason:'Falta el izquierdo'}))).state,'IMPAR');
        assert.equal((await tx(c=>control.isolate(c,{code:a0.code,state:'IMPAR',reason:'Falta el izquierdo'}))).repeated,true);
        await assert.rejects(tx(c=>control.isolate(c,{code:a0.code,state:'ROTO',reason:'Motivo'})),/cuarentena, dañado o impar/);
        const info=await control.pairInfo(sellerCtx,a0.code);
        assert.equal(info.state,'IMPAR');assert.equal(info.location,'CUARENTENA');
        assert.deepEqual(info.events.slice(0,4).map((event:any)=>event.type),['RECLASIFICADO','AISLADO','UBICADO','RECIBIDO'],'el par entró a recepción y se ubicó antes de aislarlo');
        assert.equal((await warehouse.scanLookup(sellerCtx,a0.code)).pairShelfCode,'CUARENTENA');
        const isolatedList=(await control.isolatedPairs(sellerCtx)).map((row:any)=>row.code);
        assert.ok(isolatedList.includes(a0.code));
        await check('aislar');

        // 3. Volver a percha escaneando (Administrador) y dar de baja: ANULADO solo desde aislado o recepción.
        await tx(c=>warehouse.placePair(c,{code:a0.code,shelf:shelfA.code}));
        assert.deepEqual([(await pair(a0.code)).state,(await pair(a0.code)).loc],['EN_PERCHA',locA]);
        assert.equal(await sellable(),4);
        // ECOMM-205: la baja exige un código de motivo.
        await assert.rejects(tx(c=>control.writeOff(c,{code:a0.code,state:'ANULADO',reason:'Sin arreglo'})),/Elige el motivo de la baja/);
        await assert.rejects(tx(c=>control.writeOff(c,{code:a0.code,state:'ANULADO',reason:'Sin arreglo',reasonCode:'DETERIORO'})),/aíslalo/);
        await tx(c=>control.isolate(c,{code:a0.code,state:'DANADO',reason:'Suela rota'}));
        const annulled=await tx(c=>control.writeOff(c,{code:a0.code,state:'ANULADO',reason:'Sin arreglo posible',reasonCode:'DETERIORO'}));
        assert.equal(annulled.state,'ANULADO');assert.equal(annulled.location,null);
        assert.equal(await sellable(),3);
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:a0.code,shelf:shelfA.code})),/baja/);
        await check('baja anulada');

        // 4. Perdido (−1) y recuperado al escanearlo en otra percha (+1).
        await tx(c=>control.writeOff(c,{code:a1.code,state:'PERDIDO',reason:'No aparece en la percha',reasonCode:'PERDIDA'}));
        const [lossNote]=await connection.rawConnection.query(`SELECT n."reasonCode",n.reason FROM warehouse_movement_note n JOIN stock_movement m ON m.id=n."stockMovementId" WHERE m."productVariantId"=$1 ORDER BY n.id DESC LIMIT 1`,[variant.id]);
        assert.deepEqual([lossNote.reasonCode,lossNote.reason],['PERDIDA','Pérdida: No aparece en la percha'],'el kardex guarda el código de la baja');
        assert.deepEqual([(await pair(a1.code)).state,(await pair(a1.code)).loc],['PERDIDO',null]);
        assert.equal(await sellable(),2);
        await tx(c=>warehouse.placePair(c,{code:a1.code,shelf:shelfB.scanCode}));
        assert.deepEqual([(await pair(a1.code)).state,(await pair(a1.code)).loc],['EN_PERCHA',locB]);
        assert.equal(await sellable(),3);
        assert.equal((await control.pairInfo(sellerCtx,a1.code)).events[0].type,'ENCONTRADO');
        await check('perdido y encontrado');

        assert.ok(await marketplaceShippingMethod(connection,ctx));
        const port=(app.getHttpServer().address() as any).port;
        const password=randomUUID();
        await connection.rawConnection.getRepository(NativeAuthenticationMethod).update({user:{id:user.id}} as never,{passwordHash:await app.get(PasswordCipher).hash(password)});
        let adminToken='';
        async function admin(query:string,variables:object={}){
            const response=await fetch(`http://localhost:${port}/admin-api`,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true','vendure-token':sellerChannel.token,...(adminToken?{Authorization:`Bearer ${adminToken}`}:{})},body:JSON.stringify({query,variables})});
            adminToken=response.headers.get('vendure-auth-token')||adminToken;
            return response.json() as Promise<any>;
        }
        assert.equal((await admin('mutation ($u:String!,$p:String!){login(username:$u,password:$p){__typename}}',{u:user.identifier,p:password})).data.login.__typename,'CurrentUser');
        async function paidOrder(quantity:number,name:string){
            let token='';
            const request=async(query:string)=>{
                const response=await fetch(`http://localhost:${port}/shop-api`,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({query})});
                token=response.headers.get('vendure-auth-token')||token;
                const body=await response.json() as any;assert.equal(body.errors,undefined,JSON.stringify(body.errors));return body;
            };
            const email=`control-${name}-${stamp}@example.invalid`;
            const created=await app.get(CustomerService).create(ctx,{firstName:'Prueba',lastName:'Pares',emailAddress:email},'Prueba-2026');
            assert.equal((created as any).errorCode,undefined,JSON.stringify(created));
            await request(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename}}`);
            const added=await request(`mutation {addItemToOrder(productVariantId:"${variant.id}",quantity:${quantity}){__typename ...on Order{id}}}`);
            assert.equal(added.data.addItemToOrder.__typename,'Order',JSON.stringify(added));
            await request('mutation {setOrderShippingAddress(input:{fullName:"Prueba control",streetLine1:"Dirección de prueba",city:"Ambato",province:"Tungurahua",postalCode:"180150",countryCode:"EC"}){__typename}}');
            const quote=await request('{marketplaceShippingOptions{groups{channelId options{carrierId}}}}');
            const choices=quote.data.marketplaceShippingOptions.groups.map((group:any)=>`{channelId:"${group.channelId}",carrierId:"${group.options[0].carrierId}"}`).join(',');
            await request(`mutation {setMarketplaceShipping(input:{community:false,choices:[${choices}]}){mode}}`);
            const job=(await request('mutation {reserveMarketplaceCheckout{id state result errorCode message}}')).data.reserveMarketplaceCheckout;
            assert.equal(job.errorCode,null,JSON.stringify(job));
            await until(async()=>(await request(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).data.marketplaceCheckoutJob.state==='completed','No se preparó el pedido');
            const [order]=await orders.getSellerOrders(ctx,(await orders.findOne(ctx,added.data.addItemToOrder.id))!);
            const full=(await orders.findOne(ctx,order.id,['lines']))!;
            const proof=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba').toString('base64')}`;
            await tx(c=>warehouse.saveProof(c,{orderId:full.id,reference:`CTL-${name}-${stamp}`,institution:'Banco de prueba',amount:full.totalWithTax,file:proof}));
            await tx(c=>warehouse.reviewPayment(c,full.id,true));
            assert.equal((await orders.findOne(ctx,full.id))!.state,'PaymentSettled');
            return {id:String(full.id),code:full.code,lineId:String(full.lines[0].id)};
        }
        const pickShelves=async(orderId:string)=>(await warehouse.orders(sellerCtx)).find(order=>String(order.id)===orderId)!.lines[0].shelves;
        /** Pares en percha libres, primero los de las perchas con reserva para la línea. */
        async function pickable(orderId:string){
            const shelves=await pickShelves(orderId);
            const locations=new Map([[shelfA.code,locA],[shelfB.code,locB]]);
            const wanted=shelves.flatMap(shelf=>Array(shelf.quantity).fill(locations.get(shelf.code)));
            const free=(await pairs()).filter((row:any)=>row.state==='EN_PERCHA');
            return wanted.map(loc=>{const index=free.findIndex((row:any)=>row.loc===loc);assert.ok(index>=0,'falta un par en la percha reservada');return free.splice(index,1)[0];});
        }

        // 5. Un par alistado que resulta dañado se retira del pedido: su escaneo se borra y el pedido pide otro par.
        const order1=await paidOrder(1,'retiro');
        const [picked]=await pickable(order1.id);
        await tx(c=>warehouse.scan(c,{orderLineId:order1.lineId,code:picked.code}));
        assert.equal((await pair(picked.code)).state,'ALISTADO');
        await tx(c=>control.isolate(c,{code:picked.code,state:'CUARENTENA',reason:'Caja aplastada al empacar'}));
        const [{n:scansLeft}]=await connection.rawConnection.query('SELECT count(*)::int AS n FROM warehouse_pick_scan WHERE "orderLineId"=$1',[order1.lineId]);
        assert.equal(scansLeft,0,'el par retirado ya no cuenta para el pedido');
        assert.equal((await pair(picked.code)).state,'CUARENTENA');
        await check('retiro de un par alistado');

        // 6. Se alista otro par, se despacha y el comprador lo devuelve con cambio de talla: vuelve a percha (+1) y sale un par de la talla 41 (−1).
        const [replacementPick]=await pickable(order1.id);
        await tx(c=>warehouse.scan(c,{orderLineId:order1.lineId,code:replacementPick.code}));
        const proof=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba').toString('base64')}`;
        const factura=`data:text/xml;base64,${Buffer.from('<?xml version="1.0"?><factura/>').toString('base64')}`;
        for(const [kind,file,fileName] of [['GUIA_REMISION',proof,'remision.pdf'],['GUIA_ENVIO',proof,'envio.pdf'],['FACTURA',factura,'factura.xml']]){
            await tx(c=>warehouse.addDispatchDocument(c,{orderId:order1.id,kind,fileName,file}));
        }
        await tx(c=>warehouse.dispatch(c,order1.id,'Entrega de prueba',`GUIA-CTL-${stamp}`));
        assert.equal((await pair(replacementPick.code)).state,'DESPACHADO');
        const sellableBefore=[await sellable(),await sellable(other.id)];
        const [b0]=await pairs(other.id);
        await assert.rejects(tx(c=>control.returnPair(c,{code:replacementPick.code,reason:'Talla pequeña'})),/percha/);
        await assert.rejects(tx(c=>control.returnPair(c,{code:a1.code,shelf:shelfA.code,reason:'Talla pequeña'})),/despachado/);
        const exchange=await tx(c=>control.returnPair(c,{code:replacementPick.code,shelf:shelfA.code,reason:'Talla pequeña',replacementCode:b0.code}));
        assert.equal(exchange.returned.state,'EN_PERCHA');assert.equal(exchange.returned.location,shelfA.code);
        assert.equal(exchange.replacement!.state,'DESPACHADO');
        assert.deepEqual([await sellable(),await sellable(other.id)],[sellableBefore[0]+1,sellableBefore[1]-1]);
        assert.equal((await pair(b0.code)).line,Number(order1.lineId),'el par de cambio queda en la misma línea del pedido');
        const [{n:returnedScans}]=await connection.rawConnection.query('SELECT count(*)::int AS n FROM warehouse_pick_scan s JOIN label_code c ON c.id=s."labelCodeId" WHERE c.code=$1',[replacementPick.code]);
        assert.equal(returnedScans,0,'el QR devuelto puede alistarse otra vez');
        const returnedInfo=await control.pairInfo(sellerCtx,replacementPick.code);
        assert.equal(returnedInfo.events[0].type,'DEVUELTO');assert.equal(returnedInfo.events[0].orderCode,order1.code,'el historial conserva el pedido');
        assert.equal((await tx(c=>control.returnPair(c,{code:replacementPick.code,shelf:shelfA.code,reason:'Talla pequeña'}))).returned.repeated,true);
        // El par de cambio también vuelve, esta vez a cuarentena como dañado.
        const back=await tx(c=>control.returnPair(c,{code:b0.code,isolateAs:'DANADO',reason:'Llegó con la caja mojada'}));
        assert.equal(back.returned.state,'DANADO');assert.equal(back.returned.location,'CUARENTENA');
        assert.equal(await sellable(other.id),sellableBefore[1]-1,'lo devuelto a cuarentena no se vende');
        await check('devolución y cambio');

        // 7. Conteo cíclico de A: falta un par, aparece uno de B, uno perdido y uno despachado; un par sin QR se informa aparte.
        await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:variant.id,shelf:shelfA,quantity:2,reason:'Remisión para el conteo',requestKey:`ctl-c-${stamp}`});
        await receiveOnShelf(connection,warehouse,sellerCtx,{variantId:variant.id,shelf:shelfB,quantity:2,reason:'Remisión para el conteo',requestKey:`ctl-d-${stamp}`});
        await addWithoutQr(shelfA,1);
        rows=await pairs();
        const atA=rows.filter((row:any)=>row.state==='EN_PERCHA'&&row.loc===locA);
        const atB=rows.filter((row:any)=>row.state==='EN_PERCHA'&&row.loc===locB);
        assert.ok(atA.length>=2&&atB.length>=2,`faltan pares para el conteo: A=${atA.length} B=${atB.length}`);
        const lost=atB[1];
        await tx(c=>control.writeOff(c,{code:lost.code,state:'PERDIDO',reason:'No aparece en la percha B',reasonCode:'PERDIDA'}));
        const opened=await tx(c=>control.startCount(c,shelfA.id));
        assert.equal(opened.state,'ABIERTO');assert.equal(opened.expected,atA.length);
        assert.equal((await tx(c=>control.startCount(c,shelfA.id))).id,opened.id,'una percha tiene un solo conteo abierto');
        for(const row of atA.slice(1))await tx(c=>control.scanCount(c,opened.id,row.code));
        assert.equal((await tx(c=>control.scanCount(c,opened.id,atA[1].code))).repeated,true);
        assert.equal((await tx(c=>control.scanCount(c,opened.id,atB[0].code))).line.action,'MOVER');
        assert.equal((await tx(c=>control.scanCount(c,opened.id,lost.code))).line.action,'ENCONTRADO');
        assert.equal((await tx(c=>control.scanCount(c,opened.id,b0.code))).line.action,'REVISAR');
        const summary=await control.count(sellerCtx,opened.id);
        assert.deepEqual(summary.missing.map((row:any)=>row.code),[atA[0].code]);
        assert.deepEqual(summary.extra.map((row:any)=>row.action).sort(),['ENCONTRADO','MOVER','REVISAR']);
        assert.equal(summary.counted,atA.length-1);assert.equal(summary.scanned,atA.length-1+3);
        assert.deepEqual(summary.unserialized.map((row:any)=>row.pending),[1],'el par sin QR se informa');
        const before=await sellable();
        const applied=await tx(c=>control.applyCount(c,opened.id));
        assert.equal(applied.state,'APLICADO');
        const result=JSON.parse(applied.result!);
        assert.deepEqual([result.lost,result.moved,result.found],[[atA[0].code],[atB[0].code],[lost.code]]);
        assert.deepEqual(result.skipped.map((row:any)=>row.code),[b0.code]);
        assert.equal((await pair(atA[0].code)).state,'PERDIDO');
        assert.deepEqual([(await pair(atB[0].code)).loc,(await pair(lost.code)).loc],[locA,locA]);
        assert.equal(await sellable(),before-1+1,'perdido −1 y encontrado +1; el traslado no cambia el total');
        await assert.rejects(tx(c=>control.scanCount(c,opened.id,atA[0].code)),/cerró/);
        await check('conteo');

        // 8. Un conteo se puede anular sin cambios; el historial sigue siendo inmutable.
        const second=await tx(c=>control.startCount(c,shelfB.id));
        assert.equal((await tx(c=>control.cancelCount(c,second.id))).state,'ANULADO');
        await assert.rejects(connection.rawConnection.query(`DELETE FROM warehouse_pair_event WHERE "labelCodeId"=(SELECT id FROM label_code WHERE code=$1)`,[a0.code]),/inmutable/);
        await check('final');

        console.log(`CONTROL_RESULT ${JSON.stringify({database,variantId:String(variant.id),pairs:(await pairs()).length})}`);
        console.log('PASS ECOMM-201: aislar, reclasificar, volver a percha, baja anulada o perdida, par recuperado, retiro de un par alistado, devolución con cambio de talla y conteo cíclico aplicado.');
    }catch(error){
        console.error(workerLog.slice(-2000));throw error;
    }finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
