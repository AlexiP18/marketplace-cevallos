import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
const code = ts.transpileModule(readFileSync(new URL('../../src/features/catalog/model.ts', import.meta.url), 'utf8'), {compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {readFilters, recommendSize, curveValid, stockState, money, purchaseModeUrl} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('shared catalogue URLs round-trip filters and constrain pagination', () => {
    const params = new URLSearchParams('talla=40&material=Cuero+Graso&suela=TR&color=Café&taller=CEVALLOS-01&modo=b2b&stock=1&page=2.9');
    assert.deepEqual(readFilters(params), {talla:'40',material:'cuero graso',suela:'tr',color:'Café',taller:'CEVALLOS-01',modo:'b2b',stock:true,page:2,q:''});
    for(const value of ['-2','NaN','0']) assert.equal(readFilters(new URLSearchParams({page:value})).page,1);
    assert.equal(readFilters(new URLSearchParams({page:'Infinity'})).page,167);
    assert.equal(readFilters(new URLSearchParams({q:'x'.repeat(1000)})).q.length,100);
    assert.equal(readFilters(new URLSearchParams('modo=unknown')).modo,'b2c');
});
test('size guidance never silently recommends beyond EU 34–44', () => {
    assert.equal(recommendSize(220),35);
    assert.equal(recommendSize(260),41);
    assert.equal(recommendSize(295),null);
    assert.equal(recommendSize(NaN),null);
});
test('size runs require exactly six or twelve integer pairs within known stock', () => {
    assert.ok(curveValid([{quantity:2,stock:3},{quantity:4,stock:4}],6));
    assert.ok(curveValid([{quantity:12,stock:12}],12));
    for(const [lines,target] of [[[{quantity:6,stock:5}],6],[[{quantity:6,stock:null}],6],[[{quantity:2.5,stock:10},{quantity:3.5,stock:10}],6],[[{quantity:-1,stock:2},{quantity:7,stock:8}],6],[[{quantity:5,stock:10}],6],[[{quantity:3,stock:10}],3]]) assert.equal(curveValid(lines,target),false);
});
test('stock status boundaries and prices use server minor units', () => {
    assert.deepEqual([null,0,1,5,6].map(stockState), ['unknown','empty','low','low','available']);
    assert.match(money(6850),/68[,.]50/);
});

test('purchase mode navigation preserves filters, locale path and history destinations', () => {
    const initial = 'talla=40&material=Cuero+Graso&taller=CEVALLOS-01&page=2';
    const wholesale = purchaseModeUrl('/de/storefront/catalogo', initial, 'b2b');
    assert.equal(wholesale, `/de/storefront/catalogo?${initial}&modo=b2b`);
    const retail = purchaseModeUrl('/de/storefront/catalogo', wholesale.split('?')[1], 'b2c');
    assert.equal(retail, `/de/storefront/catalogo?${initial}&modo=b2c`);
    assert.equal(purchaseModeUrl('/', '', 'b2b'), '/?modo=b2b');
});
