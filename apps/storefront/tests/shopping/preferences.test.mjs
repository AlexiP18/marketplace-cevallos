import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parsePreferences, toggleSaved} from '../../src/features/shopping/preferences-model.mjs';

const shoe = {id: '1', name: 'Samba', slug: 'samba-1'};
test('los sonidos vienen activados y solo se apagan si el comprador lo eligió (ECOMM-115)', () => {
    for (const raw of [null, '{bad', 'null', '[]', '42']) assert.equal(parsePreferences(raw).sound, true);
    // Antes se guardaba `sound: false` por defecto al marcar un favorito: sin `soundChosen` no es una decisión.
    assert.equal(parsePreferences('{"sound":false,"saved":[]}').sound, true);
    assert.equal(parsePreferences('{"sound":false,"soundChosen":true}').sound, false);
    assert.equal(parsePreferences('{"sound":"true","soundChosen":true}').sound, false);
    assert.equal(parsePreferences('{"sound":true,"soundChosen":true}').sound, true);
});
test('los favoritos guardan la foto del modelo solo si es una URL segura (ECOMM-115)', () => {
    const photo = 'https://res.cloudinary.com/demo/image/upload/samba.jpg';
    assert.deepEqual(toggleSaved([], {...shoe, image: photo}), [{...shoe, image: photo}]);
    assert.deepEqual(toggleSaved([], {...shoe, image: '/assets/preview/samba.jpg'}), [{...shoe, image: '/assets/preview/samba.jpg'}]);
    for (const image of ['javascript:alert(1)', '//evil.test/a.jpg', 'http://evil.test/a.jpg', 42]) {
        assert.deepEqual(toggleSaved([], {...shoe, image}), [shoe]);
        assert.deepEqual(parsePreferences(JSON.stringify({saved: [{...shoe, image}]})).saved, [shoe]);
    }
    assert.deepEqual(parsePreferences(JSON.stringify({saved: [{...shoe, image: photo}]})).saved, [{...shoe, image: photo}]);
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
