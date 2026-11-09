import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parsePreferences, toggleSaved} from '../../src/features/shopping/preferences-model.mjs';

const shoe = {id: '1', name: 'Samba', slug: 'samba-1'};
test('audio requiere una elección explícita y los datos dañados no rompen la tienda', () => {
    for (const raw of [null, '{bad', 'null', '[]', '42']) assert.equal(parsePreferences(raw).sound, false);
    assert.equal(parsePreferences('{"sound":"true"}').sound, false);
    assert.equal(parsePreferences('{"sound":true}').sound, true);
});
test('solo conserva referencias válidas, sin precios y sin enlaces externos', () => {
    const result = parsePreferences(JSON.stringify({saved: [shoe, {...shoe}, {...shoe, id:'2', slug:'https://evil.test'}, {...shoe,id:'3',slug:'../checkout'}, {id:'4'}, {...shoe,id:'5', price:1, stock:999}]}));
    assert.deepEqual(result.saved, [shoe, {...shoe,id:'5'}]);
});
test('guardar y retirar no duplica productos y limita el almacenamiento', () => {
    assert.deepEqual(toggleSaved([], shoe), [shoe]);
    assert.deepEqual(toggleSaved([shoe], shoe), []);
    const saved = Array.from({length: 35}, (_, n) => ({id:String(n),name:'Par',slug:`par-${n}`}));
    assert.equal(parsePreferences(JSON.stringify({saved})).saved.length, 30);
    assert.equal(toggleSaved(saved.slice(0,30), {...shoe,id:'new'}).length, 30);
});
