import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cartLineAttributes} from '../../src/features/catalog/cart-line-model.mjs';

test('el carrito muestra color, talla, capellada y suela del par en ese orden (ECOMM-140)', () => {
    const options = [
        {name: 'Suela TR', group: {code: 'calzado-suela-12'}},
        {name: ' 38 ', group: {code: 'calzado-talla-5'}},
        {name: 'Cuero graso', group: {code: 'calzado-capellada'}},
        {name: 'Negro', group: {code: 'calzado-color-3'}},
    ];
    assert.deepEqual(cartLineAttributes(options), [
        {key: 'color', value: 'Negro'}, {key: 'talla', value: '38'}, {key: 'capellada', value: 'Cuero graso'}, {key: 'suela', value: 'Suela TR'},
    ]);
});
test('solo muestra los atributos que la variante tiene', () => {
    assert.deepEqual(cartLineAttributes([{name: '40', group: {code: 'SIZE'}}, {name: 'x', group: null}, {name: '', group: {code: 'calzado-color'}}]), [{key: 'talla', value: '40'}]);
    for (const value of [null, undefined, [], 'x']) assert.deepEqual(cartLineAttributes(value), []);
});
