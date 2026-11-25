import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el checkout elige un envío por taller o uno comunitario, y el servidor calcula el costo (ECOMM-118)', () => {
    const step = read('features/checkout/routes/steps/delivery-step.tsx');
    assert.match(step, /const community = data\?\.mode === 'COMMUNITY';/);
    assert.match(step, /data\.groups\.map\(group => \(\{channelId: group\.channelId, carrierId: picked\[group\.channelId\] \?\? ''\}\)\)/);
    assert.match(step, /return list\.every\(choice => choice\.carrierId\)/, 'hace falta elegir el envío de cada taller');
    assert.match(step, /\{community: true, choices: \[\{channelId, carrierId\}\]\}/);
    const actions = read('features/checkout/routes/shipping-actions.ts');
    assert.match(actions, /setMarketplaceShipping\(input: \$input\)/);
    assert.match(actions, /marketplaceShippingOptions \{/);
    for (const lang of ['es', 'en', 'de']) {
        const checkout = JSON.parse(read(`features/checkout/messages/${lang}.json`)).Checkout;
        for (const key of ['communityTitle', 'communityBody', 'consolidatedBy', 'shippingFrom', 'shippingNoCarrier', 'shippingNeedsAddress', 'perWorkshopNote']) assert.ok(checkout[key], `${lang}: ${key}`);
        for (const zone of ['LOCAL', 'PROVINCIAL', 'REGIONAL', 'NACIONAL', 'GALAPAGOS']) assert.ok(checkout.zones[zone], `${lang}: ${zone}`);
    }
});
