import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-143: el país de la dirección no se enfoca ni se selecciona', () => {
    const form = read('features/checkout/routes/steps/address-form.tsx');
    assert.match(form, /<Input id="countryName" value=\{countryName\} readOnly disabled tabIndex=\{-1\}[^>]*className="pointer-events-none cursor-not-allowed select-none/);
});

test('ECOMM-143: «Cada taller» solo con varios talleres; con uno, «El taller»', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /items\.length > 1 \? "orderPaidBody" : "orderPaidBodySingle"/);
    assert.match(panel, /items\.length > 1 \? "orderReviewBody" : "orderReviewBodySingle"/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        assert.ok(Checkout.orderPaidBodySingle && Checkout.orderReviewBodySingle, locale);
    }
    assert.match(JSON.parse(read('features/checkout/messages/es.json')).Checkout.orderPaidBodySingle, /^El taller confirmó tu pago/);
});

test('ECOMM-143: el distintivo del pedido muestra el avance y se actualiza solo', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /<OrderProgressBadge code=\{order\.code\} initial=\{extras\?\.marketplaceProgress \?\? null\} initialState=\{order\.state\}>/);
    const badge = read('features/orders/order-progress.tsx');
    assert.match(badge, /window\.setInterval\(\(\) => \{\s*if \(document\.hidden\) return;/, 'consulta periódica, no con la pestaña oculta');
    assert.match(badge, /if \(result\.state !== state\.current\) \{ state\.current = result\.state; router\.refresh\(\); \}/, 'al cambiar el estado, se recarga el detalle');
    // ECOMM-147: también trae el rechazo del comprobante, si lo hubo.
    assert.match(read('features/orders/progress-actions.ts'), /marketplaceProgress \{ stage workshops \{ orderCode workshop stage pairs scanned approvedAt\s+rejection \{/, 'ECOMM-189 agrega approvedAt');
    for (const locale of ['es', 'en', 'de']) {
        const {OrderProgress} = JSON.parse(read(`features/orders/messages/${locale}.json`));
        for (const stage of ['PENDING_PAYMENT', 'PAYMENT_REVIEW', 'PAYMENT_APPROVED', 'PICKING', 'SHIPPED', 'DELIVERED', 'CANCELLED']) assert.ok(OrderProgress[stage], `${locale}.${stage}`);
    }
    assert.equal(JSON.parse(read('features/orders/messages/es.json')).OrderProgress.PICKING, 'Alistamiento');
});
