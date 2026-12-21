import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-165: una foto que no carga muestra un icono en lugar de una imagen rota', () => {
    const image = read('components/product-image.tsx');
    assert.match(image, /onError=\{event => \{ setFailedSrc\(src\); onError\?\.\(event\); \}\}/);
    // ECOMM-245: con nombre, el icono lo conserva; una foto decorativa (`alt=""`) deja un icono también decorativo.
    assert.match(image, /const label = alt \? \{role: 'img', 'aria-label': alt\} : \{'aria-hidden': true\};/, 'el icono conserva el nombre del producto');
    assert.match(image, /<span \{\.\.\.label\} data-image-fallback/);
    assert.match(read('features/shopping/widgets.tsx'), /onError=\{\(\) => setFailed\(src\)\}/, 'miniaturas del carrito');
    for (const file of ['features/checkout/routes/order-summary.tsx', 'features/account/routes/orders/[code]/order-detail.tsx', 'features/cart/routes/cart-items.tsx', 'features/orders/routes/order-confirmation.tsx',
        'features/products/components/product-card.tsx', 'features/products/components/product-image-carousel.tsx']) {
        const source = read(file);
        assert.match(source, /<ProductImage\b/, file);
        assert.doesNotMatch(source, /<Image\b/, `${file} ya no usa next\/image directamente`);
    }
});
