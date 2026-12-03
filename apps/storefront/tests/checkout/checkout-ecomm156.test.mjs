import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linesByWorkshop, resolvedWorkshopKinds, workshopKinds} from '../../src/features/checkout/payment-choice.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const messages = locale => JSON.parse(read(`features/checkout/messages/${locale}.json`)).Checkout;

test('ECOMM-156: el resumen agrupa los pares por taller y enlaza su página', () => {
    const wonder = {code: 'w', name: 'Wonderland', slug: 'wonderland'};
    const rossy = {code: 'r', name: 'Rossy', slug: 'rossy'};
    const workshop = {1: wonder, 2: rossy, 3: wonder};
    const groups = linesByWorkshop([{id: 1}, {id: 2}, {id: 3}, {id: 4}], line => workshop[line.id]);
    assert.deepEqual(groups.map(group => [group.workshop?.name ?? null, group.lines.map(line => line.id)]), [['Wonderland', [1, 3]], ['Rossy', [2]], [null, [4]]]);
    const summary = read('features/checkout/routes/order-summary.tsx');
    assert.match(summary, /<Link href=\{`\/workshops\/\$\{encodeURIComponent\(group\.workshop\.slug\)\}`\}/);
    assert.match(summary, /<span className="h-px flex-1 bg-border" aria-hidden="true" \/>/, 'línea separadora a cada lado del nombre');
    assert.match(readFileSync(new URL('../../../server/src/plugins/marketplace/reservation.service.ts', import.meta.url), 'utf8'), /SELECT c\.code,c\.id::text AS "channelId",sp\."businessName" AS name,sp\.slug,/);
});

test('ECOMM-156: el medio de pago se elige por taller, con los que ofrece cada uno', () => {
    const both = {code: 'a', name: 'A', acceptsTransfer: true, acceptsPayPal: true};
    const walletOnly = {code: 'b', name: 'B', acceptsWallet: true};
    assert.deepEqual(workshopKinds(both), ['transfer', 'paypal']);
    assert.deepEqual(resolvedWorkshopKinds([both, walletOnly], {}), {b: 'wallet'}, 'con un solo medio, queda elegido');
    assert.deepEqual(resolvedWorkshopKinds([both, walletOnly], {a: 'paypal', b: 'transfer'}), {a: 'paypal', b: 'wallet'}, 'un medio que el taller no ofrece no vale');
    const step = read('features/checkout/routes/steps/payment-step.tsx');
    assert.match(step, /data-payment-workshop=\{workshop\.code\}/);
    assert.match(step, /setSelectedPaymentMethodCode\(paymentCode\(resolved\[workshops\[0\]\.code\]\)\);/);
    assert.match(read('features/checkout/routes/steps/manual-payment-panel.tsx'), /kind=\{kinds\[item\.channelCode\] \?\? kind \?\? null\}/, 'el paso 5 muestra el medio de cada taller');
    for (const locale of ['es', 'en', 'de']) for (const key of ['payBlockTitle', 'payBlockTitleSingle', 'payChooseEach', 'workshopNoPaymentMethods', 'payKindsByWorkshop']) assert.ok(messages(locale)[key], `${locale}.${key}`);
});

test('ECOMM-156: el paso 2 avisa los talleres sin envío comunitario, los separa y suma cada envío', () => {
    const step = read('features/checkout/routes/steps/delivery-step.tsx');
    assert.match(step, /withoutCommunity\.map\(workshop => <p key=\{workshop\} className="flex items-start gap-2"><Info[^>]*\/>\{t\('noCommunityNotice', \{workshop\}\)\}/);
    assert.match(step, /data-shipping-summary/);
    assert.match(step, /label: t\('shippingPartCommunity', \{workshops: communityGroups\.map\(group => group\.workshop\)\.join\(', '\)\}\), carrier: communityOption\?\.name/);
    assert.match(step, /option\.kind === 'OWN_DELIVERY' && option\.consolidator \? t\('ownDeliveryBy', \{workshop: option\.consolidator\}\)/);
    assert.match(read('features/checkout/routes/shipping-actions.ts'), /groups \{ channelId workshop communityShipping inCommunity weightKg/);
    assert.match(messages('es').noCommunityNotice, /no tiene activado el envío comunitario: su envío va por separado/);
    for (const locale of ['es', 'en', 'de']) for (const key of ['noCommunityNotice', 'loneCommunityNotice', 'separateFromCommunity', 'ownDeliveryBy', 'shippingSummaryTitle', 'shippingPartCommunity', 'shippingPending']) assert.ok(messages(locale)[key], `${locale}.${key}`);
});
