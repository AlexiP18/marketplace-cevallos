import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {marketplaceShippingMethod} from './shipping-fixture';
import {bootstrap,runMigrations,ChannelService,CustomerService,OrderService,ProductService,ProductVariantService,RequestContextService,TransactionalConnection,User} from '@vendure/core';
import {GlobalFlag} from '@vendure/common/lib/generated-types';
import {config} from '../src/vendure-config';
import {MarketplacePlugin} from '../src/plugins/marketplace/marketplace.plugin';
import {LabelingPlugin} from '../src/plugins/labeling/labeling.plugin';
import {StatisticsPlugin} from '../src/plugins/statistics/statistics.plugin';
import {WarehouseService} from '../src/plugins/warehouse/services/warehouse.service';
import {ReputationCaseService} from '../src/plugins/reputation/services/reputation-case.service';
import {ReputationService} from '../src/plugins/reputation/services/reputation.service';
import { receiveOnShelf } from './support/receive-on-shelf';

/**
 * ECOMM-170 a 175 de punta a punta: compra en proceso que bloquea el perfil, rechazo con liberación de la reserva,
 * reporte del taller con la evidencia, reclamo del cliente (y el de otro cliente rechazado), decisiones del GAD Cevallos,
 * cuenta suspendida, restitución, pedido principal anulado y la tienda cerrada a los administradores.
 */
async function until(check:()=>Promise<boolean>,message:string) {
    const end=Date.now()+60000;
    while(Date.now()<end){if(await check())return;await new Promise(resolve=>setTimeout(resolve,50));}
    throw new Error(message);
}
async function main(){
    const database=process.env.MARKETPLACE_TEST_DB||'';
    assert.match(database,/^vendure_mq_test_\d+$/);assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database=database;config.apiOptions.port=0;
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-reputation-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),cases=app.get(ReputationCaseService),reputation=app.get(ReputationService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const [seller]=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 1");assert.ok(seller);
        const sellerChannel=(await channels.findOne(ctx,seller.id))!;
        const sellerCtx=ctx.copy();(sellerCtx as any)._channel=sellerChannel;
        await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id]);
        const stamp=Date.now();
        const variantOf=async(name:string,price:number)=>{
            const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name,slug:`reputacion-${name.toLowerCase().replace(/\s+/g,'-')}-${stamp}`,description:''}]});
            const [variant]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name}]}]);
            const shelf=await connection.withTransaction(sellerCtx,tx=>warehouse.createShelf(tx,{code:`REP-${stamp}-${product.id}`}));
            await receiveOnShelf(connection, warehouse, sellerCtx, {variantId:variant.id,shelf,quantity:5,reason:'Fixture de reputación'});
            return {product,variant};
        };
        const shoe=await variantOf('Bota reputacion',3000);
        assert.ok(await marketplaceShippingMethod(connection,ctx));
        const port=(app.getHttpServer().address() as any).port,url=`http://localhost:${port}/shop-api`;
        const client=()=>{
            let token='';
            return async(query:string,allowErrors=false)=>{
                const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({query})});
                token=response.headers.get('vendure-auth-token')||token;
                const body=await response.json();if(!allowErrors)assert.equal(body.errors,undefined,JSON.stringify(body.errors));
                return body;
            };
        };
        const login=(request:ReturnType<typeof client>,email:string)=>request(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename ...on InvalidCredentialsError{authenticationError}}}`);

        // N1: la tienda no abre sesión al superadministrador.
        const admin=client();
        const adminLogin=(await admin(`mutation {login(username:${JSON.stringify(process.env.SUPERADMIN_USERNAME)},password:${JSON.stringify(process.env.SUPERADMIN_PASSWORD)}){__typename}}`)).data.login;
        assert.equal(adminLogin.__typename,'InvalidCredentialsError','un administrador no inicia sesión en la tienda');

        const email=`reputacion-${stamp}@example.invalid`,other=`otro-${stamp}@example.invalid`;
        const customer=await app.get(CustomerService).create(ctx,{firstName:'Ana',lastName:'Reporte',emailAddress:email,phoneNumber:'0962646958'},'Prueba-2026');
        await app.get(CustomerService).create(ctx,{firstName:'Otro',lastName:'Cliente',emailAddress:other,phoneNumber:'0962646957'},'Prueba-2026');
        const buyer=client();
        assert.equal((await login(buyer,email)).data.login.__typename,'CurrentUser');
        await buyer(`mutation {addItemToOrder(productVariantId:"${shoe.variant.id}",quantity:1){__typename}}`);
        await buyer('mutation {setOrderShippingAddress(input:{fullName:"Ana Reporte",streetLine1:"Calle 1",city:"Quito",province:"Pichincha",postalCode:"170150",countryCode:"EC"}){__typename}}');
        const quote=await buyer('{marketplaceShippingOptions{groups{channelId options{carrierId}}}}');
        const choices=quote.data.marketplaceShippingOptions.groups.map((group:any)=>`{channelId:"${group.channelId}",carrierId:"${group.options[0].carrierId}"}`).join(',');
        await buyer(`mutation {setMarketplaceShipping(input:{community:false,choices:[${choices}]}){mode}}`);
        const job=(await buyer('mutation {reserveMarketplaceCheckout{id}}')).data.reserveMarketplaceCheckout;
        await until(async()=>((await buyer(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).data.marketplaceCheckoutJob.state)==='completed','No se preparó el pedido');

        // ECOMM-170: con la compra en proceso no cambia sus datos personales; la consulta da el pedido.
        const inProgress=(await buyer('{activeCustomerPurchaseInProgress}')).data.activeCustomerPurchaseInProgress;
        assert.ok(inProgress,'la compra está en proceso');
        // ECOMM-247: la primera compra es la orden 1, con su taller y sus pares, y espera el pago.
        const orderIndex=async()=>(await buyer('{activeCustomerOrderIndex{number code workshops{orderCode name pairs outcome}}}')).data.activeCustomerOrderIndex;
        const [firstIndex,...rest]=await orderIndex();
        assert.deepEqual([rest.length,firstIndex.number,firstIndex.code,firstIndex.workshops.map((item:any)=>[item.pairs,item.outcome])],[0,1,inProgress,[[1,'PENDING']]]);
        const locked=await buyer('mutation {updateCustomer(input:{firstName:"Ana María"}){id}}',true);
        assert.match(locked.errors?.[0]?.message??'',/compra en proceso/);

        const amount=(await buyer('{activeOrderPaymentInstructions{amount}}')).data.activeOrderPaymentInstructions[0].amount;
        const proof=`data:application/pdf;base64,${Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2000,32)]).toString('base64')}`;
        await buyer(`mutation {submitActiveOrderPaymentProof(channelCode:${JSON.stringify(sellerChannel.code)},reference:"REP-${stamp}",institution:"Banco de prueba",amount:${amount},file:${JSON.stringify(proof)})}`);
        const [sellerOrder]=await connection.rawConnection.query(`SELECT o.id, o.code FROM "order" o JOIN "order" p ON p.id=o."aggregateOrderId" WHERE p.code=$1`,[inProgress]);
        assert.ok(sellerOrder,'el pedido del taller existe');

        // ECOMM-175 (B2): reporta el administrador del taller; el superadministrador no.
        const [owner]=await connection.rawConnection.query('SELECT a."userId" FROM seller_profile sp JOIN administrator a ON a.id=sp."administratorId" WHERE sp."channelId"=$1',[seller.id]);
        const ownerUser=await connection.rawConnection.getRepository(User).findOneOrFail({where:{id:owner.userId},relations:['roles.channels']});
        const ownerCtx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:sellerChannel,user:ownerUser});
        // Sin rechazar el comprobante no se reporta.
        await assert.rejects(connection.withTransaction(ownerCtx,tx=>cases.reportCustomer(tx,{orderCode:sellerOrder.code,category:'COMPROBANTE_FALSO',reason:'El comprobante no corresponde.'})),/después de rechazar su comprobante/);
        // El taller rechaza y libera la reserva, y reporta al cliente.
        await connection.withTransaction(sellerCtx,tx=>warehouse.reviewPayment(tx,sellerOrder.id,false,'La referencia no existe en el banco',false));
        await assert.rejects(connection.withTransaction(sellerCtx,tx=>cases.reportCustomer(tx,{orderCode:sellerOrder.code,category:'COMPROBANTE_FALSO',reason:'Comprobante rechazado: la referencia no existe en el banco.'})),/Solo el administrador del taller/);
        const report=await connection.withTransaction(ownerCtx,tx=>cases.reportCustomer(tx,{orderCode:sellerOrder.code,category:'COMPROBANTE_FALSO',reason:'Comprobante rechazado: la referencia no existe en el banco.'}));
        assert.deepEqual([report.kind,report.status,report.customerActiveStrikes,report.hasProof],['REPORT','OPEN',1,true]);
        assert.equal((report.evidence as any).reference,`REP-${stamp}`,'la evidencia guarda la referencia');
        assert.equal((report.evidence as any).orderTotal,amount,'y el total del pedido');
        assert.match(await cases.caseProof(ctx,report.id),/^data:application\/pdf;base64,/,'el GAD ve el comprobante');
        // ECOMM-246: el pedido ya está cancelado (cantidad 0), pero el caso muestra lo que se compró.
        const reported=await cases.caseOrder(ctx,report.id);
        assert.deepEqual(reported.lines.map(line=>[line.quantity,line.product?.productName]),[[1,'Bota reputacion']]);
        assert.equal(reported.total,amount);assert.equal(reported.subtotal+reported.shipping-reported.discount,amount,'los importes cuadran');
        assert.ok(reported.cancelledAt);assert.equal(reported.cancelReason,'La referencia no existe en el banco');
        assert.deepEqual([reported.hasProof,reported.evidence.reference,reported.related],[true,`REP-${stamp}`,null]);
        await assert.rejects(cases.caseOrder(ownerCtx,report.id),'el taller no lee el pedido de un caso');
        await assert.rejects(warehouse.proofForCase(ownerCtx,sellerOrder.id,seller.id),'ni el comprobante por esta vía');
        // Un strike vigente por reporte entre el taller y el cliente.
        await assert.rejects(connection.withTransaction(ownerCtx,tx=>cases.reportCustomer(tx,{orderCode:sellerOrder.code,category:'COMPROBANTE_FALSO',reason:'Otra vez el mismo cliente.'})),/ya tiene un strike vigente con este cliente/);

        // ECOMM-172: sin talleres vigentes, el principal se anula; y el perfil se libera.
        await until(async()=>(await buyer(`{activeCustomer{orders(options:{filter:{code:{eq:"${inProgress}"}}}){items{state marketplaceState{state}}}}}`)).data.activeCustomer.orders.items[0]?.state==='Cancelled','El pedido principal no se anuló');
        assert.equal((await buyer('{activeCustomerPurchaseInProgress}')).data.activeCustomerPurchaseInProgress,null,'sin compra en proceso');
        assert.equal((await buyer('mutation {updateCustomer(input:{firstName:"Ana María"}){firstName}}')).data.updateCustomer.firstName,'Ana María');
        // ECOMM-247: el taller rechazó el comprobante; el número y los pares no cambian al cancelarse.
        assert.deepEqual((await orderIndex()).map((item:any)=>[item.number,item.workshops.map((part:any)=>[part.orderCode,part.pairs,part.outcome])]),[[1,[[sellerOrder.code,1,'WORKSHOP']]]]);
        // Otro taller de la misma compra: ya cobró y no bloquea el perfil; si todavía espera el pago, sí.
        const [sibling]=await connection.rawConnection.query(`INSERT INTO "order" SELECT (jsonb_populate_record(NULL::"order",to_jsonb(o)||jsonb_build_object('id',nextval('order_id_seq'),'code',$2::text,'state','PaymentSettled'))).* FROM "order" o WHERE o.id=$1 RETURNING id`,[sellerOrder.id,`OTRO${stamp}`]);
        assert.equal((await buyer('{activeCustomerPurchaseInProgress}')).data.activeCustomerPurchaseInProgress,null,'un taller pagado y otro cancelado');
        assert.equal((await buyer('mutation {updateCustomer(input:{firstName:"Ana Lucía"}){firstName}}')).data.updateCustomer.firstName,'Ana Lucía');
        await connection.rawConnection.query(`UPDATE "order" SET state='ArrangingPayment' WHERE id=$1`,[sibling.id]);
        assert.equal((await buyer('{activeCustomerPurchaseInProgress}')).data.activeCustomerPurchaseInProgress,inProgress,'un taller que todavía espera el pago');
        await connection.rawConnection.query('DELETE FROM "order" WHERE id=$1',[sibling.id]);

        // ECOMM-173: el cliente reclama; otro cliente no puede reclamar ese pedido.
        const intruder=client();
        assert.equal((await login(intruder,other)).data.login.__typename,'CurrentUser');
        const stolen=await intruder(`mutation {submitReputationClaim(input:{orderCode:"${sellerOrder.code}",category:"PAGO_RECHAZADO",description:"Quiero reclamar un pedido ajeno."}){id}}`,true);
        assert.match(stolen.errors?.[0]?.message??'',/No encontramos el pedido/,'sin acceso a pedidos ajenos');
        const claim=(await buyer(`mutation {submitReputationClaim(input:{orderCode:"${sellerOrder.code}",category:"PAGO_RECHAZADO",description:"Pagué por transferencia, adjunto el número del banco.",requestStrike:true}){id status}}`)).data.submitReputationClaim;
        assert.equal(claim.status,'OPEN');
        assert.match((await buyer(`mutation {submitReputationClaim(input:{orderCode:"${sellerOrder.code}",category:"OTRO",description:"Un segundo reclamo igual."}){id}}`,true)).errors?.[0]?.message??'',/Ya tienes un reclamo abierto/);

        // ECOMM-246: el reclamo muestra el comprobante del pedido y el reporte del taller.
        const [openClaim]=(await cases.cases(ctx,'OPEN')).filter(item=>item.kind==='CLAIM'&&item.orderCode===sellerOrder.code);
        const claimed=await cases.caseOrder(ctx,openClaim.id);
        assert.deepEqual([claimed.hasProof,claimed.evidence.reference,claimed.evidence.rejectionReason,claimed.total,claimed.related?.kind],[true,`REP-${stamp}`,'La referencia no existe en el banco',amount,'REPORT']);
        assert.match(await cases.caseProof(ctx,openClaim.id),/^data:application\/pdf;base64,/);

        // El GAD suspende la cuenta: no entra aunque tenga un solo strike.
        // Solo el GAD decide: el resolver exige SuperAdmin (lo comprueba ecomm170-174.test.cjs); aquí el contexto ya es el suyo.
        await connection.withTransaction(ctx,tx=>cases.decide(tx,report.id,'SUSPEND_ACCOUNT','El banco confirmó que la transferencia no existe.'));
        const suspended=client();
        assert.equal((await login(suspended,email)).data.login.authenticationError,'CUSTOMER_SUSPENDED');
        // El GAD da la razón al reclamo: strike al taller y anula el del cliente; luego restituye la cuenta.
        const [claimRow]=(await cases.cases(ctx,'OPEN')).filter(item=>item.kind==='CLAIM');
        const decided=await connection.withTransaction(ctx,tx=>cases.decide(tx,claimRow.id,'SELLER_STRIKE','El banco confirmó luego el pago: el rechazo fue un error.',true));
        assert.equal(decided.decision,'SELLER_STRIKE');
        assert.equal(decided.strikeStatus,'ANNULLED','el strike del cliente queda anulado');
        assert.equal(decided.workshopActiveStrikes,1,'el taller recibe un strike');
        // ECOMM-247: el taller se entera en su dashboard, una vez.
        const notice=await reputation.workshopStrikeNotices(ownerCtx,null);
        assert.deepEqual([notice.active,notice.max,notice.strikes.map(item=>item.orderCode)],[1,3,[sellerOrder.code]]);
        assert.deepEqual((await reputation.workshopStrikeNotices(ownerCtx,notice.latestId)).strikes,[]);
        await assert.rejects(reputation.workshopStrikeNotices(ctx,null),'el GAD Cevallos tiene su propio aviso');
        await assert.rejects(connection.withTransaction(ctx,tx=>cases.decide(tx,claimRow.id,'DISMISS','Otra decisión sobre lo mismo.')),/ya tiene una decisión/);
        await connection.withTransaction(ctx,tx=>reputation.restoreCustomer(tx,customer.id,'Se revisó el caso con el banco y el cliente.'));
        const restored=client();
        assert.equal((await login(restored,email)).data.login.__typename,'CurrentUser','vuelve a entrar');
        const claims=(await restored('{myReputationClaims{status decision} myReputation{active suspended blocked}}')).data;
        assert.deepEqual(claims.myReputationClaims,[{status:'DECIDED',decision:'SELLER_STRIKE'}]);
        assert.deepEqual(claims.myReputation,{active:0,suspended:false,blocked:false});
        console.log('PASS Reputación: perfil bloqueado en compra, reporte solo del administrador del taller y uno vigente por cliente, reporte con evidencia, principal anulado, reclamos (sin acceso ajeno), suspensión, strike al taller, restitución y tienda cerrada a administradores.');
    }catch(error){console.error(workerLog.slice(-2000));throw error;}
    finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
