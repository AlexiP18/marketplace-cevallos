import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-157: cada taller del paso «Pago» acepta su cupón mientras no se pagó', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /function WorkshopCoupon\(/);
    assert.match(panel, /setWorkshopCoupon\(\{ channelCode: instruction\.channelCode, couponCode, remove \}, orderCode\)/);
    assert.match(panel, /t\("couponApplied", \{ code: item \}\)/);
    assert.match(panel, /aria-invalid=\{Boolean\(error\) \|\| undefined\}/);
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /proofStatus proofReason proofReviewedAt paid paypal\{clientId environment\} whatsapp couponCodes discount'/);
    assert.match(actions, /const name = input\.remove \? 'removeWorkshopCoupon' : 'applyWorkshopCoupon';/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        for (const key of ['couponAsk', 'couponLabel', 'couponApply', 'couponApplied', 'couponRemove', 'couponHint']) assert.ok(Checkout[key], `${locale}.${key}`);
    }
    assert.equal(JSON.parse(read('features/checkout/messages/es.json')).Checkout.couponAsk, '¿Tienes un cupón de {workshop}?');
});
