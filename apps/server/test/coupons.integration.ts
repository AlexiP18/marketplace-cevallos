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
import {CouponService} from '../src/plugins/coupons/services/coupon.service';
import { receiveOnShelf } from './support/receive-on-shelf';

/** ECOMM-157: un cupón del taller aplicado en el paso «Pago» baja el importe de su parte, y se puede quitar. */
async function until(check:()=>Promise<boolean>,message:string) {
    const end=Date.now()+60000;
    while(Date.now()<end){if(await check())return;await new Promise(resolve=>setTimeout(resolve,50));}
    throw new Error(message);
}
async function main(){
    const database=process.env.MARKETPLACE_TEST_DB||'';
    assert.match(database,/^vendure_mq_test_\d+$/);assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database=database;config.apiOptions.port=0;
    const files=await mkdtemp(path.join(os.tmpdir(),'vendure-coupons-'));
    for(const plugin of [MarketplacePlugin,LabelingPlugin,StatisticsPlugin])plugin.options.privateFiles=files;
    await runMigrations(config);
    const app=await bootstrap(config);
    const child=spawn(process.execPath,[path.resolve(__dirname,'../dist/index-worker.js')],{cwd:path.resolve(__dirname,'..'),env:{...process.env,DB_NAME:database,MARKETPLACE_WORKER_ROLE:'all',PRIVATE_JOB_FILES_PATH:files},stdio:['ignore','pipe','pipe']});
    const closed=once(child,'exit');let workerLog='';
    child.stdout!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});child.stderr!.on('data',data=>{workerLog=(workerLog+data).slice(-12000);});
    try{
        await until(async()=>workerLog.includes('Vendure Worker is ready'),'No inició el Worker de prueba');
        const connection=app.get(TransactionalConnection),channels=app.get(ChannelService),warehouse=app.get(WarehouseService),coupons=app.get(CouponService);
        const user=await connection.rawConnection.getRepository(User).findOneOrFail({where:{identifier:process.env.SUPERADMIN_USERNAME},relations:['roles.channels']});
        const ctx=await app.get(RequestContextService).create({apiType:'admin',channelOrToken:await channels.getDefaultChannel(),user});
        const [seller]=await connection.rawConnection.query("SELECT \"channelId\" id FROM seller_profile WHERE status='ACTIVE' ORDER BY id LIMIT 1");assert.ok(seller);
        const sellerChannel=(await channels.findOne(ctx,seller.id))!;
        const sellerCtx=ctx.copy();(sellerCtx as any)._channel=sellerChannel;
        await connection.rawConnection.query('UPDATE seller_profile SET "paymentModalities"=$1 WHERE "channelId"=$2',[JSON.stringify({transferenciaBancaria:true}),seller.id]);
        const stamp=Date.now();
        const variantOf=async(name:string,price:number)=>{
            const product=await app.get(ProductService).create(sellerCtx,{translations:[{languageCode:ctx.languageCode,name,slug:`cupon-${name.toLowerCase().replace(/\s+/g,'-')}-${stamp}`,description:''}]});
            const [variant]=await app.get(ProductVariantService).create(sellerCtx,[{productId:product.id,sku:'',price,trackInventory:GlobalFlag.TRUE,useGlobalOutOfStockThreshold:false,outOfStockThreshold:0,translations:[{languageCode:ctx.languageCode,name}]}]);
            const shelf=await connection.withTransaction(sellerCtx,tx=>warehouse.createShelf(tx,{code:`CUP-${stamp}-${product.id}`}));
            await receiveOnShelf(connection, warehouse, sellerCtx, {variantId:variant.id,shelf,quantity:5,reason:'Fixture de cupones'});
            return {product,variant};
        };
        const discounted=await variantOf('Bota cupon',4000),full=await variantOf('Sandalia sin cupon',2000);
        assert.ok(await marketplaceShippingMethod(connection,ctx));
        // El taller crea un cupón del 25 % solo para la bota.
        const code=`PRUEBA-${String(stamp).slice(-6)}`;
        const created=await connection.withTransaction(sellerCtx,tx=>coupons.create(tx,{code,percent:25,productIds:[String(discounted.product.id)],perCustomerUsageLimit:1}));
        assert.deepEqual([created.code,created.percent,created.products.map(item=>item.id)],[code,25,[String(discounted.product.id)]]);
        await assert.rejects(connection.withTransaction(sellerCtx,tx=>coupons.create(tx,{code,percent:10,productIds:[String(discounted.product.id)]})),/ya existe/);

        const port=(app.getHttpServer().address() as any).port,url=`http://localhost:${port}/shop-api`;
        let token='';
        const request=async(query:string,allowErrors=false)=>{
            const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Apollo-Require-Preflight':'true',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({query})});
            token=response.headers.get('vendure-auth-token')||token;
            const body=await response.json();if(!allowErrors)assert.equal(body.errors,undefined,JSON.stringify(body.errors));
            return body;
        };
        const email=`cupon-${stamp}@example.invalid`;
        await app.get(CustomerService).create(ctx,{firstName:'Cupón',lastName:'Prueba',emailAddress:email},'Prueba-2026');
        assert.equal((await request(`mutation {login(username:"${email}",password:"Prueba-2026"){__typename}}`)).data.login.__typename,'CurrentUser');
        await request(`mutation {addItemToOrder(productVariantId:"${discounted.variant.id}",quantity:2){__typename}}`);
        const added=await request(`mutation {addItemToOrder(productVariantId:"${full.variant.id}",quantity:1){__typename ...on Order{id code}}}`);
        const aggregateId=added.data.addItemToOrder.id;
        await request('mutation {setOrderShippingAddress(input:{fullName:"Cupón prueba",streetLine1:"Calle 1",city:"Quito",province:"Pichincha",postalCode:"170150",countryCode:"EC"}){__typename}}');
        const quote=await request('{marketplaceShippingOptions{groups{channelId options{carrierId}}}}');
        const choices=quote.data.marketplaceShippingOptions.groups.map((group:any)=>`{channelId:"${group.channelId}",carrierId:"${group.options[0].carrierId}"}`).join(',');
        await request(`mutation {setMarketplaceShipping(input:{community:false,choices:[${choices}]}){mode}}`);
        const job=(await request('mutation {reserveMarketplaceCheckout{id}}')).data.reserveMarketplaceCheckout;
        await until(async()=>((await request(`{marketplaceCheckoutJob(id:"${job.id}",wait:true){state}}`)).data.marketplaceCheckoutJob.state)==='completed','No se preparó el pedido');

        const instructionsQuery='{activeOrderPaymentInstructions{channelCode amount couponCodes discount proofStatus}}';
        const before=(await request(instructionsQuery)).data.activeOrderPaymentInstructions[0];
        assert.deepEqual([before.couponCodes,before.discount],[[],0]);
        const apply=(value:string,remove=false)=>request(`mutation {${remove?'removeWorkshopCoupon':'applyWorkshopCoupon'}(channelCode:${JSON.stringify(sellerChannel.code)},couponCode:${JSON.stringify(value)}){applied code}}`,true);
        assert.match((await apply('NO-EXISTE')).errors?.[0]?.message??'',/no es válido para tu pedido con/);
        assert.equal((await apply(code.toLowerCase())).data.applyWorkshopCoupon.applied,true,'el código no distingue mayúsculas');
        const after=(await request(instructionsQuery)).data.activeOrderPaymentInstructions[0];
        assert.deepEqual(after.couponCodes,[code]);
        // 25 % de 2 botas: el descuento va por producto, la sandalia no cambia y el envío tampoco.
        assert.equal(before.amount-after.amount,-after.discount,'el importe baja lo mismo que el descuento');
        assert.ok(after.discount<0&&Math.abs(Math.abs(after.discount)-2000)<=2,`descuento de unos 20,00 (${after.discount})`);
        const sellerOrder=(await app.get(OrderService).getSellerOrders(ctx,(await app.get(OrderService).findOne(ctx,aggregateId))!))[0];
        assert.equal(sellerOrder.totalWithTax,after.amount,'el pedido del taller paga el importe con descuento');
        const aggregate=(await app.get(OrderService).findOne(ctx,aggregateId))!;
        assert.ok(aggregate.couponCodes.includes(code),'el pedido principal también lleva el cupón');
        assert.equal(aggregate.shippingWithTax,sellerOrder.shippingWithTax,'el envío no se recalcula');
        assert.equal((await apply(code,true)).data.removeWorkshopCoupon.applied,false);
        assert.equal((await request(instructionsQuery)).data.activeOrderPaymentInstructions[0].amount,before.amount,'al quitarlo vuelve el importe');
        await apply(code);
        const proof=`data:application/pdf;base64,${Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2000,32)]).toString('base64')}`;
        const sent=await request(`mutation {submitActiveOrderPaymentProof(channelCode:${JSON.stringify(sellerChannel.code)},reference:"CUP-${stamp}",institution:"Banco de prueba",amount:${after.amount},file:${JSON.stringify(proof)})}`);
        assert.equal(sent.data.submitActiveOrderPaymentProof,true,'el comprobante se acepta por el importe con descuento');
        const orderCode=added.data.addItemToOrder.code;
        assert.match((await request(`mutation {removeWorkshopCoupon(channelCode:${JSON.stringify(sellerChannel.code)},couponCode:${JSON.stringify(code)},orderCode:${JSON.stringify(orderCode)}){applied}}`,true)).errors?.[0]?.message??'',/ya no se puede cambiar/);
        const listed=(await coupons.list(sellerCtx)).find(item=>item.code===code)!;
        assert.equal(listed.uses,1,'el uso se cuenta en el pedido del taller');
        console.log('PASS Cupones: crear, código repetido, aplicar en el paso Pago, descuento por producto sin tocar el envío, quitar, comprobante con el importe nuevo y bloqueo después del comprobante.');
    }catch(error){console.error(workerLog.slice(-2000));throw error;}
    finally{
        if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,10000))]);if(child.exitCode===null){child.kill('SIGKILL');await closed;}}
        await app.close();await rm(files,{recursive:true,force:true});
    }
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error.stack);process.exit(1);});
