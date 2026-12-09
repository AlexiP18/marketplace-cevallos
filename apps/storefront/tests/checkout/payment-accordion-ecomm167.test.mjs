import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextPaymentPanel} from '../../src/features/checkout/payment-choice.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const item = (channelCode, paid, proofStatus) => ({channelCode, paid, proofStatus});

test('ECOMM-167: al pagar a un taller se abre el siguiente con algo por hacer', () => {
    const items = [item('wonderland', false, 'PENDING'), item('rossy', true, null), item('gusmar', false, null), item('nike', false, 'REJECTED')];
    assert.equal(nextPaymentPanel(items, 'wonderland'), 'gusmar', 'salta el que ya está pagado');
    assert.equal(nextPaymentPanel(items, 'gusmar'), 'nike');
    assert.equal(nextPaymentPanel(items, 'nike'), 'gusmar', 'vuelve al inicio de la lista');
    assert.equal(nextPaymentPanel([item('a', true, null), item('b', false, 'PENDING')], 'a'), null, 'sin nada pendiente no abre otro');
});

test('ECOMM-167: pagos por taller en acordeones con nombre, estado e importe en el encabezado', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.doesNotMatch(panel, /<Tabs\b|TabsTrigger/, 'ya no hay pestañas');
    assert.match(panel, /<Accordion value=\{activePanel \? \[activePanel\] : \[\]\}/);
    const trigger = panel.slice(panel.indexOf('<AccordionTrigger'), panel.indexOf('</AccordionTrigger>'));
    for (const piece of ['{item.workshop}', 'data-payment-status={status}', '<Price value={item.amount}']) assert.ok(trigger.includes(piece), piece);
    assert.match(panel, /\["due", "rejected"\]\.includes\(before\[item\.channelCode\]\) && \["review", "paid"\]\.includes\(now\[item\.channelCode\]\)/, 'solo al terminar un taller');
    assert.match(panel, /const next = nextPaymentPanel\(loaded, finished\.channelCode\);/);
});

// ECOMM-191: el cupón dejó de estar abierto desde el inicio; se despliega desde su viñeta (tests/checkout/ecomm191.test.mjs).
// Dentro del bloque desplegado, el campo sigue visible sin otra pregunta y sin robar el foco.
test('ECOMM-167/191: el campo del cupón se ve al desplegar su viñeta, sin otro paso', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    const coupon = panel.slice(panel.indexOf('function WorkshopCoupon('), panel.indexOf('function WorkshopPayment('));
    assert.doesNotMatch(coupon, /setOpen|aria-expanded/, 'sin el paso de abrirlo');
    assert.match(coupon, /\{!applied\.length && \(\s*<form/);
    assert.doesNotMatch(coupon, /autoFocus/, 'abierto, no roba el foco');
});

test('ECOMM-167: aviso arriba a la derecha al reenviar un comprobante rechazado', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /if \(status === "REJECTED"\) \{\s*toast\.info\(t\("proofResentTitle"\), \{ description: t\("proofResentBody", \{ workshop: instruction\.workshop \}\), position: "top-right"/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        assert.ok(Checkout.proofResentTitle && Checkout.couponPlaceholder, locale);
        assert.match(Checkout.proofResentBody, /\{workshop\}/, locale);
    }
});

test('ECOMM-167: la revisión muestra el medio de cada taller y «Editar» lleva al paso', () => {
    const review = read('features/checkout/routes/steps/review-step.tsx');
    assert.match(review, /data-review-payments/);
    assert.match(review, /const KindIcon = kind \? PAYMENT_ICONS\[kind\] : CreditCard;/);
    const flow = read('features/checkout/routes/checkout-flow.tsx');
    assert.match(flow, /onEditStep=\{editStep\}/);
    assert.match(flow, /document\.getElementById\(`checkout-step-\$\{step\}`\)\?\.scrollIntoView\(\{ behavior: reduced \? 'auto' : 'smooth', block: 'start' \}\)/);
    for (const step of ['shipping', 'delivery', 'payment', 'review', 'pay']) assert.match(flow, new RegExp(`id="checkout-step-${step}"`), step);
});
