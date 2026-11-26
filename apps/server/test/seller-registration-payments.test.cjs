const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');
const { PaymentModalitiesResolver } = require('../src/plugins/multivendor/api/payment-modalities.resolver');
const { declaredWallets } = require('../src/plugins/multivendor/digital-wallets');
const { hasPaymentModality } = require('../src/plugins/multivendor/types');

const service = (institutions = []) => {
    const calls = [];
    const connection = { getRepository: () => ({ find: async options => { calls.push(options); return institutions; } }) };
    const instance = new SellerRegistrationService(connection, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {});
    return { instance, calls };
};

test('la institución debe ser activa; se compara sin mayúsculas ni espacios de relleno y se guarda el nombre del catálogo (ECOMM-95)', async () => {
    const raw = 'ASOCIACION MUTUALISTA DE AHORRO Y CREDITO PARA LA VIVIENDA AMBATO                       MUTUALISTA';
    const { instance, calls } = service([{ id: 1, name: raw }, { id: 2, name: 'BANCO PICHINCHA C.A.' }]);
    assert.equal(await instance.resolveActiveInstitutionName({}, 'banco pichincha c.a.'), 'BANCO PICHINCHA C.A.');
    assert.equal(await instance.resolveActiveInstitutionName({}, 'ASOCIACION MUTUALISTA DE AHORRO Y CREDITO PARA LA VIVIENDA AMBATO MUTUALISTA'), raw);
    assert.deepEqual(calls[0].where, { active: true }, 'solo instituciones activas');
    await assert.rejects(instance.resolveActiveInstitutionName({}, 'Banco Pichincha'), /institución financiera activa de la lista/);
    await assert.rejects(instance.resolveActiveInstitutionName({}, '   '), /institución financiera activa de la lista/);
});

test('las billeteras declaradas cuentan como modalidad, sin repetidas y solo de la lista', () => {
    const { instance } = service();
    assert.deepEqual(instance.normalizePaymentModalities({ paypal: false, transferenciaBancaria: false, pagoEnLocal: false, billeterasDigitales: ['PEIGO', 'DEUNA', 'PEIGO'] }),
        { paypal: false, transferenciaBancaria: false, pagoEnLocal: false, billeterasDigitales: ['DEUNA', 'PEIGO'] });
    assert.deepEqual(instance.normalizePaymentModalities({ paypal: false, transferenciaBancaria: true, pagoEnLocal: false }).billeterasDigitales, [], 'sin la clave → lista vacía');
    assert.throws(() => instance.normalizePaymentModalities({ paypal: false, transferenciaBancaria: false, pagoEnLocal: false, billeterasDigitales: [] }), /al menos una modalidad/);
    assert.throws(() => instance.normalizePaymentModalities({ paypal: false, transferenciaBancaria: true, pagoEnLocal: false, billeterasDigitales: ['PAYPHONE'] }), /DeUna o Peigo/);
    assert.equal(hasPaymentModality({ billeterasDigitales: ['DEUNA'] }), true);
    assert.equal(hasPaymentModality({ paypal: false, billeterasDigitales: [] }), false, 'una lista vacía no cuenta');
    assert.deepEqual(new PaymentModalitiesResolver().billeterasDigitales({ paypal: true, transferenciaBancaria: true, pagoEnLocal: false }), [], 'perfiles anteriores');
    assert.deepEqual(declaredWallets(['PEIGO', 'x', 'DEUNA']), ['DEUNA', 'PEIGO']);
});

test('las redes se guardan como enlace completo aunque se escriba «@usuario» o sin https', () => {
    const { instance } = service();
    const links = { instagram: '@calzados.andes', facebook: 'facebook.com/calzados', tiktok: '@calzados', website: 'calzados.ec', whatsapp: '096 264 6958', googleMaps: '' };
    instance.normalizeSocialLinks(links);
    assert.deepEqual(links, { instagram: 'https://www.instagram.com/calzados.andes', facebook: 'https://facebook.com/calzados', tiktok: 'https://www.tiktok.com/@calzados', website: 'https://calzados.ec/', whatsapp: '096 264 6958', googleMaps: '' });
    assert.throws(() => instance.normalizeSocialLinks({ instagram: 'https://facebook.com/x' }), /Instagram debe ser de instagram\.com/);
    assert.throws(() => instance.normalizeSocialLinks({ tiktok: '@a b' }), /usuario de TikTok/);
    assert.throws(() => instance.normalizeSocialLinks({ googleMaps: 'https://evil.com' }), /Google Maps/);
    assert.doesNotThrow(() => instance.normalizeSocialLinks(undefined));
});

test('el registro y la edición usan las mismas reglas de institución, modalidades y redes', () => {
    const registration = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/services/seller-registration.service.ts'), 'utf8');
    assert.match(registration, /input\.paymentModalities = this\.normalizePaymentModalities\(input\.paymentModalities\);/);
    assert.match(registration, /input\.primaryBankAccount\.bankName = await this\.resolveActiveInstitutionName\(ctx, input\.primaryBankAccount\.bankName\);/);
    assert.match(registration, /input\.secondaryBankAccount\.bankName = await this\.resolveActiveInstitutionName\(ctx, input\.secondaryBankAccount\.bankName\);/);
    const profile = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/services/seller-profile.service.ts'), 'utf8');
    assert.match(profile, /this\.registration\.normalizeSocialLinks\(input\.business\.socialLinks\)/);
    assert.match(profile, /this\.registration\.normalizePaymentModalities\(\{ \.\.\.profile\.paymentModalities, \.\.\.input\.paymentModalities \}/);
    assert.match(profile, /account\.bankName = await this\.registration\.resolveActiveInstitutionName\(ctx, account\.bankName\)/);
    const schema = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/api/common.graphql.ts'), 'utf8');
    assert.match(schema, /billeterasDigitales: \[String!\]!/);
    assert.match(schema, /input PaymentModalitiesInput \{[^}]*billeterasDigitales: \[String!\]\n/);
});
