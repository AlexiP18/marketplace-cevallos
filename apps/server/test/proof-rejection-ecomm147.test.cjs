const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { proofRejection, orderProgress } = require('../src/plugins/warehouse/services/order-progress');
const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const { WorkshopStorefrontService } = require('../src/plugins/multivendor/services/workshop-storefront.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-147: solo un comprobante rechazado que canceló el pedido cuenta como rechazo', () => {
    const rejected = { code: 'A', state: 'Cancelled', workshop: 'Wonderland', pairs: 0, scanned: 0, proof: 'REJECTED', channelId: 4, reason: ' El monto no coincide ', reviewedAt: '2026-11-27T11:41:11Z' };
    assert.deepEqual(proofRejection(rejected), { reason: 'El monto no coincide', reviewedAt: '2026-11-27T11:41:11Z', sellerChannelId: 4, rebuy: [] });
    assert.equal(proofRejection({ ...rejected, proof: 'PENDING' }), null, 'reserva vencida sin revisar');
    assert.equal(proofRejection({ ...rejected, state: 'ArrangingPayment' }), null);
    assert.equal(proofRejection({ ...rejected, reason: '' }).reason, 'El taller no indicó el motivo.');
    assert.equal(orderProgress([rejected]).workshops[0].rejection.sellerChannelId, 4);
});

test('ECOMM-147: «Volver a comprar» usa las líneas originales del pedido del comprador, solo del taller que rechazó', async () => {
    const calls = [];
    const service = Object.create(WarehouseService.prototype);
    service.connection = { getRepository: () => ({ query: async (sql, params) => {
        calls.push([sql, params]);
        if (calls.length === 1) return [
            { code: 'A', state: 'Cancelled', workshop: 'Wonderland', channelId: 4, pairs: 0, scanned: 0, proof: 'REJECTED', reason: 'Ilegible', reviewedAt: null },
            { code: 'B', state: 'PaymentSettled', workshop: 'GUSMAR', channelId: 3, pairs: 1, scanned: 0, proof: 'APPROVED', reason: '', reviewedAt: null },
        ];
        return [{ productVariantId: 329, quantity: 2, sellerChannelId: 4 }];
    } }) };
    const progress = await service.customerProgress({}, { id: 53, type: 'Aggregate' });
    assert.deepEqual(progress.workshops.map(item => item.rejection && item.rejection.rebuy), [[{ productVariantId: '329', quantity: 2 }], null]);
    assert.match(calls[1][0], /FROM order_line WHERE "orderId" = \$1 AND quantity > 0 AND "sellerChannelId" = ANY\(\$2::int\[\]\)/);
    assert.deepEqual(calls[1][1], [53, [4]]);
    assert.equal(progress.stage, 'PAYMENT_APPROVED', 'el taller que sigue vigente marca el avance');
});

test('ECOMM-147: el contacto del taller respeta lo que publica en su página', async () => {
    const profile = { id: 9, slug: 'wonderland', status: 'ACTIVE', contactPhone: '0962646958', adminEmail: 'ventas@wonderland.ec', socialLinks: { whatsapp: '0991234567' } };
    const make = visibility => {
        const service = new WorkshopStorefrontService({ getRepository: () => ({ findOne: async () => profile }) }, { get: async (_ctx, _key, load) => load() });
        service.findRow = async () => visibility;
        return service;
    };
    assert.deepEqual(await make({ showPhone: true, showEmail: true, showWhatsapp: true }).publicContact({}, 4), { slug: 'wonderland', whatsapp: '593991234567', email: 'ventas@wonderland.ec', phone: '096 264 6958' });
    assert.deepEqual(await make({ showPhone: false, showEmail: false, showWhatsapp: false }).publicContact({}, 4), { slug: 'wonderland', whatsapp: null, email: null, phone: null });
});

test('ECOMM-147: el esquema expone el rechazo y el contacto solo se resuelve si lo hubo', () => {
    const schema = read('src/plugins/marketplace/marketplace.plugin.ts');
    assert.match(schema, /type MarketplaceProofRejection \{ reason: String! reviewedAt: DateTime workshopContact: MarketplaceWorkshopContact rebuy: \[MarketplaceRebuyLine!\]! \}/);
    assert.match(schema, /rejection: MarketplaceProofRejection "ECOMM-189: cuándo aprobó el taller el comprobante\." approvedAt: DateTime \}/);
    assert.match(read('src/plugins/marketplace/marketplace.resolver.ts'), /@Resolver\('MarketplaceProofRejection'\)/);
    assert.match(read('src/plugins/multivendor/multivendor.plugin.ts'), /exports: \[SellerProfileService, WorkshopStorefrontService\]/);
});
