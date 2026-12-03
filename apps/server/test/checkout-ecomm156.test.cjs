const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { communityChannelIds } = require('../src/plugins/shipping/shipping-rules');
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');

const rate = zone => ({ zone, includedKg: 2, basePrice: 300, extraKgPrice: 100, days: 'Tarifa' });
const rates = [rate('LOCAL'), rate('PROVINCIAL'), rate('NACIONAL')];
const courier = { id: 1, kind: 'COURIER', name: 'Servientrega', service: '', logo: null, rates, offered: true, active: true, coverage: [] };
const ownWith = coverage => ({ id: 7, kind: 'OWN_DELIVERY', name: 'Entrega propia', service: '', logo: null, rates, offered: true, active: true, coverage });

/** Carrito de tres talleres: 3 (GUSMAR) y 4 (Wonderland) con envío comunitario; 5 (Rossy) sin él. */
function harness({ community = { 3: true, 4: true, 5: false }, own = {} } = {}) {
    const service = Object.create(MarketplaceShippingService.prototype);
    const names = { 3: 'GUSMAR', 4: 'Wonderland', 5: 'Rossy' };
    Object.assign(service, {
        groups: async () => new Map([['3', [{ quantity: 2, pairWeightKg: 1 }]], ['4', [{ quantity: 1, pairWeightKg: 1 }]], ['5', [{ quantity: 1, pairWeightKg: 1 }]]]),
        workshops: async () => new Map(['3', '4', '5'].map(id => [id, { channelId: id, name: names[id], slug: names[id].toLowerCase(), communityShipping: Boolean(community[id]) }])),
        baseCarriers: async () => [courier],
        settingsFor: async () => ({ originProvince: 'Tungurahua', originCanton: 'Cevallos', defaultPairWeightKg: 1 }),
        carriersFor: async (_ctx, channelId) => own[channelId] ? [own[channelId], courier] : [courier],
        readChoices: () => null,
    });
    return service;
}
const order = { state: 'AddingItems', shippingAddress: { province: 'Tungurahua', city: 'Cevallos' } };

test('ECOMM-156: se agrupan los talleres con envío comunitario (dos o más) y los demás van por separado', () => {
    assert.deepEqual(communityChannelIds([{ channelId: '3', communityShipping: true }, { channelId: '4', communityShipping: true }, { channelId: '5', communityShipping: false }]), ['3', '4']);
    assert.deepEqual(communityChannelIds([{ channelId: '3', communityShipping: true }, { channelId: '5', communityShipping: false }]), [], 'uno solo no forma grupo');
});

test('ECOMM-156: envío mixto con su costo por parte y el total', async () => {
    const service = harness();
    const quote = await service.quote({}, order);
    assert.equal(quote.mode, 'MIXED');
    assert.deepEqual(quote.community.channelIds, ['3', '4']);
    assert.equal(quote.community.weightKg, 3);
    assert.deepEqual(quote.groups.map(group => [group.channelId, group.inCommunity]), [['3', true], ['4', true], ['5', false]]);
    assert.ok(!quote.community.options.some(option => option.kind === 'OWN_DELIVERY'), 'sin entrega propia en los talleres del grupo');
    await assert.rejects(service.breakdown({}, order, { community: false, choices: [{ channelId: '5', carrierId: '1' }] }), /envío comunitario/);
    await assert.rejects(service.breakdown({}, order, { community: true, choices: [{ channelId: '3', carrierId: '1' }] }), /Elige el envío de Rossy/);
    const breakdown = await service.breakdown({}, order, { community: true, choices: [{ channelId: '3', carrierId: '1' }, { channelId: '4', carrierId: '1' }, { channelId: '5', carrierId: '1' }] });
    const communityPrice = quote.community.options[0].price;
    const rossy = quote.groups[2].options[0].price;
    assert.deepEqual([breakdown.communityTotal, breakdown.total, breakdown.communityChannels], [communityPrice, communityPrice + rossy, ['3', '4']]);
    assert.equal(breakdown.shares.get('3') + breakdown.shares.get('4'), communityPrice, 'el costo comunitario se reparte solo entre el grupo');
    assert.equal(breakdown.shares.get('5'), rossy);
    assert.equal(breakdown.consolidatorChannelId, null, 'el turno se asigna al reservar');
});

test('ECOMM-156: la entrega propia en el envío comunitario solo si todos la ofrecen y cubren la dirección', async () => {
    const cevallos = ownWith([{ province: 'tungurahua', canton: 'Cevallos', price: 150, days: 'Hoy' }]);
    const ambatoOnly = ownWith([{ province: 'tungurahua', canton: 'Ambato', price: 100, days: 'Hoy' }]);
    let quote = await harness({ own: { 3: cevallos } }).quote({}, order);
    assert.ok(!quote.community.options.some(option => option.kind === 'OWN_DELIVERY'), 'Wonderland no la ofrece');
    quote = await harness({ own: { 3: cevallos, 4: ambatoOnly } }).quote({}, order);
    assert.ok(!quote.community.options.some(option => option.kind === 'OWN_DELIVERY'), 'Wonderland no llega a Cevallos');
    const service = harness({ own: { 3: cevallos, 4: cevallos } });
    quote = await service.quote({}, order);
    const own = quote.community.options.find(option => option.kind === 'OWN_DELIVERY');
    assert.deepEqual([own.price, own.consolidatorChannelId, own.consolidator], [150, '3', 'GUSMAR'], 'la hace el taller con más pares, al costo de su cobertura');
    const breakdown = await service.breakdown({}, order, { community: true, choices: [{ channelId: '3', carrierId: '7' }, { channelId: '4', carrierId: '7' }, { channelId: '5', carrierId: '1' }] });
    assert.deepEqual([breakdown.consolidatorChannelId, breakdown.communityTotal], ['3', 150]);
});

test('ECOMM-156: un pedido anterior sin `communityChannels` sigue siendo todo comunitario', async () => {
    const service = Object.create(MarketplaceShippingService.prototype);
    const locked = { total: 600, shares: { 3: 400, 4: 200 }, consolidatorChannelId: '3', community: true, carriers: { 3: '1', 4: '1' } };
    const breakdown = await service.breakdown({}, { state: 'ArrangingPayment' }, { community: true, choices: [], locked });
    assert.deepEqual([breakdown.communityChannels, breakdown.communityTotal], [['3', '4'], 600]);
});
