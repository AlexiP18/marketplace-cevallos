const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');

test('ECOMM-123: el carrito informa por separado si el taller acepta transferencia y billetera', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/reservation.service.ts'), 'utf8');
    assert.match(source, /->>'accountNumber',''\) <> ''\) AS "acceptsTransfer"/, 'con cuenta bancaria');
    assert.match(source, /WHERE coalesce\(wallet->>'qrAssetId',''\) <> '' OR coalesce\(wallet->>'paymentUrl',''\) <> ''\)\) AS "acceptsWallet"/, 'con QR o enlace');
});

test('ECOMM-123: WhatsApp del taller para coordinar el pago, en formato wa.me', () => {
    const service = Object.create(SellerProfileService.prototype);
    assert.equal(service.paymentWhatsapp({ socialLinks: { whatsapp: '0987654321' }, contactPhone: '0991112222' }), '593987654321');
    assert.equal(service.paymentWhatsapp({ socialLinks: {}, contactPhone: '099 111 2222' }), '593991112222');
    assert.equal(service.paymentWhatsapp({ socialLinks: null, contactPhone: '032 123 456' }), null, 'un fijo no sirve para WhatsApp');
    const plugin = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/marketplace.plugin.ts'), 'utf8');
    assert.match(plugin, /whatsapp: String "Cupones aplicados/);
    assert.match(fs.readFileSync(path.join(__dirname, '../src/plugins/warehouse/services/warehouse.service.ts'), 'utf8'), /whatsapp: this\.sellerProfiles\.paymentWhatsapp\(seller\)/);
});
