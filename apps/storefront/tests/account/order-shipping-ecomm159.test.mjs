import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linesByWorkshop, shippingParts} from '../../src/features/account/order-shipping.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const detail = (channelId, workshop, price, community, extra = {}) => ({channelId, workshop, carrier: 'Servientrega', kind: 'COURIER', logo: null, price, community, consolidator: community ? 'GUSMAR' : null, consolidatorWhatsapp: community ? '593962646958' : null, ...extra});

test('ECOMM-159: el envío comunitario es una sola parte con su total y los separados van por taller', () => {
    const parts = shippingParts([detail('3', 'GUSMAR', 345, true), detail('4', 'Wonderland', 345, true), detail('5', 'Rossy', 400, false, {carrier: 'Cooperativa'})]);
    assert.deepEqual(parts.community, {price: 690, carrier: 'Servientrega', kind: 'COURIER', logo: null, workshops: ['GUSMAR', 'Wonderland'], consolidator: 'GUSMAR', whatsapp: '593962646958'});
    assert.deepEqual(parts.separate.map(part => [part.workshop, part.carrier, part.price]), [['Rossy', 'Cooperativa', 400]]);
    assert.equal(shippingParts([detail('5', 'Rossy', 400, false)]).community, null, 'sin envío comunitario');
});

test('ECOMM-159: los productos se agrupan por taller y los que no tienen taller van al final', () => {
    const wonder = {code: 'w', name: 'Wonderland'};
    const rossy = {code: 'r', name: 'Rossy'};
    const owner = {1: wonder, 2: rossy, 4: wonder};
    const groups = linesByWorkshop([{id: 1}, {id: 2}, {id: 3}, {id: 4}], line => owner[line.id]);
    assert.deepEqual(groups.map(group => [group.workshop?.name ?? null, group.lines.map(line => line.id)]), [['Wonderland', [1, 4]], ['Rossy', [2]], [null, [3]]]);
});

test('ECOMM-159: el detalle del pedido usa las partes del envío y un encabezado por taller', () => {
    const page = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(page, /const parts = shippingParts\(shippingDetails\)/);
    assert.match(page, /data-shipping-community/);
    assert.match(page, /<Price value=\{parts\.community\.price\}/, 'el total del envío comunitario, no el reparto');
    assert.doesNotMatch(page, /\{shippingDetails\.map\(detail => \(/, 'ya no lista la parte de cada taller del envío comunitario');
    assert.match(page, /data-order-workshop-header/);
    assert.match(page, /\{group\.lines\.map\(\(line: OrderLineItem\) =>/);
    assert.match(page, /whatsappPayHref\(parts\.community\.whatsapp, t\('communityTurnMessage'/, 'ECOMM-160: WhatsApp del taller de turno');
    for (const locale of ['es', 'en', 'de']) {
        const {Account} = JSON.parse(read(`features/account/messages/${locale}.json`));
        assert.ok(Account.itemsFromWorkshop && Account.workshopPairs && Account.communityTurnWhatsapp && Account.communityTurnMessage, locale);
    }
});
