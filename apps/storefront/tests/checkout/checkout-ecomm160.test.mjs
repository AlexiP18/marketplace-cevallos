import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const messages = locale => JSON.parse(read(`features/checkout/messages/${locale}.json`)).Checkout;

test('ECOMM-160: el resumen tiene los textos del enlace del taller y del badge del envío comunitario', () => {
    for (const locale of ['es', 'en', 'de']) {
        const checkout = messages(locale);
        for (const key of ['summaryWorkshopLink', 'summaryCommunityBadge', 'summaryCommunityInfoLabel', 'summaryCommunityInfo', 'communityTurnTitle', 'communityTurnBody', 'communityTurnWhatsapp', 'communityTurnMessage', 'ownDeliveryContactTitle', 'ownDeliveryContactBody']) {
            assert.ok(checkout[key], `${locale}: falta Checkout.${key}`);
        }
        assert.match(checkout.summaryWorkshopLink, /\{workshop\}/);
    }
    assert.match(messages('es').communityBody, /partes iguales/);
    assert.doesNotMatch(messages('es').communityBody, /según el peso/);
});

test('ECOMM-160: badge «Envío comunitario» con ayuda bajo el nombre de cada taller del grupo', () => {
    const summary = read('features/checkout/routes/order-summary.tsx');
    assert.match(summary, /queryKey: \['marketplace-shipping'\], queryFn: getShippingQuote/, 'la misma cotización que el paso 2');
    assert.match(summary, /group\.workshop\?\.channelId && community\.has\(group\.workshop\.channelId\)/);
    assert.match(summary, /<InfoHint label=\{t\('summaryCommunityInfoLabel'\)\} content=\{t\('summaryCommunityInfo'\)\} \/>/);
    const hint = read('components/ui/info-hint.tsx');
    assert.match(hint, /openOnHover/, 'se abre al pasar el cursor');
    assert.match(hint, /min-h-6 min-w-6/, 'área táctil de 24 px como mínimo');
});

test('ECOMM-160: el paso 2 muestra el taller de turno (o el de la entrega propia) con su WhatsApp', () => {
    const delivery = read('features/checkout/routes/steps/delivery-step.tsx');
    assert.match(delivery, /data-community-turn/);
    assert.match(delivery, /communityOption\?\.kind === 'OWN_DELIVERY'/);
    assert.match(delivery, /whatsappPayHref\(contact\.whatsapp, t\('communityTurnMessage'/);
    const actions = read('features/checkout/routes/shipping-actions.ts');
    assert.match(actions, /consolidatorWhatsapp \} turn \{ channelId workshop whatsapp \}/);
});
