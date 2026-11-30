const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');
const { CommunityShipmentService } = require('../src/plugins/shipping/services/community-shipment.service');
const { whatsappNumber } = require('../src/plugins/shared/ecuador-mobile');

const rates = ['LOCAL', 'PROVINCIAL', 'NACIONAL'].map(zone => ({ zone, includedKg: 2, basePrice: 301, extraKgPrice: 100, days: 'Tarifa' }));
const courier = { id: 1, kind: 'COURIER', name: 'Servientrega', service: '', logo: null, rates, offered: true, active: true, coverage: [] };
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

/** GUSMAR (2 pares) y Wonderland (1 par) con envío comunitario; Rossy por separado. */
function harness() {
    const service = Object.create(MarketplaceShippingService.prototype);
    const names = { 3: 'GUSMAR', 4: 'Wonderland', 5: 'Rossy' };
    Object.assign(service, {
        groups: async () => new Map([['3', [{ quantity: 2, pairWeightKg: 1 }]], ['4', [{ quantity: 1, pairWeightKg: 1 }]], ['5', [{ quantity: 1, pairWeightKg: 1 }]]]),
        workshops: async () => new Map(['3', '4', '5'].map(id => [id, { channelId: id, name: names[id], slug: names[id].toLowerCase(), communityShipping: id !== '5' }])),
        baseCarriers: async () => [courier],
        settingsFor: async () => ({ originProvince: 'Tungurahua', originCanton: 'Cevallos', defaultPairWeightKg: 1 }),
        carriersFor: async () => [courier],
        readChoices: () => null,
    });
    return service;
}
const order = { state: 'AddingItems', shippingAddress: { province: 'Tungurahua', city: 'Cevallos' } };

test('ECOMM-160: el envío comunitario se reparte en partes iguales y el separado va completo a su taller', async () => {
    const service = harness();
    const quote = await service.quote({}, order);
    const breakdown = await service.breakdown({}, order, { community: true, choices: [{ channelId: '3', carrierId: '1' }, { channelId: '4', carrierId: '1' }, { channelId: '5', carrierId: '1' }] });
    const communityPrice = quote.community.options[0].price;
    const half = Math.floor(communityPrice / 2);
    assert.deepEqual([breakdown.shares.get('3'), breakdown.shares.get('4')], [communityPrice - half, half], 'GUSMAR pesa el doble y paga lo mismo; el centavo sobrante va al primero');
    assert.equal(breakdown.shares.get('5'), quote.groups[2].options[0].price, 'el envío por separado va completo a Rossy');
    const shares = read('src/plugins/shipping/services/marketplace-shipping.service.ts');
    assert.doesNotMatch(shares, /apportionByWeight/, 'ni la cotización ni la reserva reparten por peso');
    assert.match(shares, /apportionEqually\(breakdown\.communityTotal, members\.map\(group => group\.channelId\), turn\.channelId\)/, 'al reservar, el sobrante va al taller de turno');
});

test('ECOMM-160: número de WhatsApp del taller, de sus redes o de su teléfono', () => {
    assert.equal(whatsappNumber('096 264 6958', '099 999 9999'), '593962646958');
    assert.equal(whatsappNumber('', null, '0987654321'), '593987654321');
    assert.equal(whatsappNumber('12345', undefined), null);
});

test('ECOMM-160: taller de turno del envío comunitario con su WhatsApp', async () => {
    const service = Object.create(CommunityShipmentService.prototype);
    service.rotation = async () => ({ round: 2, members: [], next: { channelId: '4', workshop: 'Wonderland', servedThisRound: false } });
    service.contacts = async (_ctx, ids) => new Map(ids.map(id => [String(id), { channelId: String(id), workshop: 'Wonderland', whatsapp: '593962646958' }]));
    assert.deepEqual(await service.upcomingTurn({}), { channelId: '4', workshop: 'Wonderland', whatsapp: '593962646958' });
    service.rotation = async () => ({ round: 1, members: [], next: null });
    assert.equal(await service.upcomingTurn({}), null, 'sin talleres adscritos no hay turno');
});

test('ECOMM-160: «Mis pedidos» recibe el WhatsApp del taller de turno solo en las partes del envío comunitario', async () => {
    const service = Object.create(MarketplaceShippingService.prototype);
    const locked = { total: 900, shares: { 3: 300, 4: 300, 5: 300 }, consolidatorChannelId: '4', community: true, carriers: { 3: '1', 4: '1', 5: '1' }, communityChannels: ['3', '4'] };
    Object.assign(service, {
        readChoices: () => ({ community: true, choices: [], locked }),
        workshops: async () => new Map([['3', { name: 'GUSMAR' }], ['4', { name: 'Wonderland' }], ['5', { name: 'Rossy' }]]),
        connection: { getRepository: () => ({ find: async () => [{ id: 1, name: 'Servientrega', kind: 'COURIER', logo: null }] }) },
        community: { contacts: async () => new Map([['4', { channelId: '4', workshop: 'Wonderland', whatsapp: '593962646958' }]]) },
    });
    const details = await service.orderDetails({}, {});
    assert.deepEqual(details.map(detail => [detail.channelId, detail.community, detail.consolidator, detail.consolidatorWhatsapp]), [
        ['3', true, 'Wonderland', '593962646958'], ['4', true, 'Wonderland', '593962646958'], ['5', false, null, null],
    ]);
});

test('ECOMM-160: contrato de la Shop API (turno, WhatsApp y canal del taller de cada línea)', () => {
    const schema = read('src/plugins/shipping/api/shipping.graphql.ts');
    assert.match(schema, /type MarketplaceCommunityContact \{ channelId: ID! workshop: String! whatsapp: String \}/);
    assert.match(schema, /type MarketplaceCommunityShipping \{[^}]*turn: MarketplaceCommunityContact \}/);
    assert.match(schema, /consolidatorWhatsapp: String\n\s+\}/, 'opción de entrega propia');
    assert.match(schema, /type OrderShippingDetail \{[^}]*consolidatorWhatsapp: String \}/);
    const plugin = read('src/plugins/shipping/shipping.plugin.ts');
    assert.match(plugin, /ShopCommunityTurnResolver, ShopShippingOptionResolver\]/);
    assert.match(read('src/plugins/marketplace/reservation.service.ts'), /c\.id::text AS "channelId"/);
    assert.match(read('src/plugins/shipping/services/community-shipment.service.ts'), /tu parte \(en partes iguales con los demás talleres\)/);
});
