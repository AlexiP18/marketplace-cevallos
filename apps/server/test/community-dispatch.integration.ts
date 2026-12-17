/**
 * ECOMM-190: despacho conjunto del envío comunitario por el almacén de turno, sobre una copia temporal de PostgreSQL.
 * Uso: node test/run-isolated.cjs community-dispatch.integration.ts
 *
 * Dos talleres con envío comunitario y un tercero sin él venden un par cada uno en el mismo carrito (Shop API real, reserva
 * por el Worker): un envío mixto (ECOMM-156).
 * Cada taller aprueba su pago, escanea su par, adjunta su factura y entrega al almacén de turno. Se comprueba:
 *  - un pedido del envío no se despacha por separado;
 *  - el almacén de turno no despacha sin las entregas ni sin sus tres documentos, y otro taller no puede despacharlo;
 *  - al confirmar, cada pedido de taller queda Shipped en su canal con la guía del envío, y el envío queda SHIPPED;
 *  - el pedido del taller que envía aparte no figura en el envío comunitario y se despacha por separado con su guía.
 */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {bootstrap,runMigrations,ChannelService,CustomerService,OrderService,ProductService,ProductVariantService,RequestContext,RequestContextService,TransactionalConnection,User} from '@vendure/core';
import {GlobalFlag} from '@vendure/common/lib/generated-types';
import {config} from '../src/vendure-config';
import {MarketplacePlugin} from '../src/plugins/marketplace/marketplace.plugin';
import {LabelingPlugin} from '../src/plugins/labeling/labeling.plugin';
import {StatisticsPlugin} from '../src/plugins/statistics/statistics.plugin';
import {LabelCodeService} from '../src/plugins/labeling/services/label-code.service';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {CommunityDispatchService} from '../src/plugins/warehouse/services/community-dispatch.service';
import {CommunityShipmentService} from '../src/plugins/shipping/services/community-shipment.service';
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
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-community-dispatch-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),orders=app.get(OrderService);
        const community=app.get(CommunityDispatchService),labels=app.get(LabelCodeService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const sellers=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 3");
        assert.equal(sellers.length,3,'Se requieren tres talleres activos en la copia');
        assert.ok(await marketplaceShippingMethod(connection,ctx));
        const stamp=Date.now();
        // Cada taller: transferencia, envío comunitario, un producto con 2 pares en una percha y sus etiquetas QR.
        const workshops:Array<{ctx:RequestContext;channelId:string;variantId:string;shelfId:string;codes:string[]}>=[];
        for(const [index,seller] of sellers.entries()){
            const channel=(await channels.findOne(ctx,seller.id))!;
            const sellerCtx=ctx.copy();(sellerCtx as any)._channel=channel;
            // Los dos primeros van en el envío comunitario; el tercero envía aparte.
            await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1,"allowsCombinedShipping"=$3 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id,index<2]);
            const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:`Prueba envío comunitario ${index}`,slug:`comunitario-${stamp}-${index}`,description:''}]});
            const [variant]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name:`Par comunitario ${index}`}]}]);
            const shelf=await connection.withTransaction(sellerCtx,tx=>warehouse.createShelf(tx,{code:`COM-${stamp}-${index}`}));
            await receiveOnShelf(connection, warehouse, sellerCtx, {variantId:variant.id,shelf,quantity:2,reason:'Fixture de envío comunitario'});
            const batch=randomUUID();
            const codes=await connection.withTransaction(sellerCtx,async tx=>{const issued=await labels.issueMany(tx,variant.id,batch,0,2);await labels.complete(tx,batch);return issued;});
            workshops.push({ctx:sellerCtx,channelId:String(seller.id),variantId:String(variant.id),shelfId:String(shelf.id),codes});
        }
        const port=(app.getHttpServer().address() as any).port;
        let token='';
        async function shop(query:string){
            const response=await fetch(`http://localhost:${port}/shop-api`,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({query})});
            token=response.headers.get('vendure-auth-token')||token;
            const body=await response.json() as any;assert.equal(body.errors,undefined,JSON.stringify(body.errors));
            return body.data;
        }
        // Carrito con un par de cada taller y envío comunitario, como en el checkout.
        const email=`comunitario-${stamp}@example.invalid`;
        const created=await app.get(CustomerService).create(ctx,{firstName:'Prueba',lastName:'Comunitario',emailAddress:email},'Prueba-2026');
        assert.equal((created as any).errorCode,undefined,JSON.stringify(created));
        assert.equal((await shop(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename}}`)).login.__typename,'CurrentUser');
        let aggregateId='';
        for(const workshop of workshops){
            const added=(await shop(`mutation {addItemToOrder(productVariantId:"${workshop.variantId}",quantity:1){__typename ...on Order{id}}}`)).addItemToOrder;
            assert.equal(added.__typename,'Order',JSON.stringify(added));aggregateId=String(added.id);
        }
        await shop('mutation {setOrderShippingAddress(input:{fullName:"Prueba comunitario",streetLine1:"Dirección de prueba",city:"Quito",province:"Pichincha",postalCode:"170150",countryCode:"EC"}){__typename}}');
        const [first,second,separate]=workshops;
        const members=[first,second];
        const quote=(await shop('{marketplaceShippingOptions{community{channelIds options{carrierId}} groups{channelId options{carrierId}}}}')).marketplaceShippingOptions;
        assert.ok(quote.community,'Los dos talleres deben ofrecer envío comunitario');
        assert.deepEqual([...quote.community.channelIds].sort(),members.map(item=>item.channelId).sort(),'el tercer taller envía aparte');
        const carrierId=quote.community.options[0].carrierId;
        const separateCarrier=quote.groups.find((group:any)=>group.channelId===separate.channelId).options[0].carrierId;
        await shop(`mutation {setMarketplaceShipping(input:{community:true,choices:[${members.map(item=>`{channelId:"${item.channelId}",carrierId:"${carrierId}"}`).join(',')},{channelId:"${separate.channelId}",carrierId:"${separateCarrier}"}]}){mode}}`);
        const job=(await shop('mutation {reserveMarketplaceCheckout{id state result errorCode message}}')).reserveMarketplaceCheckout;
        assert.equal(job.errorCode,null,JSON.stringify(job));
        await until(async()=>(await shop(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).marketplaceCheckoutJob.state==='completed','No se preparó el pedido');

        const [shipment]=await connection.rawConnection.query('SELECT id,"consolidatorChannelId" AS consolidator,status FROM community_shipment WHERE "aggregateOrderId"=$1',[aggregateId]);
        assert.ok(shipment,'El pedido debe registrar el envío comunitario');assert.equal(shipment.status,'PENDING');
        const consolidator=members.find(item=>item.channelId===String(shipment.consolidator))!,other=members.find(item=>item!==consolidator)!;
        assert.ok(consolidator,'El almacén de turno debe ser uno de los talleres del carrito');
        const sellerOrders=await orders.getSellerOrders(ctx,(await orders.findOne(ctx,aggregateId))!);
        const orderOf=async(workshop:typeof workshops[number])=>{
            for(const order of sellerOrders){const full=(await orders.findOne(ctx,order.id,['lines','lines.productVariant']))!;if(String(full.lines[0].productVariant.id)===workshop.variantId)return full;}
            throw new Error('Falta el pedido del taller');
        };
        const pdf=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba ECOMM-190').toString('base64')}`;
        const shipmentId=String(shipment.id);
        // Cada taller: pago aprobado y par escaneado. Los del envío comunitario: factura y entrega al turno.
        for(const workshop of workshops){
            const order=await orderOf(workshop);
            await connection.withTransaction(workshop.ctx,tx=>warehouse.saveProof(tx,{orderId:order.id,reference:`COM-${stamp}-${workshop.channelId}`,institution:'Banco de prueba',amount:order.totalWithTax,file:pdf}));
            await connection.withTransaction(workshop.ctx,tx=>warehouse.reviewPayment(tx,order.id,true));
            if(workshop===separate){
                // ECOMM-190: el taller que envía aparte no entrega al turno y despacha su pedido con su propia guía.
                await connection.withTransaction(workshop.ctx,tx=>warehouse.scan(tx,{orderLineId:order.lines[0].id,shelfId:workshop.shelfId,code:workshop.codes[0]}));
                await assert.rejects(connection.withTransaction(workshop.ctx,tx=>community.handOver(tx,order.id,true)),/no está en un envío comunitario pendiente/,'no figura en el envío comunitario');
                for(const kind of ['GUIA_REMISION','GUIA_ENVIO','FACTURA'])
                    await connection.withTransaction(workshop.ctx,tx=>warehouse.addDispatchDocument(tx,{orderId:order.id,kind,fileName:`${kind.toLowerCase()}.pdf`,file:pdf}));
                assert.equal(await connection.withTransaction(workshop.ctx,tx=>warehouse.dispatch(tx,order.id,'Servientrega','APARTE-1',{})),true,'se despacha por separado');
                continue;
            }
            await assert.rejects(connection.withTransaction(workshop.ctx,tx=>community.handOver(tx,order.id,true)),/Faltan pares/,'sin alistar no se entrega');
            await connection.withTransaction(workshop.ctx,tx=>warehouse.scan(tx,{orderLineId:order.lines[0].id,shelfId:workshop.shelfId,code:workshop.codes[0]}));
            await assert.rejects(connection.withTransaction(workshop.ctx,tx=>community.handOver(tx,order.id,true)),/factura electrónica/,'sin factura no se entrega');
            await connection.withTransaction(workshop.ctx,tx=>warehouse.addDispatchDocument(tx,{orderId:order.id,kind:'FACTURA',fileName:`factura-${workshop.channelId}.pdf`,file:pdf}));
            await assert.rejects(connection.withTransaction(workshop.ctx,tx=>warehouse.dispatch(tx,order.id,'Servientrega','SEPARADO-1',{})),/envío comunitario: entrégalo al almacén de turno/,'no se despacha por separado');
            if(workshop===other){
                await assert.rejects(connection.withTransaction(consolidator.ctx,tx=>community.dispatch(tx,shipmentId,'GUIA-TEMPRANA',false)),/Adjunta|Falta la entrega/,'sin la entrega del otro taller no se despacha');
            }
            assert.equal(await connection.withTransaction(workshop.ctx,tx=>community.handOver(tx,order.id,true)),true);
        }
        await assert.rejects(connection.withTransaction(other.ctx,tx=>community.dispatch(tx,shipmentId,'GUIA-AJENA',false)),/Forbidden|prohib|permi|no tienes/i,'solo el almacén de turno despacha');
        await assert.rejects(connection.withTransaction(consolidator.ctx,tx=>community.dispatch(tx,shipmentId,'GUIA-SIN-DOCS',false)),/Adjunta/,'faltan los documentos del turno');
        for(const kind of ['GUIA_REMISION','GUIA_ENVIO','FACTURA'])
            await connection.withTransaction(consolidator.ctx,tx=>community.addDocument(tx,{shipmentId,kind,fileName:`${kind.toLowerCase()}.pdf`,file:pdf}));
        const board=await connection.withTransaction(consolidator.ctx,tx=>community.board(tx));
        const entry=board.find((item:any)=>String(item.id)===shipmentId) as any;
        assert.equal(entry.blocker,null,JSON.stringify(entry));
        assert.deepEqual(entry.orders.map((item:any)=>item.status),['HANDED_OVER','HANDED_OVER']);
        assert.ok(!entry.orders.some((item:any)=>item.channelId===separate.channelId),'el pedido que va aparte no está en el envío');
        // ECOMM-193: el pedido del almacén de turno se marca listo, no se le «entrega»; el detalle muestra el pedido de cada taller.
        assert.deepEqual(entry.orders.filter((item:any)=>item.consolidates).map((item:any)=>item.channelId),[consolidator.channelId]);
        const shipments=app.get(CommunityShipmentService);
        const detail=await connection.withTransaction(other.ctx,tx=>shipments.shipment(tx,shipmentId)) as any;
        assert.deepEqual(detail.participants.map((item:any)=>[item.channelId,item.orderState]).sort(),members.map(item=>[item.channelId,'PAID']).sort(),'cada taller del envío con su pedido pagado; el que va aparte no figura');
        assert.equal(detail.ownOrderId,String((await orderOf(other)).id),'el taller llega a su pedido');
        assert.equal(await connection.withTransaction(consolidator.ctx,tx=>community.dispatch(tx,shipmentId,'COM-GUIA-1',true)),true);

        const after=await connection.rawConnection.query('SELECT status,"trackingCode" FROM community_shipment WHERE id=$1',[shipmentId]);
        assert.deepEqual(after[0],{status:'SHIPPED',trackingCode:'COM-GUIA-1'});
        const result:Record<string,unknown>[]=[];
        for(const workshop of workshops){
            const order=await orderOf(workshop);
            const [operation]=await connection.rawConnection.query('SELECT details FROM warehouse_order_operation WHERE "orderId"=$1',[order.id]);
            const fulfillments=await connection.rawConnection.query(`SELECT f.state,f."trackingCode" FROM fulfillment f JOIN order_line_reference r ON r."fulfillmentId"=f.id JOIN order_line l ON l.id=r."orderLineId" WHERE l."orderId"=$1 GROUP BY f.id`,[order.id]);
            assert.equal(order.state,'Shipped',`El pedido de ${workshop.channelId} debe quedar despachado`);
            if(workshop===separate){
                assert.deepEqual(fulfillments,[{state:'Shipped',trackingCode:'APARTE-1'}],'el despacho conjunto no toca el pedido que va aparte');
                assert.equal(operation.details.delivery.communityShipmentId,undefined);
                result.push({channelId:workshop.channelId,orderId:String(order.id),state:order.state,fulfillments,separate:true});
                continue;
            }
            assert.deepEqual(fulfillments,[{state:'Shipped',trackingCode:'COM-GUIA-1'}]);
            assert.equal(operation.details.delivery.communityShipmentId,shipmentId);
            assert.ok(operation.details.delivery.sentToCustomerAt,'queda constancia del correo al cliente');
            result.push({channelId:workshop.channelId,orderId:String(order.id),state:order.state,fulfillments,consolidator:workshop===consolidator});
        }
        await assert.rejects(connection.withTransaction(consolidator.ctx,tx=>community.dispatch(tx,shipmentId,'COM-GUIA-2',false)),/ya no está pendiente/);
        console.log(`COMMUNITY_DISPATCH_RESULT ${JSON.stringify({database,shipmentId,consolidator:consolidator.channelId,orders:result})}`);
        console.log('PASS Envío comunitario: cada taller entrega al turno con su factura, el almacén de turno despacha a la vez los dos pedidos y el taller que envía aparte despacha el suyo (ECOMM-190).');
    }catch(error){
        console.error(workerLog.slice(-2000));throw error;
    }finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
