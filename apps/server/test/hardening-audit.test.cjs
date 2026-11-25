const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { isWalletLinkHost } = require('../src/plugins/multivendor/digital-wallets');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('S11: el enlace de cobro nuevo debe ser del dominio de la billetera', () => {
    assert.equal(isWalletLinkHost('DEUNA', 'https://pagar.deuna.app/abc'), true);
    assert.equal(isWalletLinkHost('PEIGO', 'https://peigo.com.ec/cobro/1'), true);
    assert.equal(isWalletLinkHost('DEUNA', 'https://deuna.app.phishing.com/abc'), false);
    assert.equal(isWalletLinkHost('PEIGO', 'https://pagar.deuna.app/abc'), false, 'cada billetera con sus dominios');
    const service = read('src/plugins/multivendor/services/seller-profile.service.ts');
    assert.match(service, /if \(paymentUrl && paymentUrl !== previousUrl && !isWalletLinkHost\(wallet\.code, paymentUrl\)\)/);
});

test('S10, S13 y A3: sin modo de desarrollo con origen público, GraphiQL solo en desarrollo y Dockerfile documentado', () => {
    const config = read('src/vendure-config.ts');
    assert.match(config, /if \(IS_DEV && configuredPublicOrigin\?\.protocol === 'https:' && !\['localhost', '127\.0\.0\.1'\]\.includes\(configuredPublicOrigin\.hostname\)\)/);
    assert.match(config, /\.\.\.\(IS_DEV \? \[GraphiqlPlugin\.init\(\)\] : \[\]\)/);
    assert.match(read('Dockerfile'), /esta imagen corre el Worker/);
});
