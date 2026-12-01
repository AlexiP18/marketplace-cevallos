import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialPaymentTab, workshopPaymentStatus} from '../../src/features/checkout/payment-choice.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-161: estado del pago de cada taller', () => {
    assert.equal(workshopPaymentStatus({paid: false, proofStatus: null}), 'due');
    assert.equal(workshopPaymentStatus({paid: false, proofStatus: 'PENDING'}), 'review');
    assert.equal(workshopPaymentStatus({paid: false, proofStatus: 'APPROVED'}), 'paid');
    assert.equal(workshopPaymentStatus({paid: true, proofStatus: null}), 'paid', 'PayPal');
    assert.equal(workshopPaymentStatus({paid: false, proofStatus: 'REJECTED'}), 'rejected');
});

test('ECOMM-161: se abre la pestaña del primer taller con algo por hacer', () => {
    const item = (channelCode, paid, proofStatus) => ({channelCode, paid, proofStatus});
    assert.equal(initialPaymentTab([item('a', true, null), item('b', false, null), item('c', false, 'REJECTED')]), 'c', 'un rechazo primero');
    assert.equal(initialPaymentTab([item('a', false, 'PENDING'), item('b', false, null)]), 'b');
    assert.equal(initialPaymentTab([item('a', true, null), item('b', false, 'PENDING')]), 'a', 'sin nada por hacer, el primero');
    assert.equal(initialPaymentTab([]), '');
});

test('ECOMM-161: pestañas por taller con badge de estado y ayuda; el cupón va junto al importe del taller', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /items\.length > 1 \? \(/, 'con un solo taller no hay acordeones');
    // ECOMM-167: las pestañas pasaron a acordeones; el panel sigue montado al cerrarse.
    assert.match(panel, /<AccordionPrimitive\.Panel keepMounted/, 'un comprobante a medias no se pierde al cambiar de taller');
    assert.match(panel, /<Tooltip content=\{t\(`paymentStatusHint\.\$\{status\}`/);
    assert.match(panel, /data-payment-status-hint/, 'la ayuda también está en el panel (en el celular el tooltip no se abre)');
    const card = panel.slice(panel.indexOf('function WorkshopPayment('));
    assert.ok(card.indexOf('<WorkshopCoupon') < card.indexOf('data-whatsapp-pay'), 'el cupón va antes de los medios de pago, junto al importe');
    assert.match(read('components/ui/tabs.tsx'), /min-h-11/, 'pestañas de 44 px');
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        assert.ok(Checkout.paymentTabsLabel, locale);
        for (const status of ['due', 'review', 'paid', 'rejected']) {
            assert.ok(Checkout.paymentStatus[status], `${locale} ${status}`);
            assert.match(Checkout.paymentStatusHint[status], /\{workshop\}/, `${locale} ${status}`);
        }
    }
});
