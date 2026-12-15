/**
 * ECOMM-200: pares serializados de bodega, sobre una copia temporal de PostgreSQL.
 * Uso: node test/run-isolated.cjs warehouse-pairs.integration.ts
 *
 * Recorre la Fase 1 con el código real: recepción idempotente sin percha, ubicación y traslado escaneando el par y la
 * percha, bloqueo de traslados y ajustes por cantidad sobre pares con QR, serialización del stock anterior, alistamiento
 * por par, liberación del QR al cancelar el pedido, despacho, historial inmutable y reimpresión del mismo lote.
 * Tras cada paso, los saldos de stock_level cuadran con el kardex y los pares activos de cada percha no superan su stock.
 * ECOMM-205: tareas «por reubicar» al cancelar, aviso en el alistamiento, percha con niveles y columnas (posición, mapa,
 * tabla y cambio de forma protegido), plantilla con código de barras obligatorio y registro de reimpresiones.
 * ECOMM-212: pares sin percha: lista con la ficha del producto, unión de ingresos con stock sin QR, etiquetas solo de lo
 * que falta ubicar y rechazo con su asiento.
 * ECOMM-216: ingreso sin percha de destino y traslado de varias cajas entre posiciones y perchas, entero o nada.
 */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {bootstrap,runMigrations,ChannelService,CustomerService,NativeAuthenticationMethod,OrderService,ProductService,ProductVariantService,RequestContextService,StockLocationService,StockLevelService,TransactionalConnection,User} from '@vendure/core';
import {PasswordCipher} from '@vendure/core/dist/service/helpers/password-cipher/password-cipher';
import {GlobalFlag} from '@vendure/common/lib/generated-types';
import {config} from '../src/vendure-config';
import {MarketplacePlugin} from '../src/plugins/marketplace/marketplace.plugin';
import {LabelingPlugin} from '../src/plugins/labeling/labeling.plugin';
import {StatisticsPlugin} from '../src/plugins/statistics/statistics.plugin';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {WarehouseMoveService} from '../src/plugins/warehouse/services/warehouse-move.service';
import {WarehouseReceptionService} from '../src/plugins/warehouse/services/warehouse-reception.service';
import {LabelPdfService} from '../src/plugins/labeling/services/label-pdf.service';
import {LabelCodeService} from '../src/plugins/labeling/services/label-code.service';
import {marketplaceShippingMethod} from './shipping-fixture';

async function until(check:()=>Promise<boolean>,message:string){
    const end=Date.now()+60000;
    while(Date.now()<end){if(await check())return;await new Promise(resolve=>setTimeout(resolve,50));}
    throw new Error(message);
}

async function main(){
    const database=process.env.MARKETPLACE_TEST_DB||'';
    assert.match(database,/^vendure_mq_test_\d+$/,'Se requiere una copia temporal de PostgreSQL');assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database=database;config.apiOptions.port=0;
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-pairs-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),orders=app.get(OrderService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const [seller]=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 1");assert.ok(seller);
        const sellerChannel=(await channels.findOne(ctx,seller.id))!;
        const sellerCtx=ctx.copy();(sellerCtx as any)._channel=sellerChannel;
        await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id]);
        const stamp=Date.now();
        const tx=<T>(work:(c:typeof sellerCtx)=>Promise<T>)=>connection.withTransaction(sellerCtx,work);
        const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:'Prueba pares serializados',slug:`pairs-${stamp}`,description:''}]});
        const [variant]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name:'Par serializado'}]}]);
        const shelfA=await tx(c=>warehouse.createShelf(c,{code:`PAR-${stamp}-A`}));
        const shelfB=await tx(c=>warehouse.createShelf(c,{code:`PAR-${stamp}-B`}));
        assert.match(shelfA.scanCode,/^SBS1:[a-f0-9-]{36}$/,'cada percha tiene un QR propio');
        const locA=Number(shelfA.stockLocationId),locB=Number(shelfB.stockLocationId);

        const pairs=async()=>(await connection.rawConnection.query(`SELECT p.id,c.code,p.state,p."stockLocationId" AS loc,p."orderLineId" AS line FROM warehouse_pair p JOIN label_code c ON c.id=p."labelCodeId" WHERE p."productVariantId"=$1 ORDER BY p.id`,[variant.id])).map((row:any)=>({...row,loc:row.loc==null?null:Number(row.loc),line:row.line==null?null:Number(row.line)}));
        /** ECOMM-222: existencias anteriores al QR. Ningún servicio de Bodega suma por cantidad, así que se cargan directo. */
        async function addWithoutQr(shelf:{stockLocationId?:any},count:number){
            const [level]=await connection.rawConnection.query('SELECT "stockOnHand" AS n FROM stock_level WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[Number(variant.id),Number(shelf.stockLocationId)]);
            await tx(c=>warehouse.adjustStock(c,variant.id,shelf.stockLocationId!,Number(level?.n??0)+count));
        }
        async function check(step:string){
            const rows=await connection.rawConnection.query(`
                SELECT s."stockLocationId" AS loc,s."stockOnHand" AS "onHand",s."stockAllocated" AS allocated,
                    COALESCE((SELECT sum(CASE m.type WHEN 'ADJUSTMENT' THEN m.quantity WHEN 'SALE' THEN -abs(m.quantity) WHEN 'CANCELLATION' THEN m.quantity WHEN 'RETURN' THEN m.quantity ELSE 0 END) FROM stock_movement m WHERE m."productVariantId"=s."productVariantId" AND m."stockLocationId"=s."stockLocationId"),0)::int AS kardex,
                    (SELECT count(*)::int FROM warehouse_pair p WHERE p."productVariantId"=s."productVariantId" AND p."stockLocationId"=s."stockLocationId" AND p.state<>'DESPACHADO') AS active
                FROM stock_level s WHERE s."productVariantId"=$1`,[variant.id]);
            for(const row of rows){
                assert.equal(Number(row.onHand),Number(row.kardex),`${step}: stockOnHand no cuadra con el kardex en ${row.loc}`);
                assert.ok(Number(row.onHand)>=Number(row.allocated)&&Number(row.allocated)>=0,`${step}: stockOnHand >= stockAllocated >= 0 roto en ${row.loc}`);
                assert.ok(Number(row.active)<=Number(row.onHand),`${step}: más pares activos (${row.active}) que stock (${row.onHand}) en ${row.loc}`);
            }
            return rows;
        }
        const sellable=async()=>(await app.get(StockLevelService).getAvailableStock(sellerCtx,variant.id)).stockOnHand;

        // 1. Ingreso sin percha: queda en recepción, no se vende y cada par tiene su QR. Repetirlo no suma.
        const key=`ingreso-${stamp}`;
        const first=await tx(c=>warehouse.receive(c,{variantId:variant.id,quantity:3,reason:'Remisión 1',requestKey:key}));
        assert.equal(first.shelfCode,'RECEPCION');assert.equal(first.pairs,3);assert.equal(first.repeated,false);
        const again=await tx(c=>warehouse.receive(c,{variantId:variant.id,quantity:3,reason:'Remisión 1',requestKey:key}));
        assert.equal(again.repeated,true);assert.equal(String(again.receiptId),String(first.receiptId));assert.equal(again.onHand,3,'el reintento no suma stock');
        await assert.rejects(tx(c=>warehouse.receive(c,{variantId:variant.id,quantity:2,reason:'Remisión 1',requestKey:key})),/otros datos/);
        let rows=await pairs();
        assert.equal(rows.length,3);assert.ok(rows.every((row:any)=>row.state==='EN_RECEPCION'));
        assert.equal(await sellable(),0,'lo que está en recepción no se vende');
        await check('recepción');

        // 2. Ubicar escaneando par y percha: por QR de percha o por su código visible. Repetir no hace nada.
        const placed=await tx(c=>warehouse.placePair(c,{code:rows[0].code,shelf:shelfA.scanCode.toUpperCase()}));
        assert.equal(placed.alreadyThere,false);assert.equal(placed.shelfCode,shelfA.code);
        assert.equal((await tx(c=>warehouse.placePair(c,{code:rows[0].code,shelf:shelfA.scanCode}))).alreadyThere,true);
        await tx(c=>warehouse.placePair(c,{code:rows[1].code,shelf:shelfA.code.toLowerCase()}));
        await tx(c=>warehouse.placePair(c,{code:rows[2].code,shelf:shelfB.code}));
        rows=await pairs();
        assert.deepEqual(rows.map((row:any)=>[row.state,row.loc]),[['EN_PERCHA',locA],['EN_PERCHA',locA],['EN_PERCHA',locB]]);
        assert.equal(await sellable(),3,'ubicados en percha, los 3 pares se venden');
        const lookup=await warehouse.scanLookup(sellerCtx,rows[2].code);
        assert.equal(lookup.pairState,'EN_PERCHA');assert.equal(lookup.pairShelfCode,shelfB.code);
        await check('ubicación');

        // 3. Traslado por escaneo (sin cambiar el total) y bloqueo de traslado y ajuste por cantidad sobre pares con QR.
        await tx(c=>warehouse.placePair(c,{code:rows[0].code,shelf:shelfB.code}));
        assert.equal((await pairs())[0].loc,locB);
        await tx(c=>warehouse.placePair(c,{code:rows[0].code,shelf:shelfA.code}));
        await assert.rejects(tx(c=>warehouse.move(c,{variantId:variant.id,fromShelfId:shelfA.id,toShelfId:shelfB.id,quantity:1,reason:'Reorganización'})),/pares con QR/);
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfA.id,quantity:-1,reason:'Merma de prueba ECOMM-200',reasonCode:'DETERIORO'})),/con QR/);
        assert.equal(await sellable(),3);
        await check('traslados');

        // 4. Stock sin QR (anterior a la serialización; ECOMM-222: un ajuste ya no lo crea): aparece como pendiente, se serializa sin mover stock y no admite de más.
        await assert.rejects(tx(c=>warehouse.adjust(c,{variantId:variant.id,shelfId:shelfB.id,quantity:2,reason:'Conteo con sobrante ECOMM-200',reasonCode:'DIFERENCIA_CONTEO'})),/solo se dan de baja/);
        await addWithoutQr(shelfB,2);
        let pending=(await warehouse.pendingSerialization(sellerCtx)).filter((row:any)=>String(row.variantId)===String(variant.id));
        assert.deepEqual(pending.map((row:any)=>[row.shelfCode,row.pending]),[[shelfB.code,2]]);
        const serial=await tx(c=>warehouse.serialize(c,{variantId:variant.id,shelfId:shelfB.id,quantity:2,requestKey:`serie-${stamp}`}));
        assert.equal(serial.pairs,2);assert.equal(serial.onHand,3,'serializar no mueve stock');
        await assert.rejects(tx(c=>warehouse.serialize(c,{variantId:variant.id,shelfId:shelfB.id,quantity:1})),/no quedan pares/);
        pending=(await warehouse.pendingSerialization(sellerCtx)).filter((row:any)=>String(row.variantId)===String(variant.id));
        assert.equal(pending.length,0);
        assert.equal(await sellable(),5);
        await check('serialización');
        // ECOMM-222: «Ingreso del taller» solo ofrece las variantes que ya entraron al almacén.
        assert.deepEqual(await warehouse.receivedVariants(sellerCtx,product.id),[String(variant.id)]);
        const fresh=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:'Prueba solo en la ficha',slug:`pairs-ficha-${stamp}`,description:''}]});
        await app.get(ProductVariantService).create(sellerCtx,[{productId:fresh.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name:'Solo en la ficha'}]}]);
        assert.deepEqual(await warehouse.receivedVariants(sellerCtx,fresh.id),[],'la variante que nunca ingresó no aparece');

        // 5. Pedido pagado: el alistamiento valida el par, usa su percha real y es idempotente ante un doble escaneo.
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
            const email=`pairs-${name}-${stamp}@example.invalid`;
            const created=await app.get(CustomerService).create(ctx,{firstName:'Prueba',lastName:'Pares',emailAddress:email},'Prueba-2026');
            assert.equal((created as any).errorCode,undefined,JSON.stringify(created));
            await request(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename}}`);
            const added=await request(`mutation {addItemToOrder(productVariantId:"${variant.id}",quantity:${quantity}){__typename ...on Order{id}}}`);
            assert.equal(added.data.addItemToOrder.__typename,'Order',JSON.stringify(added));
            await request('mutation {setOrderShippingAddress(input:{fullName:"Prueba pares",streetLine1:"Dirección de prueba",city:"Ambato",province:"Tungurahua",postalCode:"180150",countryCode:"EC"}){__typename}}');
            const quote=await request('{marketplaceShippingOptions{groups{channelId options{carrierId}}}}');
            const choices=quote.data.marketplaceShippingOptions.groups.map((group:any)=>`{channelId:"${group.channelId}",carrierId:"${group.options[0].carrierId}"}`).join(',');
            await request(`mutation {setMarketplaceShipping(input:{community:false,choices:[${choices}]}){mode}}`);
            const job=(await request('mutation {reserveMarketplaceCheckout{id state result errorCode message}}')).data.reserveMarketplaceCheckout;
            assert.equal(job.errorCode,null,JSON.stringify(job));
            await until(async()=>(await request(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).data.marketplaceCheckoutJob.state==='completed','No se preparó el pedido');
            const [order]=await orders.getSellerOrders(ctx,(await orders.findOne(ctx,added.data.addItemToOrder.id))!);
            const full=(await orders.findOne(ctx,order.id,['lines']))!;
            const proof=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba').toString('base64')}`;
            await tx(c=>warehouse.saveProof(c,{orderId:full.id,reference:`PAR-${name}-${stamp}`,institution:'Banco de prueba',amount:full.totalWithTax,file:proof}));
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
        const order1=await paidOrder(2,'cancelado');
        const [p1,p2]=await pickable(order1.id);
        // shelfId apunta a una percha cualquiera: con par, se usa la percha donde está registrado.
        const scan1=await tx(c=>warehouse.scan(c,{orderLineId:order1.lineId,shelfId:p1.loc===locA?shelfB.id:shelfA.id,code:p1.code}));
        assert.equal(scan1.repeated,false);assert.equal(scan1.shelfCode,p1.loc===locA?shelfA.code:shelfB.code);
        const scanAgain=await tx(c=>warehouse.scan(c,{orderLineId:order1.lineId,code:p1.code}));
        assert.equal(scanAgain.repeated,true,'un doble escaneo no falla');assert.equal(scanAgain.scanned,1);
        await tx(c=>warehouse.scan(c,{orderLineId:order1.lineId,code:p2.code}));
        const picked=(await pairs()).filter((row:any)=>row.state==='ALISTADO');
        assert.equal(picked.length,2);assert.ok(picked.every((row:any)=>row.line===Number(order1.lineId)));
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:p1.code,shelf:shelfA.code})),/alistado/);
        await check('alistamiento');

        // 6. Cancelar el pedido libera los escaneos: los pares vuelven a percha y su QR valida otro pedido.
        const cancelled=await admin('mutation ($input:CancelOrderInput!){cancelOrder(input:$input){__typename ...on Order{state} ...on ErrorResult{message}}}',{input:{orderId:order1.id,reason:'Prueba ECOMM-200'}});
        assert.equal(cancelled.data.cancelOrder.state,'Cancelled',JSON.stringify(cancelled));
        const [{n:leftScans}]=await connection.rawConnection.query('SELECT count(*)::int AS n FROM warehouse_pick_scan WHERE "orderId"=$1',[order1.id]);
        assert.equal(leftScans,0,'el pedido cancelado no conserva escaneos');
        assert.ok((await pairs()).every((row:any)=>row.state==='EN_PERCHA'&&row.line===null));
        const released=await connection.rawConnection.query(`SELECT count(*)::int AS n FROM warehouse_pair_event e JOIN label_code c ON c.id=e."labelCodeId" WHERE e.type='LIBERADO' AND c.code = ANY($1)`,[[p1.code,p2.code]]);
        assert.equal(released[0].n,2);
        await check('cancelación');

        // ECOMM-205: los pares liberados siguen en su percha y quedan por reubicar con el pedido cancelado; ubicarlos otra vez quita la tarea.
        const ownTasks=async()=>(await warehouse.relocationTasks(sellerCtx)).filter((task:any)=>[p1.code,p2.code].includes(task.code));
        assert.deepEqual((await ownTasks()).map((task:any)=>[task.code,task.orderCode]).sort(),[[p1.code,order1.code],[p2.code,order1.code]].sort(),'los dos pares liberados quedan por reubicar');
        const back=await tx(c=>warehouse.placePair(c,{code:p1.code,shelf:p1.loc===locA?shelfA.code:shelfB.code}));
        assert.equal(back.alreadyThere,false,'un par por reubicar escaneado en su percha se confirma');
        assert.deepEqual((await ownTasks()).map((task:any)=>task.code),[p2.code]);
        const [{type:lastType}]=await connection.rawConnection.query(`SELECT e.type FROM warehouse_pair_event e JOIN label_code c ON c.id=e."labelCodeId" WHERE c.code=$1 ORDER BY e.id DESC LIMIT 1`,[p1.code]);
        assert.equal(lastType,'REUBICADO');
        await check('reubicación');

        // 7. El mismo QR alista un pedido nuevo; con los documentos, el despacho deja los pares DESPACHADO.
        const order2=await paidOrder(1,'despachado');
        // ECOMM-205: el alistamiento avisa que la variante tiene un par por reubicar y dice dónde están sus pares.
        const line2=(await warehouse.orders(sellerCtx)).find(order=>String(order.id)===order2.id)!.lines[0];
        assert.equal(line2.relocationPending,1,'el par por reubicar se avisa al alistar');
        assert.ok(line2.positions.length>0&&line2.positions.every((position:any)=>position.code==='N1'),JSON.stringify(line2.positions));
        const [again1]=await pickable(order2.id);
        await tx(c=>warehouse.scan(c,{orderLineId:order2.lineId,code:again1.code}));
        const proof=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba').toString('base64')}`;
        const factura=`data:text/xml;base64,${Buffer.from('<?xml version="1.0"?><factura/>').toString('base64')}`;
        for(const [kind,file,fileName] of [['GUIA_REMISION',proof,'remision.pdf'],['GUIA_ENVIO',proof,'envio.pdf'],['FACTURA',factura,'factura.xml']]){
            await tx(c=>warehouse.addDispatchDocument(c,{orderId:order2.id,kind,fileName,file}));
        }
        await tx(c=>warehouse.dispatch(c,order2.id,'Entrega de prueba',`GUIA-${stamp}`));
        const shipped=(await pairs()).filter((row:any)=>row.state==='DESPACHADO');
        assert.deepEqual(shipped.map((row:any)=>[row.code,row.loc]),[[again1.code,null]]);
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:again1.code,shelf:shelfA.code})),/despachado/);
        assert.equal(await sellable(),4);
        await check('despacho');

        // 8. El historial del par es inmutable.
        await assert.rejects(connection.rawConnection.query(`UPDATE warehouse_pair_event SET note='x' WHERE "labelCodeId"=(SELECT id FROM label_code WHERE code=$1)`,[again1.code]),/inmutable/);
        await assert.rejects(connection.rawConnection.query(`DELETE FROM warehouse_pair_event WHERE "labelCodeId"=(SELECT id FROM label_code WHERE code=$1)`,[again1.code]),/inmutable/);
        const history=(await connection.rawConnection.query(`SELECT e.type FROM warehouse_pair_event e JOIN label_code c ON c.id=e."labelCodeId" WHERE c.code=$1 ORDER BY e.id`,[again1.code])).map((row:any)=>row.type);
        assert.equal(history[0],'RECIBIDO');assert.equal(history[history.length-1],'DESPACHADO');assert.ok(history.includes('UBICADO'));

        // ECOMM-205: percha con niveles y columnas: la posición se valida, se ve en el mapa y en la tabla, y la forma no deja cajas sin lugar.
        const shelfC=await tx(c=>warehouse.createShelf(c,{code:`PAR-${stamp}-C`,levels:2,columnsPerLevel:[3,0]}));
        assert.deepEqual([shelfC.levels,shelfC.columnsPerLevel],[2,[3,0]]);
        const free=(await pairs()).filter((row:any)=>row.state==='EN_PERCHA');
        assert.ok(free.length>=2,'faltan pares en percha para probar posiciones');
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:free[0].code,shelf:shelfC.code})),/Elige el nivel/);
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:free[0].code,shelf:shelfC.code,level:2,column:1})),/no tiene columnas/);
        assert.equal((await tx(c=>warehouse.placePair(c,{code:free[0].code,shelf:shelfC.scanCode,level:1,column:2}))).position,'N1-C2');
        assert.equal((await tx(c=>warehouse.placePair(c,{code:free[1].code,shelf:shelfC.code,level:2}))).position,'N2');
        assert.equal((await tx(c=>warehouse.placePair(c,{code:free[0].code,shelf:shelfC.code,level:1,column:2}))).alreadyThere,true);
        const onHandC=async()=>Number((await connection.rawConnection.query('SELECT "stockOnHand" FROM stock_level WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[variant.id,shelfC.stockLocationId]))[0].stockOnHand);
        assert.equal(await onHandC(),2);
        await tx(c=>warehouse.placePair(c,{code:free[0].code,shelf:shelfC.code,level:1,column:3}));
        assert.equal(await onHandC(),2,'cambiar de posición en la misma percha no mueve stock');
        const [{type:moveType}]=await connection.rawConnection.query(`SELECT e.type FROM warehouse_pair_event e JOIN label_code c ON c.id=e."labelCodeId" WHERE c.code=$1 ORDER BY e.id DESC LIMIT 1`,[free[0].code]);
        assert.equal(moveType,'POSICION');
        const map=await warehouse.shelfMap(sellerCtx);
        assert.deepEqual(map.cells.filter((cell:any)=>cell.shelfId===String(shelfC.id)).map((cell:any)=>[cell.level,cell.column,cell.pairs]).sort(),[[1,3,1],[2,null,1]]);
        // ECOMM-209: productos de la percha por variante y posición, con el nivel de arriba primero.
        const products=await warehouse.shelfProducts(sellerCtx,shelfC.id);
        assert.deepEqual(products.map((row:any)=>[row.variantId,row.level,row.column,row.pairs,row.picked]),[[String(variant.id),2,null,1,0],[String(variant.id),1,3,1,0]]);
        assert.ok(products.every((row:any)=>row.sku&&row.variantName),'cada fila dice su SKU y su nombre');
        const listed=await warehouse.pairList(sellerCtx,{shelfId:shelfC.id,level:1,column:3});
        assert.deepEqual([listed.totalItems,listed.items[0]?.code,listed.items[0]?.position],[1,free[0].code,'N1-C3']);
        await assert.rejects(tx(c=>warehouse.updateShelf(c,{id:shelfC.id,levels:1,columnsPerLevel:[3]})),/Hay 1 par en N2, que ya no existiría/);
        const reshaped=await tx(c=>warehouse.updateShelf(c,{id:shelfC.id,levels:2,columnsPerLevel:[4,0]}));
        assert.deepEqual(reshaped.columnsPerLevel,[4,0]);
        await check('posiciones');

        // 9. Reimprimir un ingreso usa su mismo lote y no admite más pares de los que tiene.
        const pdf=app.get(LabelPdfService);
        const draft={design:JSON.stringify({objects:[{data:{field:'qr'}},{data:{field:'barcode'}}]}),widthMm:50,heightMm:30};
        const layout={paper:'a4',columns:3,rows:8,marginTopMm:10,marginRightMm:10,marginBottomMm:10,marginLeftMm:10};
        const labelCtx=sellerCtx.copy();(labelCtx as any).userHasAllPermissions=(permissions:string[])=>!permissions.includes('SuperAdmin');
        // ECOMM-205: la plantilla debe llevar el QR de alistamiento y el código de barras.
        await assert.rejects(pdf.validate(labelCtx,{draft:{...draft,design:JSON.stringify({objects:[{data:{field:'qr'}}]})},layout,items:[{variantId:String(variant.id),quantity:1}],reprintBatch:first.labelBatchId}),/Código de barras/);
        assert.equal(await pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:3}],reprintBatch:first.labelBatchId}),first.labelBatchId);
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:4}],reprintBatch:first.labelBatchId}),/tiene 3 pares/);
        // El dashboard envía todas las variantes del producto: las que van en 0 no cuentan; otra variante con etiquetas se rechaza.
        const otherProduct=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:'Prueba otra talla',slug:`pairs-other-${stamp}`,description:''}]});
        const [sibling]=await app.get(ProductVariantService).create(sellerCtx,[{productId:otherProduct.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name:'Otra talla'}]}]);
        assert.equal(await pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:3},{variantId:String(sibling.id),quantity:0}],reprintBatch:first.labelBatchId}),first.labelBatchId);
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:2},{variantId:String(sibling.id),quantity:1}],reprintBatch:first.labelBatchId}),/tiene 3 pares/);
        // ECOMM-223: la vista previa no registra nada. Descargar o imprimir anota las etiquetas una vez; después solo el
        // administrador las reimprime, y también queda registrado.
        const labelCodes=app.get(LabelCodeService);
        assert.equal((await labelCodes.prints(sellerCtx,[first.labelBatchId])).length,0,'pedir la vista previa no es imprimir');
        const firstLabels=(await labelCodes.receiptLabels(sellerCtx,first.labelBatchId,false,3,false))!;
        const plan={codes:firstLabels.map(label=>label.id),batches:[] as string[],prints:[[first.labelBatchId,3]] as Array<[string,number]>,reprint:false};
        await tx(c=>labelCodes.confirmPrint(c,plan));
        await assert.rejects(tx(c=>labelCodes.confirmPrint(c,plan)),/ya se imprimieron/,'el mismo PDF no se registra dos veces');
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:1}],reprintBatch:first.labelBatchId}),/ya se imprimieron/);
        const clerkCtx=sellerCtx.copy();(clerkCtx as any).userHasAllPermissions=(permissions:string[])=>!permissions.includes('SuperAdmin')&&!permissions.includes('UpdateSeller');
        await assert.rejects(pdf.validate(clerkCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:3}],reprintBatch:first.labelBatchId,reprint:true}),/Solo el administrador/);
        assert.equal(await pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:3}],reprintBatch:first.labelBatchId,reprint:true}),first.labelBatchId);
        await tx(c=>labelCodes.confirmPrint(c,{...plan,reprint:true}));
        // ECOMM-208: sin un ingreso, Etiquetas imprime cajas de Bodega (`pairPrint`) y ya no emite códigos nuevos.
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:1}]}),/cajas registradas en Bodega/);
        const stock=(await app.get(LabelCodeService).pairStock(sellerCtx,product.id)).find(entry=>entry.variantId===String(variant.id))!;
        assert.ok(stock.boxes>0&&stock.unprinted<=stock.boxes,'cajas de la variante en Bodega');
        assert.notEqual(await pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:stock.boxes}],pairPrint:{onlyUnprinted:false},reprint:true}),first.labelBatchId);
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:stock.boxes+1}],pairPrint:{onlyUnprinted:false},reprint:true}),new RegExp(`tiene ${stock.boxes} caja`));
        const toPrint=await app.get(LabelCodeService).pairLabels(sellerCtx,variant.id,false,stock.boxes);
        await app.get(LabelCodeService).markPrinted(sellerCtx,toPrint.map(label=>label.id));
        assert.equal(await app.get(LabelCodeService).pairCount(sellerCtx,variant.id,true),0,'impresas, ya no quedan cajas sin imprimir');
        await assert.rejects(pdf.validate(labelCtx,{draft,layout,items:[{variantId:String(variant.id),quantity:1}],pairPrint:{onlyUnprinted:true}}),/no tiene cajas sin imprimir/);
        // ECOMM-205: cada impresión queda registrada con su usuario (ECOMM-223: la primera y la reimpresión).
        const prints=await app.get(LabelCodeService).prints(sellerCtx,[first.labelBatchId]);
        assert.deepEqual(prints.map((row:any)=>row.labels),[3,3],'la impresión y la reimpresión del ingreso');
        assert.ok(prints.every((row:any)=>row.actorName));

        // 10. ECOMM-212: pares sin percha. Dos ingresos de la misma variante y stock anterior sin QR se unen, se imprimen y se rechazan.
        const reception=app.get(WarehouseReceptionService),codes=app.get(LabelCodeService);
        const pendingOf=async()=>(await reception.pending(sellerCtx)).receipts.filter((row:any)=>String(row.variantId)===String(sibling.id));
        const one=await tx(c=>warehouse.receive(c,{variantId:sibling.id,quantity:3,reason:'Remisión A',requestKey:`a-${stamp}`}));
        const two=await tx(c=>warehouse.receive(c,{variantId:sibling.id,quantity:2,reason:'Remisión B',requestKey:`b-${stamp}`}));
        let waiting=await pendingOf();
        assert.deepEqual(waiting.map((row:any)=>[String(row.id),row.pending,row.unprinted]),[[String(two.receiptId),2,2],[String(one.receiptId),3,3]]);
        assert.equal(waiting[0].product?.productName,'Prueba otra talla');
        const onHand=async(locationId:any)=>Number((await connection.rawConnection.query('SELECT "stockOnHand" n FROM stock_level WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[sibling.id,locationId]))[0]?.n??0);
        const [{id:receptionId}]=await connection.rawConnection.query(`SELECT "stockLocationId" id FROM warehouse_reception_area WHERE "channelId"=$1 AND kind='RECEPCION'`,[seller.id]);
        const legacyLocation=await tx(c=>app.get(StockLocationService).create(c,{name:`Anterior ${stamp}`}));
        await tx(c=>warehouse.adjustStock(c,sibling.id,legacyLocation.id,4));
        assert.deepEqual((await reception.pending(sellerCtx)).legacy.filter((row:any)=>String(row.variantId)===String(sibling.id)).map((row:any)=>row.onHand),[4]);
        const mergeInput={receiptIds:[String(one.receiptId),String(two.receiptId)],legacy:[{variantId:sibling.id,sourceLocationId:legacyLocation.id}],name:'Remisión unida',requestKey:`union-${stamp}`};
        const group=await tx(c=>reception.merge(c,mergeInput));
        assert.equal(group.receipts,3);
        assert.deepEqual([await onHand(legacyLocation.id),await onHand(receptionId)],[0,9],'el stock sin QR pasa a recepción sin cambiar el total');
        await tx(c=>reception.merge(c,mergeInput));
        waiting=await pendingOf();
        assert.deepEqual([waiting.length,waiting.reduce((sum:number,row:any)=>sum+row.pending,0)],[3,9],'repetir la unión no emite otros QR');
        assert.equal(new Set(waiting.map((row:any)=>row.groupId)).size,1);assert.equal(waiting[0].groupName,'Remisión unida');
        await assert.rejects(tx(c=>reception.merge(c,{receiptIds:[String(first.receiptId),'999999999'],name:'Otra',requestKey:`otra-${stamp}`})),/no existe en este almacén/);
        // La primera caja del primer ingreso ya tiene percha: con `onlyReception` no se vuelve a imprimir.
        const [placedCode]=(await codes.receiptLabels(sellerCtx,one.labelBatchId!,false,1))!;
        await tx(c=>warehouse.placePair(c,{code:placedCode.code,shelf:shelfB.code}));
        assert.deepEqual([(await codes.batchSummary(sellerCtx,one.labelBatchId!))?.count,(await codes.batchSummary(sellerCtx,one.labelBatchId!,true))?.count],[3,2]);
        assert.ok(!(await codes.receiptLabels(sellerCtx,one.labelBatchId!,true,10))!.some(label=>label.code===placedCode.code));
        const sheet={draft,layout,reprintBatches:[{variantId:String(sibling.id),batch:one.labelBatchId},{variantId:String(sibling.id),batch:two.labelBatchId}],onlyReception:true};
        assert.match(await pdf.validate(labelCtx,{...sheet,items:[{variantId:String(sibling.id),quantity:4}]}),/^[a-f0-9-]{36}$/);
        await assert.rejects(pdf.validate(labelCtx,{...sheet,items:[{variantId:String(sibling.id),quantity:5}]}),/tienen 4 pares/);
        // Rechazo: solo lo que sigue en recepción, con un asiento por ingreso y sin tocar la caja ubicada.
        const rejectInput={receiptIds:[String(one.receiptId),String(two.receiptId)],reasonCode:'ERROR_REGISTRO',reason:'Remisión cargada dos veces'};
        assert.equal((await tx(c=>reception.reject(c,rejectInput))).pairs,4);
        assert.deepEqual([await onHand(receptionId),await onHand(locB)],[4,1]);
        assert.deepEqual((await connection.rawConnection.query(`SELECT m.quantity,n."reasonCode" FROM warehouse_movement_note n JOIN stock_movement m ON m.id=n."stockMovementId" WHERE m."productVariantId"=$1 AND n.operation='PAR_ANULADO' ORDER BY m.id`,[sibling.id])).map((row:any)=>[Number(row.quantity),row.reasonCode]),[[-2,'ERROR_REGISTRO'],[-2,'ERROR_REGISTRO']]);
        assert.equal(Number((await connection.rawConnection.query(`SELECT count(*) n FROM warehouse_pair_event e JOIN warehouse_pair p ON p.id=e."pairId" WHERE p."productVariantId"=$1 AND e.type='BAJA' AND e."toState"='ANULADO' AND e."stockMovementId" IS NOT NULL`,[sibling.id]))[0].n),4);
        assert.equal((await codes.batchSummary(sellerCtx,one.labelBatchId!))?.count,1,'las cajas rechazadas no se reimprimen');
        await assert.rejects(tx(c=>reception.reject(c,rejectInput)),/ya no tienen pares sin percha/);
        const rejectedCode=(await connection.rawConnection.query(`SELECT c.code FROM warehouse_pair p JOIN label_code c ON c.id=p."labelCodeId" WHERE p."productVariantId"=$1 AND p.state='ANULADO' LIMIT 1`,[sibling.id]))[0].code;
        await assert.rejects(tx(c=>warehouse.placePair(c,{code:rejectedCode,shelf:shelfB.code})),/No se puede ubicar este par/);
        assert.equal((await warehouse.receipts(sellerCtx)).receipts.find((row:any)=>String(row.id)===String(one.receiptId))?.annulled,2);

        // 11. ECOMM-214: los pares de un ingreso no se venden hasta ubicarlos (ECOMM-216: sin percha de destino). Aviso de ingreso repetido.
        const sellableOf=async()=>(await app.get(StockLevelService).getAvailableStock(sellerCtx,sibling.id)).stockOnHand;
        const before=[await sellableOf(),await onHand(locB)];
        const aimedInput={variantId:sibling.id,quantity:5,reason:'Remisión C',requestKey:`destino-${stamp}`};
        const similarOf=(quantity:number,requestKey?:string)=>reception.similar(sellerCtx,[{variantId:sibling.id,quantity,requestKey}]);
        assert.equal((await similarOf(5)).length,0);
        const aimed=await tx(c=>warehouse.receive(c,aimedInput));
        assert.equal(aimed.shelfCode,'RECEPCION');
        assert.deepEqual([await sellableOf(),await onHand(locB)],before,'un ingreso no vende ni suma en una percha');
        assert.equal((await tx(c=>warehouse.receive(c,aimedInput))).repeated,true);
        const [similar]=await similarOf(5);
        assert.deepEqual([similar.variantId,similar.quantity,similar.reason,similar.minutesAgo],[String(sibling.id),5,'Remisión C',0]);
        assert.equal((await similarOf(5,`destino-${stamp}`)).length,0,'un reintento del mismo ingreso no avisa');
        assert.equal((await similarOf(6)).length,0);
        assert.equal((await similarOf(2)).length,0,'un ingreso rechazado entero no cuenta');
        const [aimedCode]=(await codes.receiptLabels(sellerCtx,aimed.labelBatchId!,false,1))!;
        const read=await warehouse.scanLookup(sellerCtx,aimedCode.code);
        assert.deepEqual([read.pairState,read.placementError,read.pairPosition,read.product?.productName],['EN_RECEPCION',null,'','Prueba otra talla']);
        assert.equal((await onHand(locB)),before[1],'leer una caja no la ubica');
        assert.match((await warehouse.scanLookup(sellerCtx,rejectedCode)).placementError??'',/No se puede ubicar este par/);
        assert.match((await warehouse.scanLookup(sellerCtx,sibling.sku)).placementError??'',/no identifica una caja/);
        await tx(c=>warehouse.placePair(c,{code:aimedCode.code,shelf:shelfB.code}));
        assert.deepEqual([await sellableOf(),await onHand(locB)],[before[0]+1,before[1]+1]);

        // 12. ECOMM-216: traslado de varias cajas con QR. En la misma percha cambia la posición; a otra, también el stock.
        const moves=app.get(WarehouseMoveService);
        const shelfD=await tx(c=>warehouse.createShelf(c,{code:`PAR-${stamp}-D`,levels:2,columnsPerLevel:[2,0]}));
        const locD=Number(shelfD.stockLocationId);
        const boxes=(await codes.receiptLabels(sellerCtx,aimed.labelBatchId!,false,5))!.map((row:any)=>row.code as string);
        for(const code of boxes.slice(1,4))await tx(c=>warehouse.placePair(c,{code,shelf:shelfD.code,level:1,column:1}));
        const movable=async(id:any)=>(await moves.movable(sellerCtx,id)).filter(row=>row.sku===sibling.sku).map(row=>[row.level,row.column,row.codes,row.free]);
        assert.deepEqual(await movable(shelfD.id),[[1,1,boxes.slice(1,4),3]]);
        const placeOf=async(code:string)=>(await connection.rawConnection.query(`SELECT p.state,p."stockLocationId" loc,p."shelfLevel" level,p."shelfColumn" "column" FROM warehouse_pair p JOIN label_code c ON c.id=p."labelCodeId" WHERE c.code=$1`,[code]))[0];
        const moveInput={fromShelfId:shelfD.id,toShelfId:shelfD.id,level:2,codes:[boxes[1]],reasonCode:'REORGANIZACION'};
        const movementsOf=async()=>Number((await connection.rawConnection.query('SELECT count(*) n FROM stock_movement WHERE "productVariantId"=$1',[sibling.id]))[0].n);
        const movementsBefore=await movementsOf();
        assert.deepEqual(await tx(c=>moves.move(c,moveInput)),{boxes:1,shelfCode:shelfD.code,position:'N2'});
        assert.deepEqual(await placeOf(boxes[1]),{state:'EN_PERCHA',loc:locD,level:2,column:null});
        assert.equal(await movementsOf(),movementsBefore,'cambiar de lugar en la misma percha no mueve stock');
        await assert.rejects(tx(c=>moves.move(c,moveInput)),/lugar de destino diferente/);
        const totalBefore=await sellableOf(),shelfBBefore=await onHand(locB);
        // Una caja que no está en el origen detiene el traslado completo.
        await assert.rejects(tx(c=>moves.move(c,{...moveInput,toShelfId:shelfB.id,level:null,codes:[boxes[1],boxes[2],boxes[4]]})),/1 caja ya no está en/);
        assert.deepEqual([(await placeOf(boxes[1])).loc,(await placeOf(boxes[2])).loc,await onHand(locB)],[locD,locD,shelfBBefore]);
        assert.equal((await tx(c=>moves.move(c,{...moveInput,toShelfId:shelfB.id,level:null,codes:[boxes[1],boxes[2]],reasonCode:'OTRO',otherReason:'Pintan la percha'}))).boxes,2);
        assert.deepEqual([await onHand(locD),await onHand(locB),await sellableOf()],[1,shelfBBefore+2,totalBefore],'trasladar no cambia el total');
        assert.deepEqual((await connection.rawConnection.query(`SELECT m.quantity,n.operation,n.reason FROM warehouse_movement_note n JOIN stock_movement m ON m.id=n."stockMovementId" WHERE m."productVariantId"=$1 ORDER BY m.id DESC LIMIT 2`,[sibling.id])).map((row:any)=>[Number(row.quantity),row.operation,row.reason.startsWith('Pintan la percha')]),[[2,'TRASLADO_ENTRADA',true],[-2,'TRASLADO_SALIDA',true]]);
        assert.equal((await connection.rawConnection.query(`SELECT e.type,e.note FROM warehouse_pair_event e JOIN label_code c ON c.id=e."labelCodeId" WHERE c.code=$1 ORDER BY e.id DESC LIMIT 1`,[boxes[1]]))[0].note,`${shelfD.code} N2 → ${shelfB.code} N1. Pintan la percha`);
        // Los pares reservados no salen de la percha: el tope que muestra la pantalla es el que aplica el servidor.
        await connection.rawConnection.query('UPDATE stock_level SET "stockAllocated"="stockOnHand" WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[sibling.id,locD]);
        assert.deepEqual(await movable(shelfD.id),[[1,1,[boxes[3]],0]]);
        await assert.rejects(tx(c=>moves.move(c,{...moveInput,toShelfId:shelfB.id,level:null,codes:[boxes[3]]})),/pares libres/);
        await connection.rawConnection.query('UPDATE stock_level SET "stockAllocated"=0 WHERE "productVariantId"=$1 AND "stockLocationId"=$2',[sibling.id,locD]);
        for(const wrong of [{codes:[]},{reasonCode:'PORQUE_SI'},{reasonCode:'OTRO',otherReason:' x '},{level:1},{level:9}])await assert.rejects(tx(c=>moves.move(c,{...moveInput,codes:[boxes[3]],...wrong})));

        console.log(`PAIRS_RESULT ${JSON.stringify({database,variantId:String(variant.id),pairs:await pairs(),levels:await check('final')})}`);
        console.log('PASS ECOMM-200 y ECOMM-205: recepción idempotente, ubicación y traslado por escaneo, serialización, alistamiento por par, liberación al cancelar con tarea por reubicar, despacho, historial inmutable, posiciones por nivel y columna y registro de reimpresiones.');
    }catch(error){
        console.error(workerLog.slice(-2000));throw error;
    }finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
