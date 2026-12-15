import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);

test('ECOMM-225: el contador no pasa de los pares que quedan, descontando el carrito', async () => {
    const {orderLimit, clampQuantity, quantityInCart} = await load('features/products/order-quantity.ts');
    // El caso reportado: un solo par del número 32.
    assert.deepEqual(orderLimit(1, 0), {remaining: 1, cartHasAll: false, few: true});
    assert.equal(clampQuantity(2, 1), 1);
    assert.deepEqual(orderLimit(1, 1), {remaining: 0, cartHasAll: true, few: false}, 'con el par en el carrito, no se puede sumar otro');
    assert.deepEqual(orderLimit(8, 2), {remaining: 6, cartHasAll: false, few: false});
    assert.deepEqual(orderLimit(0, 0), {remaining: 0, cartHasAll: false, few: false}, 'agotado no es «ya está en tu carrito»');
    assert.deepEqual(orderLimit(null, 3), {remaining: 96, cartHasAll: false, few: false}, 'sin dato, el tope de siempre');
    assert.equal(clampQuantity(5, 0), 1, 'nunca 0');
    const lines = [{quantity: 1, productVariant: {id: '7'}}, {quantity: 2, productVariant: {id: '8'}}, {quantity: 1, productVariant: {id: '7'}}];
    assert.equal(quantityInCart(lines, '7'), 2);
    assert.equal(quantityInCart(null, '7'), 0);
    assert.equal(quantityInCart(lines, undefined), 0);
});

test('ECOMM-225: la ficha consulta los pares vendibles al momento y los mezcla con la caché', async () => {
    assert.match(read('features/products/graphql.ts'), /variants \{\s+id\s+stockLevel\s+saleableQuantity\s+\}/);
    const {withLiveStock} = await load('features/products/product-options.ts');
    const cached = [{id: '1', stockLevel: 'IN_STOCK'}, {id: '2', stockLevel: 'IN_STOCK'}];
    assert.deepEqual(withLiveStock(cached, [{id: '1', stockLevel: 'LOW_STOCK', saleableQuantity: 1}]).map(v => [v.stockLevel, v.saleableQuantity]), [['LOW_STOCK', 1], ['OUT_OF_STOCK', 0]]);
    const info = read('features/products/components/product-info.tsx');
    assert.match(info, /const limit = orderLimit\(selectedVariant\?\.saleableQuantity, inCart\);/);
    assert.match(info, /quantity >= Math\.min\(MAX_ORDER_QUANTITY, limit\.remaining\)/);
    assert.match(info, /const canAddToCart = selectedVariant && isInStock && limit\.remaining > 0;/);
    assert.match(info, /<ProductDescription html=\{product\.description\}\/>/);
});

test('ECOMM-225: si quedaban menos pares, el aviso dice cuántos se agregaron', () => {
    const action = read('features/products/add-to-cart.ts');
    assert.match(action, /error\.quantityAvailable > 0\) \{[\s\S]*?return \{success: true, order: null, limited: error\.quantityAvailable\};/);
    assert.match(read('features/cart/graphql.ts'), /\.\.\. on InsufficientStockError \{\s+quantityAvailable\s+\}/);
    for (const locale of ['es', 'en', 'de']) {
        const product = json(`features/products/messages/${locale}.json`).Product;
        for (const key of ['descriptionLabel', 'fewLeft', 'maxReached', 'cartHasAll', 'allInCart', 'limitedTitle', 'limitedDescription']) assert.ok(product[key], `${locale}.${key}`);
    }
    assert.doesNotMatch(json('platform/i18n/messages/es.json').Errors.insufficientStock, /otro comprador/);
});

test('ECOMM-225: la descripción tiene altura máxima y su área se desplaza con el teclado', () => {
    const description = read('features/products/components/product-description.tsx');
    assert.match(description, /max-h-72 [^"]*overflow-y-auto/);
    assert.match(description, /tabIndex: 0, role: 'region', 'aria-label': t\('descriptionLabel'\)/);
    assert.match(description, /data-description-fade/);
});
