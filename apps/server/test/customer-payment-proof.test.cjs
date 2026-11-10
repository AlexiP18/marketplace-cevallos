const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
require('ts-node').register({project:path.join(__dirname,'../tsconfig.json'),compiler:require.resolve('typescript',{paths:[path.join(__dirname,'..')]}),transpileOnly:true});
const {validatePaymentProof}=require('../src/plugins/warehouse/services/payment-proof');
const {WarehouseService}=require('../src/plugins/warehouse/services/warehouse.service');
const proof={reference:'REF-123',institution:'Banco de prueba',amount:1000,file:'data:application/pdf;base64,'+Buffer.from('%PDF-1.7\nfixture').toString('base64')};
test('proof validation checks amount, signature and size on the server',()=>{
    assert.doesNotThrow(()=>validatePaymentProof(proof,1000));
    for(const input of [{...proof,amount:999},{...proof,reference:' '},{...proof,institution:'x'},{...proof,file:'data:image/png;base64,'+Buffer.from('not a PNG').toString('base64')},{...proof,file:'data:text/html;base64,'+Buffer.from('%PDF-').toString('base64')},{...proof,file:'data:application/pdf;base64,'+Buffer.concat([Buffer.from('%PDF-'),Buffer.alloc(524288)]).toString('base64')}]) assert.throws(()=>validatePaymentProof(input,1000));
});
function fixture({owner=7,state='ArrangingPayment',childState='ArrangingPayment',approved=false,enabled=true,active=true}={}){
    const saved=[],locks=[],tx={channelId:1};
    const parent={id:10,state,totalWithTax:1000,customer:{user:{id:owner}}};
    const child={id:11,state:childState,totalWithTax:1000,payments:[],lines:[{sellerChannelId:2}]};
    const connection={withTransaction:async(_ctx,fn)=>fn(tx),findOneInChannel:async(_tx,_type,id,channel)=>id===10&&channel===1?parent:null,getRepository:(context,type)=>{
        assert.equal(context,tx);
        if(type.name==='Order')return {query:async(sql,args)=>{locks.push([sql,args]);return sql.startsWith('SELECT id FROM "order" WHERE "aggregateOrderId"')?[{id:11}]:[];},find:async()=>[child]};
        if(type.name==='SellerProfile')return {findOne:async()=>({status:active?'ACTIVE':'SUSPENDED',paymentModalities:{transferenciaBancaria:enabled}})};
        if(type.name==='WarehouseOrderOperation')return {findOneBy:async()=>approved?{details:{status:'APPROVED'}}:null,save:async value=>saved.push(value)};
        throw Error(type.name);
    }};
    return {service:new WarehouseService(connection),ctx:{channelId:1,activeUserId:7,session:{activeOrderId:10}},saved,locks};
}
test('only the owner of an active unpaid order can submit a receipt',async()=>{
    const future=new Date(Date.now()+60000);
    for(const options of [{owner:99},{state:'PaymentSettled'},{childState:'Cancelled'},{approved:true},{enabled:false},{active:false}]){
        const f=fixture(options);await assert.rejects(f.service.saveCustomerProof(f.ctx,proof,future));assert.equal(f.saved.length,0);
    }
    const f=fixture();await assert.rejects(f.service.saveCustomerProof({...f.ctx,session:{}},proof,future));
    await assert.rejects(f.service.saveCustomerProof(f.ctx,proof,new Date(0)));assert.equal(f.saved.length,0);
});
test('a valid own receipt stays pending and locks children before writing',async()=>{
    const f=fixture();assert.equal(await f.service.saveCustomerProof(f.ctx,proof,new Date(Date.now()+60000)),true);
    assert.equal(f.saved.length,1);assert.equal(f.saved[0].orderId,11);assert.equal(f.saved[0].channelId,2);
    assert.equal(f.saved[0].details.status,'PENDING');assert.equal(f.saved[0].proof,proof.file);
    assert.ok(f.locks.some(([sql])=>sql.includes('FOR UPDATE')));assert.ok(f.locks.some(([sql])=>sql.includes('pg_advisory_xact_lock')));
});
