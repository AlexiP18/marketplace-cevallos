const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');

test('ECOMM-140: el detalle del pedido muestra el transportista y la parte de cada taller, congelados al reservar', async () => {
    const service = Object.create(MarketplaceShippingService.prototype);
    service.workshops = async () => new Map([['3', { name: 'GUSMAR' }], ['4', { name: 'Wonderland' }], ['9', { name: 'Rossy' }]]);
    service.connection = { getRepository: () => ({ find: async () => [{ id: 1, name: 'Servientrega', kind: 'COURIER', logo: { preview: '/logo' } }] }) };
    // ECOMM-160: WhatsApp del taller de turno.
    service.community = { contacts: async () => new Map([['9', { channelId: '9', workshop: 'Rossy', whatsapp: '593962646958' }]]) };
    const locked = { total: 690, shares: { 3: 460, 4: 230 }, consolidatorChannelId: '9', community: true, carriers: { 3: '1', 4: '1' } };
    const order = { customFields: { marketplaceShipping: JSON.stringify({ community: true, choices: [{ channelId: '3', carrierId: '1' }], locked }) } };
    assert.deepEqual(await service.orderDetails({}, order), [
        { channelId: '3', workshop: 'GUSMAR', carrier: 'Servientrega', kind: 'COURIER', logo: { preview: '/logo' }, price: 460, community: true, consolidator: 'Rossy', consolidatorWhatsapp: '593962646958' },
        { channelId: '4', workshop: 'Wonderland', carrier: 'Servientrega', kind: 'COURIER', logo: { preview: '/logo' }, price: 230, community: true, consolidator: 'Rossy', consolidatorWhatsapp: '593962646958' },
    ]);
    assert.deepEqual(await service.orderDetails({}, { customFields: {} }), [], 'antes de reservar no hay detalle');
});

test('ECOMM-140: con todas las reservas pagadas, las instrucciones de pago no fallan por la reserva', () => {
    const resolver = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/marketplace.resolver.ts'), 'utf8');
    const block = resolver.slice(resolver.indexOf('async activeOrderPaymentInstructions'), resolver.indexOf('private async releaseSubmittedCart'));
    assert.match(block, /const settled = reservations\.length > 0 && reservations\.every\(reservation => reservation\.status === 'PAID'\);/);
    assert.match(block, /if \(!settled\) await this\.activeReservationDeadline\(ctx, orderId\);/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/shipping/api/shipping.graphql.ts'), 'utf8');
    assert.match(schema, /extend type Order \{[\s\S]*marketplaceShippingDetails: \[OrderShippingDetail!\]!/);
});
