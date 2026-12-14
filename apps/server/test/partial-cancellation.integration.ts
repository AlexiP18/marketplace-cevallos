/**
 * ECOMM-188: cancelación parcial y administrativa fuera de Bodega, sobre una copia temporal de PostgreSQL.
 * Uso: node test/run-isolated.cjs partial-cancellation.integration.ts
 *
 * Un pedido de 3 pares queda reservado en dos perchas (2 + 1). Desde la Admin API (no desde WarehousePlugin) se cancela
 * primero 1 par y luego el resto, en un pedido sin pagar y en otro ya pagado. Después de cada paso se comprueba:
 *  - el resultado de dominio: o la API lo rechaza sin tocar el stock, o libera exactamente los pares cancelados;
 *  - el invariante stockOnHand >= stockAllocated >= 0 en cada percha;
 *  - el cuadre del kardex: los saldos de stock_level coinciden con la suma de stock_movement.
 */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {bootstrap,runMigrations,ChannelService,CustomerService,NativeAuthenticationMethod,OrderService,ProductService,ProductVariantService,RequestContextService,TransactionalConnection,User} from '@vendure/core';
import {PasswordCipher} from '@vendure/core/dist/service/helpers/password-cipher/password-cipher';
import {GlobalFlag} from '@vendure/common/lib/generated-types';
import {config} from '../src/vendure-config';
import {MarketplacePlugin} from '../src/plugins/marketplace/marketplace.plugin';
import {LabelingPlugin} from '../src/plugins/labeling/labeling.plugin';
import {StatisticsPlugin} from '../src/plugins/statistics/statistics.plugin';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {marketplaceShippingMethod} from './shipping-fixture';
import { receiveOnShelf } from './support/receive-on-shelf';

type Level={location:number;onHand:number;allocated:number;kardexOnHand:number;kardexAllocated:number};

async function until(check:()=>Promise<boolean>,message:string) {
    const end=Date.now()+60000;
    while(Date.now()<end){if(await check())return;await new Promise(resolve=>setTimeout(resolve,50));}
    throw new Error(message);
}

async function main(){
    const database=process.env.MARKETPLACE_TEST_DB||'';
    assert.match(database,/^vendure_mq_test_\d+$/,'Se requiere una copia temporal de PostgreSQL');assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database=database;config.apiOptions.port=0;
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-partial-cancel-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    const steps:Record<string,unknown>[]=[];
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
        const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name:'Prueba cancelación parcial',slug:`cancel-${stamp}`,description:''}]});
        const [variant]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price:1000,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name:'Par cancelación'}]}]);
        // Dos perchas con 2 pares cada una: un pedido de 3 queda repartido entre las dos (2 + 1).
        for(let index=0;index<2;index++){
            const shelf=await connection.withTransaction(sellerCtx,tx=>warehouse.createShelf(tx,{code:`CXL-${stamp}-${index}`}));
            await receiveOnShelf(connection, warehouse, sellerCtx, {variantId:variant.id,shelf,quantity:2,reason:'Fixture de cancelación parcial'});
        }
        assert.ok(await marketplaceShippingMethod(connection,ctx));
        const port=(app.getHttpServer().address() as any).port;

        // Superadministrador en la copia temporal: contraseña aleatoria solo para esta base, que se borra al terminar.
        const password=randomUUID();
        await connection.rawConnection.getRepository(NativeAuthenticationMethod).update({user:{id:user.id}} as never,{passwordHash:await app.get(PasswordCipher).hash(password)});
        let adminToken='';
        async function admin(query:string,variables:object={}){
            const response=await fetch(`http://localhost:${port}/admin-api`,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true','vendure-token':sellerChannel.token,...(adminToken?{Authorization:`Bearer ${adminToken}`}:{})},body:JSON.stringify({query,variables})});
            adminToken=response.headers.get('vendure-auth-token')||adminToken;
            return response.json() as Promise<any>;
        }
        const login=await admin('mutation ($u:String!,$p:String!){login(username:$u,password:$p){__typename}}',{u:user.identifier,p:password});
        assert.equal(login.data.login.__typename,'CurrentUser',JSON.stringify(login));

        function buyer(){
            let token='';
            return async(query:string,allowErrors=false)=>{
                const response=await fetch(`http://localhost:${port}/shop-api`,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({query})});
                token=response.headers.get('vendure-auth-token')||token;
                const body=await response.json() as any;if(!allowErrors)assert.equal(body.errors,undefined,JSON.stringify(body.errors));
                return body;
            };
        }
        /** Carrito real por la Shop API, reservado y preparado por el Worker: devuelve el pedido del taller. */
        async function reservedSellerOrder(quantity:number,name:string){
            const request=buyer(),email=`cancel-${name}-${stamp}@example.invalid`;
            const created=await app.get(CustomerService).create(ctx,{firstName:'Prueba',lastName:'Cancelación',emailAddress:email},'Prueba-2026');
            assert.equal((created as any).errorCode,undefined,JSON.stringify(created));
            assert.equal((await request(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename}}`)).data.login.__typename,'CurrentUser');
            const added=await request(`mutation {addItemToOrder(productVariantId:"${variant.id}",quantity:${quantity}){__typename ...on Order{id}}}`);
            assert.equal(added.data.addItemToOrder.__typename,'Order',JSON.stringify(added));
            await request('mutation {setOrderShippingAddress(input:{fullName:"Prueba cancelación",streetLine1:"Dirección de prueba",city:"Ambato",province:"Tungurahua",postalCode:"180150",countryCode:"EC"}){__typename}}');
            const quote=await request('{marketplaceShippingOptions{groups{channelId options{carrierId}}}}');
            const choices=quote.data.marketplaceShippingOptions.groups.map((group:any)=>`{channelId:"${group.channelId}",carrierId:"${group.options[0].carrierId}"}`).join(',');
            await request(`mutation {setMarketplaceShipping(input:{community:false,choices:[${choices}]}){mode}}`);
            const job=(await request('mutation {reserveMarketplaceCheckout{id state result errorCode message}}')).data.reserveMarketplaceCheckout;
            assert.equal(job.errorCode,null,JSON.stringify(job));
            await until(async()=>(await request(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).data.marketplaceCheckoutJob.state==='completed','No se preparó el pedido');
            const parent=(await orders.findOne(ctx,added.data.addItemToOrder.id))!;
            const [order]=await orders.getSellerOrders(ctx,parent);
            const full=(await orders.findOne(ctx,order.id,['lines']))!;
            assert.equal(full.lines.length,1);assert.equal(full.lines[0].quantity,quantity);
            return {id:String(full.id),lineId:String(full.lines[0].id)};
        }

        async function levels():Promise<Level[]>{
            const rows=await connection.rawConnection.query(`
                SELECT s."stockLocationId" AS location,s."stockOnHand" AS "onHand",s."stockAllocated" AS allocated,
                    COALESCE((SELECT sum(CASE m.type WHEN 'ADJUSTMENT' THEN m.quantity WHEN 'SALE' THEN -abs(m.quantity) WHEN 'CANCELLATION' THEN m.quantity WHEN 'RETURN' THEN m.quantity ELSE 0 END)
                        FROM stock_movement m WHERE m."productVariantId"=s."productVariantId" AND m."stockLocationId"=s."stockLocationId"),0)::int AS "kardexOnHand",
                    COALESCE((SELECT sum(CASE m.type WHEN 'ALLOCATION' THEN m.quantity WHEN 'RELEASE' THEN -m.quantity WHEN 'SALE' THEN -abs(m.quantity) ELSE 0 END)
                        FROM stock_movement m WHERE m."productVariantId"=s."productVariantId" AND m."stockLocationId"=s."stockLocationId"),0)::int AS "kardexAllocated"
                FROM stock_level s WHERE s."productVariantId"=$1 ORDER BY s."stockLocationId"`,[variant.id]);
            return rows.map((row:any)=>({location:Number(row.location),onHand:Number(row.onHand),allocated:Number(row.allocated),kardexOnHand:Number(row.kardexOnHand),kardexAllocated:Number(row.kardexAllocated)}));
        }
        const lineHeld=async(lineId:string)=>Number((await connection.rawConnection.query(`SELECT COALESCE(sum(CASE type WHEN 'ALLOCATION' THEN quantity WHEN 'RELEASE' THEN -quantity WHEN 'SALE' THEN -abs(quantity) ELSE 0 END),0)::int AS held FROM stock_movement WHERE "orderLineId"=$1`,[lineId]))[0].held);
        const totalAllocated=(rows:Level[])=>rows.reduce((sum,row)=>sum+row.allocated,0);
        const lineMovements=async(lineId:string)=>(await connection.rawConnection.query(`SELECT type,"stockLocationId" AS location,quantity FROM stock_movement WHERE "orderLineId"=$1 ORDER BY id`,[lineId])).map((row:any)=>`${row.type}:${row.location}:${row.quantity}`);

        function checkInvariants(step:string,rows:Level[]){
            for(const row of rows){
                assert.ok(row.onHand>=row.allocated&&row.allocated>=0,`${step}: invariante stockOnHand >= stockAllocated >= 0 roto en la ubicación ${row.location}: ${JSON.stringify(row)}`);
                assert.equal(row.onHand,row.kardexOnHand,`${step}: stockOnHand no cuadra con el kardex en la ubicación ${row.location}: ${JSON.stringify(row)}`);
                assert.equal(row.allocated,row.kardexAllocated,`${step}: stockAllocated no cuadra con el kardex en la ubicación ${row.location}: ${JSON.stringify(row)}`);
            }
        }

        const cancelMutation=`mutation ($input:CancelOrderInput!){cancelOrder(input:$input){__typename ...on Order{state lines{quantity}} ...on ErrorResult{errorCode message}}}`;
        /** Una cancelación por la Admin API. O la rechaza una regla de dominio sin tocar el stock, o libera exactamente lo cancelado. */
        async function cancel(step:string,order:{id:string;lineId:string},quantity:number|null){
            const before=await levels(),heldBefore=await lineHeld(order.lineId);
            const input=quantity===null?{orderId:order.id,reason:`Prueba ECOMM-188: ${step}`}:{orderId:order.id,lines:[{orderLineId:order.lineId,quantity}],reason:`Prueba ECOMM-188: ${step}`};
            const response=await admin(cancelMutation,{input});
            const after=await levels(),heldAfter=await lineHeld(order.lineId);
            const result=response.data?.cancelOrder,blocked=!!response.errors?.length||result?.__typename!=='Order';
            const expected=quantity===null?heldBefore:Math.min(quantity,heldBefore);
            const record={step,orderId:order.id,requested:quantity===null?'pedido completo':quantity,
                outcome:blocked?'BLOQUEADA':'LIBERADA',error:response.errors?.[0]?.message??(result?.__typename!=='Order'?result:null)??null,state:result?.state??null,
                allocatedBefore:totalAllocated(before),allocatedAfter:totalAllocated(after),lineHeldBefore:heldBefore,lineHeldAfter:heldAfter,
                levelsAfter:after,lineMovements:await lineMovements(order.lineId)};
            steps.push(record);
            console.log(`PARTIAL_CANCEL_STEP ${JSON.stringify(record)}`);
            checkInvariants(step,after);
            if(blocked){
                assert.deepEqual(after,before,`${step}: una cancelación rechazada no debe mover stock`);
            }else{
                assert.equal(heldBefore-heldAfter,expected,`${step}: la línea debe liberar exactamente ${expected} pares`);
                assert.equal(totalAllocated(before)-totalAllocated(after),expected,`${step}: stockAllocated debe bajar exactamente ${expected}`);
                assert.equal(after.reduce((sum,row)=>sum+row.onHand,0),before.reduce((sum,row)=>sum+row.onHand,0),`${step}: sin despacho, stockOnHand no cambia`);
            }
            return record;
        }

        checkInvariants('inicio',await levels());
        // A. Pedido del taller reservado y sin pagar (ArrangingPayment).
        const unpaid=await reservedSellerOrder(3,'sin-pago');
        steps.push({step:'reserva sin pago',orderId:unpaid.id,levelsAfter:await levels(),lineMovements:await lineMovements(unpaid.lineId)});
        checkInvariants('reserva sin pago',await levels());
        await cancel('A1: cancelar 1 de 3 pares sin pagar',unpaid,1);
        await cancel('A2: cancelar el resto del pedido sin pagar',unpaid,null);
        assert.equal(await lineHeld(unpaid.lineId),0,'El pedido cancelado no debe retener pares');

        // B. Pedido del taller pagado y aprobado (PaymentSettled), aún sin alistar ni despachar.
        const paid=await reservedSellerOrder(3,'pagado');
        const paidOrder=(await orders.findOne(ctx,paid.id))!;
        const proof=`data:application/pdf;base64,${Buffer.from('%PDF-1.4\nPrueba').toString('base64')}`;
        await connection.withTransaction(sellerCtx,tx=>warehouse.saveProof(tx,{orderId:paid.id,reference:`CXL-${stamp}`,institution:'Banco de prueba',amount:paidOrder.totalWithTax,file:proof}));
        await connection.withTransaction(sellerCtx,tx=>warehouse.reviewPayment(tx,paid.id,true));
        assert.equal((await orders.findOne(ctx,paid.id))!.state,'PaymentSettled');
        steps.push({step:'pago aprobado',orderId:paid.id,levelsAfter:await levels(),lineMovements:await lineMovements(paid.lineId)});
        checkInvariants('pago aprobado',await levels());
        await cancel('B1: cancelar 1 de 3 pares pagados',paid,1);
        await cancel('B2: cancelar el resto del pedido pagado',paid,null);

        const final=await levels();
        checkInvariants('final',final);
        console.log(`PARTIAL_CANCEL_RESULT ${JSON.stringify({database,variantId:String(variant.id),final,steps})}`);
        console.log('PASS Admin API: cancelaciones parciales y completas fuera de Bodega mantienen stockOnHand >= stockAllocated >= 0 y el kardex cuadra en cada percha (ECOMM-188).');
    }catch(error){
        console.log(`PARTIAL_CANCEL_RESULT ${JSON.stringify({failed:true,steps})}`);
        console.error(workerLog.slice(-2000));throw error;
    }finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
