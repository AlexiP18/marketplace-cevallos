import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {dragStep, stackOffset, stackPose, stepIndex} from '../../src/components/ui/vertical-image-stack-model.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-215: cada tarjeta toma el lugar más cercano al frente y la pila da la vuelta', () => {
    const offsets = (current, total) => Array.from({length: total}, (_, index) => stackOffset(index, current, total));
    assert.deepEqual(offsets(0, 5), [0, 1, 2, -2, -1]);
    assert.deepEqual(offsets(4, 5), [1, 2, -2, -1, 0]);
    assert.deepEqual(offsets(1, 3), [-1, 0, 1]);
    for (const total of [3, 4, 12]) for (let current = 0; current < total; current++) {
        assert.equal(offsets(current, total).filter(offset => offset === 0).length, 1, 'una sola al frente');
        assert.equal(new Set(offsets(current, total)).size, total, 'dos tarjetas no comparten lugar');
    }
    assert.deepEqual([stepIndex(11, 1, 12), stepIndex(0, -1, 12), stepIndex(3, 1, 12)], [0, 11, 4]);
});

test('ECOMM-215: las vecinas se apagan con un velo, no con transparencia, y solo se ven dos por lado', () => {
    assert.deepEqual([0, 1, 2, 3].map(offset => stackPose(offset).opacity), [1, 1, 1, 0]);
    assert.deepEqual([0, -1, -2].map(offset => stackPose(offset).veil), [0, 0.35, 0.65]);
    assert.ok(stackPose(-1).y < 0 && stackPose(1).y === -stackPose(-1).y);
});

test('ECOMM-215: un arrastre corto vuelve a su lugar; uno largo o rápido cambia de producto', () => {
    assert.deepEqual([dragStep(20, 0), dragStep(-50, 100), dragStep(0, 0)], [0, 0, 0]);
    assert.deepEqual([dragStep(-51, 0), dragStep(51, 0)], [1, -1]);
    assert.deepEqual([dragStep(-10, -900), dragStep(10, 900)], [1, -1]);
    assert.equal(dragStep(-80, 900), 1, 'manda el recorrido, no un rebote al soltar');
});

test('ECOMM-215: la pila no frena el desplazamiento de la página ni se mueve sola', () => {
    const stack = read('components/ui/vertical-image-stack.tsx');
    assert.doesNotMatch(stack, /addEventListener\('wheel'|onWheel|setInterval|Infinity/);
    assert.match(stack, /\? 'x' : 'y'/, 'con el dedo, a los lados');
    assert.match(stack, /calm \? \{duration: 0\}/);
});

test('ECOMM-215: la portada usa la pila con productos del catálogo; los relacionados conservan el carrusel', () => {
    const featured = read('features/products/featured-products.tsx');
    assert.match(featured, /if \(products\.length > 2\) return <ProductStack /);
    assert.match(read('features/products/components/related-products.tsx'), /<ProductCarousel/);
    const stack = read('features/products/components/product-stack.tsx');
    for (const piece of ['<SaveProductButton', '<ProductWhatsappButton', '<ProductCardPrice', 'role="status"']) assert.ok(stack.includes(piece), piece);
    assert.doesNotMatch(stack + read('components/ui/vertical-image-stack.tsx'), /21st\.dev\/assets|unsplash/, 'sin fotos de ejemplo');
});
