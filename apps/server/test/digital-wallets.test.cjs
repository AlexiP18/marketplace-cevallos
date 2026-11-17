const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { safePaymentUrl, PAYMENT_URL_MAX_LENGTH } = require('../src/plugins/multivendor/digital-wallets');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { SellerProfile } = require('../src/plugins/multivendor/entities/seller-profile.entity');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('el enlace de pago debe ser https, con dominio y sin usuario ni contraseña (ECOMM-84)', () => {
    assert.equal(safePaymentUrl(' https://pagar.deuna.app/cobro/123 '), 'https://pagar.deuna.app/cobro/123');
    assert.equal(safePaymentUrl('https://peigo.app/p?monto=10'), 'https://peigo.app/p?monto=10');
    for (const value of ['http://pagar.deuna.app/x', 'javascript:alert(1)', 'deuna://pagar', 'https://user:clave@peigo.app/x', 'https://localhost/x', 'pagar.deuna.app/x', '', null, 42,
        `https://pagar.deuna.app/${'x'.repeat(PAYMENT_URL_MAX_LENGTH)}`]) {
        assert.equal(safePaymentUrl(value), null, String(value).slice(0, 40));
    }
});

/** Servicio con el perfil del canal 3 y los assets indicados (los del canal 3 son del taller). */
function fakeService({ wallets = [], assets = { 33: 3, 40: 9 } } = {}) {
    const profile = { id: 7, channel: { id: 3 }, digitalWallets: wallets };
    const saved = [];
    const asset = id => (assets[id] ? { id: Number(id), type: 'IMAGE', channels: [{ id: assets[id] }], preview: `/assets/${id}.png` } : null);
    const connection = { getRepository: (_ctx, entity) => entity === SellerProfile
        ? { findOne: async () => profile, save: async value => { saved.push(JSON.parse(JSON.stringify(value.digitalWallets))); return value; } }
        : { findOne: async ({ where }) => asset(where.id), findByIds: async ids => ids.map(asset).filter(Boolean) } };
    const service = new SellerProfileService(connection, {}, {}, {}, {}, {}, {}, {});
    return { service, saved, profile };
}
const ctx = { channelId: 3, userHasAllPermissions: permissions => permissions.includes('UpdateSeller') };

test('cada billetera guarda QR, enlace de pago o los dos', async () => {
    const { service, saved } = fakeService();
    const view = await service.setCurrentDigitalWallets(ctx, [
        { wallet: 'DEUNA', qrAssetId: '33', paymentUrl: ' https://pagar.deuna.app/cobro/1 ' },
        { wallet: 'PEIGO', qrAssetId: null, paymentUrl: 'https://peigo.app/p/1' },
    ]);
    assert.deepEqual(saved[0], [
        { wallet: 'DEUNA', qrAssetId: '33', paymentUrl: 'https://pagar.deuna.app/cobro/1' },
        { wallet: 'PEIGO', qrAssetId: null, paymentUrl: 'https://peigo.app/p/1' },
    ]);
    assert.deepEqual(view.map(wallet => [wallet.wallet, wallet.qr?.id ?? null, wallet.paymentUrl]), [['DEUNA', 33, 'https://pagar.deuna.app/cobro/1'], ['PEIGO', null, 'https://peigo.app/p/1']]);
    await service.setCurrentDigitalWallets(ctx, [{ wallet: 'PEIGO', qrAssetId: '33' }]);
    assert.deepEqual(saved[1], [{ wallet: 'PEIGO', qrAssetId: '33', paymentUrl: null }], 'solo QR, como antes');
});

test('rechaza enlaces inseguros, billeteras vacías o repetidas y QR de otro canal', async () => {
    const { service, saved } = fakeService();
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', paymentUrl: 'http://pagar.deuna.app/x' }]), /DeUna debe empezar con https:\/\//);
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'PEIGO', paymentUrl: 'javascript:alert(1)' }]), /Peigo debe empezar con https:\/\//);
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'PEIGO', paymentUrl: '  ' }]), /Agrega el QR o el enlace de pago de Peigo/);
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', paymentUrl: 'https://a.deuna.app/1' }, { wallet: 'DEUNA', paymentUrl: 'https://a.deuna.app/2' }]), /una configuración para DeUna/);
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'PAYPHONE', paymentUrl: 'https://payphone.app/1' }]), /no está admitida/);
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', qrAssetId: '40' }]), /not currently authorized|Forbidden/i, 'el QR debe ser del canal del taller');
    await assert.rejects(service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', qrAssetId: '99' }]), /imagen válida/);
    assert.equal(saved.length, 0, 'no guarda nada si una billetera es inválida');
});

test('las billeteras guardadas antes (solo QR) siguen visibles; sin QR ni enlace válidos no se ofrecen', async () => {
    const legacy = fakeService({ wallets: [{ wallet: 'DEUNA', qrAssetId: '33' }] });
    assert.deepEqual((await legacy.service.walletsView({}, legacy.profile)).map(wallet => [wallet.wallet, wallet.qr?.id, wallet.paymentUrl]), [['DEUNA', 33, null]]);
    const missing = fakeService({ wallets: [{ wallet: 'DEUNA', qrAssetId: '77' }, { wallet: 'PEIGO', qrAssetId: '77', paymentUrl: 'https://peigo.app/p/1' }, { wallet: 'DEUNA', paymentUrl: 'http://inseguro.ec' }] });
    assert.deepEqual((await missing.service.walletsView({}, missing.profile)).map(wallet => [wallet.wallet, wallet.qr, wallet.paymentUrl]), [['PEIGO', null, 'https://peigo.app/p/1']]);
});

test('la API del panel y la de la tienda exponen el enlace y el QR opcional', () => {
    const admin = read('src/plugins/multivendor/api/admin.graphql.ts');
    assert.match(admin, /type SellerDigitalWallet \{\s*wallet: String!\s*name: String!\s*qr: Asset\s*paymentUrl: String\s*\}/);
    assert.match(admin, /input SellerDigitalWalletInput \{\s*wallet: String!\s*qrAssetId: ID\s*"[^"]*"\s*paymentUrl: String\s*\}/);
    assert.match(read('src/plugins/marketplace/marketplace.plugin.ts'), /type SellerPaymentWallet \{ wallet: String! name: String! qr: Asset paymentUrl: String \}/);
    const dashboard = read('src/plugins/multivendor/dashboard/digital-wallets.tsx');
    assert.match(dashboard, /import \{ PAYMENT_URL_MAX_LENGTH, safePaymentUrl \} from '\.\.\/digital-wallets';/);
    assert.match(dashboard, /currentSellerDigitalWallets \{ wallet name qr \{ id preview \} paymentUrl \}/);
    assert.match(dashboard, /\{ wallet, qrAssetId: draft\.qr\?\.id \?\? null, paymentUrl: draft\.url\.trim\(\) \|\| null \}/);
    assert.match(read('tsconfig.dashboard.json'), /"src\/plugins\/multivendor\/digital-wallets\.ts"/);
});
