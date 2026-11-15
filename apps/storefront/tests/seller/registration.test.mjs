import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import test, {after} from 'node:test';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..', '..');
const registration = path.join(root, 'src/features/seller/registration');
// Los módulos importan entre sí y a zod: se transpilan a un directorio dentro de node_modules para resolver ambos.
const cache = path.join(root, 'node_modules/.cache');
mkdirSync(cache, {recursive: true});
const output = mkdtempSync(path.join(cache, 'seller-registration-'));
after(() => rmSync(output, {recursive: true, force: true}));
// El formato de celular vive en `src/lib/ecuador-mobile.ts`, compartido con el registro de clientes (ECOMM-70).
for (const [name, file] of [['ecuador-mobile', path.join(root, 'src/lib/ecuador-mobile.ts')], ['ruc', path.join(registration, 'ruc.ts')], ['schema', path.join(registration, 'schema.ts')]]) {
    const source = readFileSync(file, 'utf8');
    const {outputText} = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}});
    writeFileSync(path.join(output, `${name}.mjs`), outputText.replace("'./ruc'", "'./ruc.mjs'").replace("'@/lib/ecuador-mobile'", "'./ecuador-mobile.mjs'"));
}
const {validateEcuadorianRuc, formatEcuadorianMobile, slugify} = await import(path.join(output, 'ruc.mjs'));
const {createSellerSchema} = await import(path.join(output, 'schema.mjs'));

const check10 = base9 => {
    let sum = 0;
    [2, 1, 2, 1, 2, 1, 2, 1, 2].forEach((coefficient, index) => {
        let product = Number(base9[index]) * coefficient;
        if (product >= 10) product -= 9;
        sum += product;
    });
    return (10 - (sum % 10)) % 10;
};
const check11 = (digits, coefficients) => {
    const remainder = coefficients.reduce((total, coefficient, index) => total + Number(digits[index]) * coefficient, 0) % 11;
    return remainder === 0 ? 0 : 11 - remainder;
};
// Mismo vector que usa la prueba del backend (test/seller-registration.test.cjs).
const NATURAL = `171003406${check10('171003406')}001`;
const PRIVATE_BASE = '179001234';
const PRIVATE = `${PRIVATE_BASE}${check11(PRIVATE_BASE, [4, 3, 2, 7, 6, 5, 4, 3, 2])}001`;
const PUBLIC_BASE = '1760001';
const PUBLIC_8 = `${PUBLIC_BASE}0`;
const PUBLIC = `${PUBLIC_8.slice(0, 8)}${check11(PUBLIC_8, [3, 2, 7, 6, 5, 4, 3, 2])}0001`;

test('acepta RUC de persona natural, sociedad pública y privada con su dígito verificador', () => {
    assert.deepEqual(validateEcuadorianRuc(NATURAL), {valid: true, type: 'natural'});
    assert.deepEqual(validateEcuadorianRuc(` ${NATURAL} `), {valid: true, type: 'natural'});
    assert.deepEqual(validateEcuadorianRuc(PRIVATE), {valid: true, type: 'private'});
    assert.deepEqual(validateEcuadorianRuc(PUBLIC), {valid: true, type: 'public'});
});

test('rechaza RUC con un código de error traducible', () => {
    const wrong = value => (Number(value) + 1) % 10;
    const cases = [
        ['', 'required'],
        ['123', 'length'],
        ['17100340650011', 'length'],
        ['abcdefghijklm', 'length'],
        ['9910034065001', 'province'],
        ['0010034065001', 'province'],
        [`171003406${check10('171003406')}000`, 'establishment'],
        [`171003406${wrong(check10('171003406'))}001`, 'naturalVerifier'],
        ['1770034065001', 'thirdDigit'],
        [`${PRIVATE.slice(0, 9)}${wrong(PRIVATE[9])}001`, 'privateVerifier'],
        [`${PUBLIC.slice(0, 8)}${wrong(PUBLIC[8])}0001`, 'publicVerifier'],
        [`${PUBLIC.slice(0, 9)}0000`, 'establishmentPublic'],
        [`${PRIVATE.slice(0, 10)}000`, 'establishment'],
    ];
    for (const [ruc, error] of cases) assert.deepEqual(validateEcuadorianRuc(ruc), {valid: false, error}, `${ruc} → ${error}`);
});

test('el formato del celular y el slug se normalizan', () => {
    assert.equal(formatEcuadorianMobile(''), '');
    assert.equal(formatEcuadorianMobile('0962'), '096 2');
    assert.equal(formatEcuadorianMobile('096264'), '096 264');
    assert.equal(formatEcuadorianMobile('0962646958999'), '096 264 6958');
    assert.equal(formatEcuadorianMobile('abc096-264 6958'), '096 264 6958');
    assert.equal(slugify('Calzados Artesanales Los Andes'), 'calzados-artesanales-los-andes');
    assert.equal(slugify('  Ñandú & Cía.  '), 'nandu-cia');
});

const valid = {
    businessName: 'Calzados Andes', slug: 'calzados-andes', address: 'Av. Cevallos 12-45', businessContactPhone: '096 264 6958', socialWhatsapp: '',
    obligadoContabilidad: false, ruc: NATURAL, taxContactPhone: '096 264 6958', regimenSri: 'GENERAL',
    firstName: 'Ana', lastName: 'Lopez', emailAddress: 'ana@taller.ec', password: 'clave-segura', confirmPassword: 'clave-segura', adminContactPhone: '096 264 6958',
    paypal: false, transferenciaBancaria: true, pagoEnLocal: false,
    primaryBankName: 'Banco Pichincha', primaryAccountType: 'AHORROS', primaryAccountNumber: '2201928374', primaryAccountHolderName: 'Ana Lopez', primaryAccountHolderId: NATURAL.slice(0, 10),
    hasSecondaryAccount: false,
};
const schema = createSellerSchema(key => key);
const issues = data => {
    const result = schema.safeParse(data);
    return result.success ? [] : result.error.issues.map(issue => issue.message);
};

test('el esquema acepta un registro válido y devuelve las claves de traducción de cada error', () => {
    assert.deepEqual(issues(valid), []);
    assert.deepEqual(issues({...valid, businessContactPhone: '0962646958'}), ['vBusinessPhone']);
    assert.deepEqual(issues({...valid, slug: 'Con Espacios'}), ['vSlugFormat']);
    assert.deepEqual(issues({...valid, socialWhatsapp: '123'}), ['vWhatsapp']);
    assert.deepEqual(issues({...valid, ruc: `171003406${(check10('171003406') + 1) % 10}001`}), ['vRucInvalid']);
    assert.deepEqual(issues({...valid, ruc: '123'}).slice(0, 1), ['vRucLength']);
    assert.deepEqual(issues({...valid, confirmPassword: 'otra-clave-1'}), ['vPasswordsMismatch']);
    assert.deepEqual(issues({...valid, transferenciaBancaria: false}), ['vPaymentRequired']);
    assert.deepEqual(issues({...valid, emailAddress: 'sin-arroba'}), ['vEmail']);
});

const locales = ['es', 'en', 'de'];
const messages = Object.fromEntries(locales.map(locale => [locale, JSON.parse(readFileSync(path.join(root, `src/features/seller/messages/${locale}.json`), 'utf8')).SellerRegistration]));

test('cada código de error, tipo de RUC y mensaje del esquema tiene traducción en es, en y de', () => {
    const errors = ['required', 'length', 'province', 'establishment', 'establishmentPublic', 'naturalVerifier', 'publicVerifier', 'privateVerifier', 'thirdDigit'];
    const types = ['natural', 'public', 'private'];
    const schemaKeys = new Set();
    createSellerSchema(key => { schemaKeys.add(key); return key; });
    const required = [...errors.map(code => `rucError_${code}`), ...types.map(type => `rucType_${type}`), ...schemaKeys];
    for (const locale of locales) for (const key of required) {
        assert.equal(typeof messages[locale][key], 'string', `${locale}: falta ${key}`);
        assert.ok(messages[locale][key].trim(), `${locale}: ${key} está vacío`);
    }
});

test('los componentes del registro solo usan claves definidas en los tres idiomas', () => {
    const files = ['seller-registration-form.tsx', 'pending-approval-card.tsx', 'registration-page.tsx', ...['business', 'tax', 'admin', 'payments'].map(step => `registration/steps/${step}-step.tsx`)];
    const keys = new Set();
    for (const file of files) {
        const source = readFileSync(path.join(root, 'src/features/seller', file), 'utf8');
        for (const [, key] of source.matchAll(/\bt(?:\.rich)?\(\s*['"]([A-Za-z0-9_]+)['"]/g)) keys.add(key);
    }
    assert.ok(keys.size > 80, `se esperaban más de 80 claves y hay ${keys.size}`);
    for (const locale of locales) for (const key of keys) assert.ok(key in messages[locale], `${locale}: falta ${key}`);
});
