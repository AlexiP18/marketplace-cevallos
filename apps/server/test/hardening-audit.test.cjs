const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { isWalletLinkHost } = require('../src/plugins/multivendor/digital-wallets');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const { spawnSync } = require('node:child_process');
require('reflect-metadata');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { SellerProfile } = require('../src/plugins/multivendor/entities/seller-profile.entity');

/** Servicio con el perfil del canal 3 y las billeteras ya guardadas (como en digital-wallets.test.cjs). */
function walletService(wallets = []) {
    const profile = { id: 7, channel: { id: 3 }, digitalWallets: wallets };
    const saved = [];
    const connection = { getRepository: (_ctx, entity) => entity === SellerProfile
        ? { findOne: async () => profile, save: async value => { saved.push(JSON.parse(JSON.stringify(value.digitalWallets))); return value; } }
        : { findOne: async () => null, findByIds: async () => [] } };
    return { service: new SellerProfileService(connection, {}, {}, {}, {}, {}, {}, {}), saved };
}
const ctx = { channelId: 3, userHasAllPermissions: permissions => permissions.includes('UpdateSeller') };

test('S11: un enlace nuevo o cambiado fuera del dominio de la billetera se rechaza; uno ya guardado se conserva', async () => {
    assert.equal(isWalletLinkHost('DEUNA', 'https://pagar.deuna.app/abc'), true);
    assert.equal(isWalletLinkHost('DEUNA', 'https://deuna.app.phishing.com/abc'), false);
    assert.equal(isWalletLinkHost('PEIGO', 'https://pagar.deuna.app/abc'), false, 'cada billetera con sus dominios');

    const fresh = walletService();
    await assert.rejects(fresh.service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', paymentUrl: 'https://deuna.app.phishing.com/abc' }]), /DeUna debe ser de deuna\.app/);
    await fresh.service.setCurrentDigitalWallets(ctx, [{ wallet: 'DEUNA', paymentUrl: 'https://pagar.deuna.app/abc' }]);
    assert.deepEqual(fresh.saved.at(-1), [{ wallet: 'DEUNA', qrAssetId: null, paymentUrl: 'https://pagar.deuna.app/abc' }]);

    const legacy = walletService([{ wallet: 'PEIGO', qrAssetId: null, paymentUrl: 'https://cobros.otro-dominio.ec/p/1' }]);
    await legacy.service.setCurrentDigitalWallets(ctx, [{ wallet: 'PEIGO', paymentUrl: 'https://cobros.otro-dominio.ec/p/1' }, { wallet: 'DEUNA', paymentUrl: 'https://pagar.deuna.app/x' }]);
    assert.equal(legacy.saved.at(-1)[0].paymentUrl, 'https://cobros.otro-dominio.ec/p/1', 'el enlace anterior sin cambios se conserva');
    await assert.rejects(legacy.service.setCurrentDigitalWallets(ctx, [{ wallet: 'PEIGO', paymentUrl: 'https://cobros.otro-dominio.ec/p/2' }]), /Peigo debe ser de peigo\.com\.ec/, 'un enlace cambiado se valida');
});

/** Carga la configuración real en otro proceso, con las variables indicadas. */
function loadConfig(env) {
    const script = "require('ts-node').register({ transpileOnly: true, project: 'tsconfig.json' }); require('./src/vendure-config'); console.log('ok');";
    // Revisión de la MR: `vendure-config` carga `.env` con dotenv, que no pisa variables ya definidas. Se fijan aquí
    // (vacías si no aplican) para que el resultado no dependa del `.env` de quien corre la prueba.
    const fixed = { PUBLIC_API_ORIGIN: '', APP_ENV: '', CORS_ORIGINS: '', SUPERADMIN_PASSWORD: '', REDIS_PASSWORD: '' };
    return spawnSync(process.execPath, ['-e', script], { cwd: path.join(__dirname, '..'), env: { PATH: process.env.PATH, HOME: process.env.HOME, JWT_SECRET: 'x'.repeat(48), ...fixed, ...env }, encoding: 'utf8', timeout: 60_000 });
}

test('S10: el modo de desarrollo no arranca con un origen público y la URL inválida se nombra', () => {
    const publicOrigin = loadConfig({ APP_ENV: 'dev', PUBLIC_API_ORIGIN: 'https://marketplace-cevallos.com' });
    assert.notEqual(publicOrigin.status, 0);
    assert.match(publicOrigin.stderr, /APP_ENV=dev no se permite con un PUBLIC_API_ORIGIN público/);
    const invalid = loadConfig({ APP_ENV: 'dev', PUBLIC_API_ORIGIN: 'no-es-una-url' });
    assert.match(invalid.stderr, /PUBLIC_API_ORIGIN no es una URL válida/);
    const local = loadConfig({ APP_ENV: 'dev' });
    assert.equal(local.status, 0, local.stderr);
    assert.match(local.stdout, /ok/);
});

test('S13 y A3: GraphiQL solo en desarrollo y Dockerfile documentado', () => {
    assert.match(read('src/vendure-config.ts'), /\.\.\.\(IS_DEV \? \[GraphiqlPlugin\.init\(\)\] : \[\]\)/);
    assert.match(read('Dockerfile'), /esta imagen corre el Worker/);
    assert.match(read('.env.example'), /^# PUBLIC_API_ORIGIN=https:\/\/api\.example\.com$/m);
});
