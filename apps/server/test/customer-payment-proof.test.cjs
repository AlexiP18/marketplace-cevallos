const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
require('ts-node').register({project:path.join(__dirname,'../tsconfig.json'),compiler:require.resolve('typescript',{paths:[path.join(__dirname,'..')]}),transpileOnly:true});
const {validatePaymentProof}=require('../src/plugins/warehouse/services/payment-proof');
const {WarehouseService}=require('../src/plugins/warehouse/services/warehouse.service');
const proof={reference:'REF-123',institution:'Banco de prueba',amount:1000,file:'data:application/pdf;base64,'+Buffer.from('%PDF-1.7\nfixture').toString('base64')};
test('proof validation checks amount, signature and size on the server',()=>{
    assert.doesNotThrow(()=>validatePaymentProof(proof,1000));
    for(const input of [{...proof,amount:999},{...proof,reference:' '},{...proof,institution:'x'},{...proof,file:'data:image/png;base64,'+Buffer.from('not a PNG').toString('base64')},{...proof,file:'data:text/html;base64,'+Buffer.from('%PDF-').toString('base64')},{...proof,file:'data:application/pdf;base64,'+Buffer.concat([Buffer.from('%PDF-'),Buffer.alloc(524288)]).toString('base64')}]) assert.throws(()=>validatePaymentProof(input,1000));
});
function fixture({owner=7,state='ArrangingPayment',childState='ArrangingPayment',approved=false,enabled=true,active=true,wallets=[]}={}){
    const saved=[],locks=[],tx={channelId:1};
    const parent={id:10,state,totalWithTax:1500,customer:{user:{id:owner}}};
    // Dos talleres: el taller-dos cobra 1000 y el taller-tres 500.
    const children=[
        {id:11,state:childState,totalWithTax:1000,currencyCode:'USD',payments:[],lines:[{sellerChannelId:2}]},
        {id:12,state:'ArrangingPayment',totalWithTax:500,payments:[],lines:[{sellerChannelId:3}]},
    ];
    const sellers={2:{status:active?'ACTIVE':'SUSPENDED',channel:{id:2,code:'taller-dos'},paymentModalities:{transferenciaBancaria:enabled},digitalWallets:wallets},3:{status:'ACTIVE',channel:{id:3,code:'taller-tres'},paymentModalities:{transferenciaBancaria:true},digitalWallets:[]}};
    const connection={withTransaction:async(_ctx,fn)=>fn(tx),findOneInChannel:async(_tx,_type,id,channel)=>id===10&&channel===1?parent:null,getRepository:(context,type)=>{
        assert.equal(context,tx);
        if(type.name==='Order')return {query:async(sql,args)=>{locks.push([sql,args]);return sql.startsWith('SELECT id FROM "order" WHERE "aggregateOrderId"')?[{id:11},{id:12}]:[];},find:async()=>children};
        if(type.name==='SellerProfile')return {findOne:async({where})=>sellers[where.channel.id]};
        if(type.name==='WarehouseOrderOperation')return {findOneBy:async()=>approved?{details:{status:'APPROVED'}}:null,save:async value=>saved.push(value)};
        throw Error(type.name);
    }};
    const events=[];
    return {service:new WarehouseService(connection,{},{},{},{},{},{},{},{},{publish:async event=>{events.push(event);}}),ctx:{channelId:1,activeUserId:7,session:{activeOrderId:10}},saved,locks,events};
}
const own={...proof,channelCode:'taller-dos'};
test('only the owner of an active unpaid order can submit a receipt',async()=>{
    const future=new Date(Date.now()+60000);
    for(const options of [{owner:99},{state:'PaymentSettled'},{childState:'Cancelled'},{approved:true},{enabled:false},{active:false}]){
        const f=fixture(options);await assert.rejects(f.service.saveCustomerProof(f.ctx,own,future));assert.equal(f.saved.length,0);assert.equal(f.events.length,0);
    }
    const f=fixture();await assert.rejects(f.service.saveCustomerProof({...f.ctx,session:{}},own,future));
    await assert.rejects(f.service.saveCustomerProof(f.ctx,own,new Date(0)));assert.equal(f.saved.length,0);
});
test('a valid own receipt stays pending only in its workshop order and locks children before writing',async()=>{
    const f=fixture();assert.equal(await f.service.saveCustomerProof(f.ctx,own,new Date(Date.now()+60000)),true);
    assert.equal(f.saved.length,1);assert.equal(f.saved[0].orderId,11);assert.equal(f.saved[0].channelId,2);
    assert.equal(f.saved[0].details.status,'PENDING');assert.equal(f.saved[0].details.amount,1000);assert.equal(f.saved[0].proof,proof.file);
    assert.ok(f.locks.some(([sql])=>sql.includes('FOR UPDATE')));assert.ok(f.locks.some(([sql])=>sql.includes('pg_advisory_xact_lock')));
    // ECOMM-87: el taller recibe el aviso por correo con el importe de su parte y el vencimiento de la reserva.
    assert.equal(f.events.length,1);assert.equal(f.events[0].constructor.name,'PaymentProofSubmittedEvent');
    const {ctx:eventCtx,proof:published}=f.events[0];assert.equal(eventCtx.channelId,1,'se publica con el contexto de la transacción');
    assert.deepEqual({...published,expiresAt:undefined},{orderId:11,channelId:2,amount:1000,currencyCode:'USD',reference:'REF-123',institution:'Banco de prueba',expiresAt:undefined});
});
test('each workshop receipt must carry that workshop amount, not the cart total',async()=>{
    const future=new Date(Date.now()+60000);
    let f=fixture();await assert.rejects(f.service.saveCustomerProof(f.ctx,{...own,amount:1500},future),/importe/i);assert.equal(f.saved.length,0);
    f=fixture();assert.equal(await f.service.saveCustomerProof(f.ctx,{...proof,channelCode:'taller-tres',amount:500},future),true);
    assert.equal(f.saved[0].orderId,12);assert.equal(f.saved[0].details.amount,500);
    f=fixture();await assert.rejects(f.service.saveCustomerProof(f.ctx,{...own,channelCode:'otro-taller'},future),/no forma parte/);assert.equal(f.saved.length,0);
});
test('a workshop that only accepts digital wallets can receive a receipt',async()=>{
    const f=fixture({enabled:false,wallets:[{wallet:'DEUNA',qrAssetId:'5'}]});
    assert.equal(await f.service.saveCustomerProof(f.ctx,own,new Date(Date.now()+60000)),true);
    assert.equal(f.saved.length,1);
});
