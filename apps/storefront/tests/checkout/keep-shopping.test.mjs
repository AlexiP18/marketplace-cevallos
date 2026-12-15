// ECOMM-131: seguir comprando mientras el taller revisa el comprobante.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-131: el pago sigue sobre el pedido por su código cuando ya no es el carrito', () => {
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /activeOrderPaymentInstructions\(orderCode:\$code\)/);
    assert.match(actions, /order: orderByCode\(code:\$code\)/, 'el plazo sale del mismo pedido, no del carrito nuevo');
    for (const mutation of ['submitActiveOrderPaymentProof', 'createSellerPayPalOrder', 'captureSellerPayPalOrder']) {
        assert.match(actions, new RegExp(`${mutation}\\([^)]*orderCode:\\$orderCode\\)`), mutation);
    }
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /client\.getQueryData<PaymentInstructionsResult>\(queryKey\)\?\.orderCode/, 'tras la primera lectura, el panel usa el código');
    assert.match(panel, /\{onReservationLost && <Button/, 'en «Mis pedidos» no se ofrece volver a reservar');
});

test('ECOMM-131: sin nada por pagar, el servidor lleva al pedido en «Mis pedidos», no al carrito vacío', () => {
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /if \(current\.error \|\| everyPartSubmitted\(current\.instructions \?\? \[\]\)\) \{\s*redirect\(\{href: `\/account\/orders\/\$\{encodeURIComponent\(orderCode\)\}\?pago=enviado`/);
    assert.match(actions, /item\.paid \|\| item\.proofStatus === 'PENDING' \|\| item\.proofStatus === 'APPROVED'/);
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /const awaitingPayment = order\.state === 'ArrangingPayment';/);
    // ECOMM-140: en «Mis pedidos» el panel muestra solo el estado si ya no queda nada por pagar.
    assert.match(detail, /<OrderPaymentPanel orderCode=\{order\.code\} variant="order" paymentSent=\{paymentSent\} \/>/);
    assert.match(detail, /import \{OrderPaymentPanel\} from '@\/features\/checkout\/order-payment';/, 'solo el módulo público de checkout');
    assert.match(read('features/account/routes/orders/[code]/page.tsx'), /params\.pago === 'enviado'/);
});

test('ECOMM-131: un carrito que espera el pago explica qué hacer en vez del error de Vendure', async () => {
    assert.match(read('features/cart/cart-error.ts'), /PENDING_PAYMENT_ERROR = 'ORDER_MODIFICATION_ERROR'/);
    // ECOMM-225: antes del error va el caso en que Vendure agregó solo los pares que quedaban.
    assert.match(read('features/products/add-to-cart.ts'), /const error = result\.data\.addItemToOrder;\n[\s\S]*?\n\s+return \{success: false, error: await cartErrorMessage\(error\)/);
    assert.match(read('features/catalog/actions.ts'), /errors\.map\(\(e\) => cartErrorMessage\(e\)\)/);
    assert.equal((read('features/cart/routes/actions.ts').match(/await cartErrorMessage\(/g) ?? []).length, 2);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`platform/i18n/messages/${locale}.json`));
        assert.ok(messages.Errors.pendingPaymentCart, locale);
    }
    assert.match(JSON.parse(read('platform/i18n/messages/es.json')).Errors.pendingPaymentCart, /Finalizar compra/);
});
