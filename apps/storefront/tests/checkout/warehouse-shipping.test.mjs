import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el checkout elige un envío por taller o uno comunitario, y el servidor calcula el costo (ECOMM-118)', () => {
    const step = read('features/checkout/routes/steps/delivery-step.tsx');
    // ECOMM-156: los talleres con envío comunitario van juntos (un transportista) y los demás eligen el suyo.
    assert.match(step, /const separate = separateGroups\.map\(group => \(\{channelId: group\.channelId, carrierId: picked\[group\.channelId\] \?\? ''\}\)\);/);
    assert.match(step, /if \(separate\.some\(choice => !choice\.carrierId\)\) return null;/, 'hace falta elegir el envío de cada taller');
    // ECOMM-138: el envío comunitario se elige por transportista; lo despacha el taller de turno.
    assert.match(step, /const grouped = hasCommunity \? communityGroups\.map\(group => \(\{channelId: group\.channelId, carrierId: communityPick\}\)\) : \[\];/);
    assert.match(step, /t\('consolidatedByTurn'\)/);
    assert.match(step, /option\.logo && <img src=\{`\$\{option\.logo\.preview\}\?preset=tiny`\}/, 'logo del transportista');
    assert.match(read('features/checkout/routes/steps/review-step.tsx'), /t\("communityChosenTurn"\)/);
    const actions = read('features/checkout/routes/shipping-actions.ts');
    assert.match(actions, /setMarketplaceShipping\(input: \$input\)/);
    assert.match(actions, /marketplaceShippingOptions \{/);
    assert.match(actions, /kind logo \{ preview \} consolidatorChannelId consolidator/);
    for (const lang of ['es', 'en', 'de']) {
        const checkout = JSON.parse(read(`features/checkout/messages/${lang}.json`)).Checkout;
        for (const key of ['communityTitle', 'communityBody', 'consolidatedByTurn', 'communityChosenTurn', 'shippingFrom', 'shippingNoCarrier', 'shippingNeedsAddress', 'perWorkshopNote']) assert.ok(checkout[key], `${lang}: ${key}`);
        for (const zone of ['LOCAL', 'PROVINCIAL', 'REGIONAL', 'NACIONAL', 'GALAPAGOS']) assert.ok(checkout.zones[zone], `${lang}: ${zone}`);
    }
});
