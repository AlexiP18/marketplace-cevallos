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
// ECOMM-95: el esquema también usa la cédula/RUC compartida y la vista previa de redes sociales.
for (const [name, file] of [['ecuador-mobile', path.join(root, 'src/lib/ecuador-mobile.ts')], ['ecuador-id', path.join(root, 'src/lib/ecuador-id.ts')], ['ruc', path.join(registration, 'ruc.ts')], ['social-links', path.join(registration, 'social-links.ts')], ['institution-search', path.join(registration, 'institution-search.ts')], ['google-maps', path.join(root, 'src/features/seller/workshops/google-maps.ts')], ['schema', path.join(registration, 'schema.ts')]]) {
    const source = readFileSync(file, 'utf8');
    const {outputText} = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}});
    writeFileSync(path.join(output, `${name}.mjs`), outputText.replace("'./ruc'", "'./ruc.mjs'").replace("'./social-links'", "'./social-links.mjs'").replace("'@/lib/ecuador-mobile'", "'./ecuador-mobile.mjs'").replace("'@/lib/ecuador-id'", "'./ecuador-id.mjs'").replace("'../workshops/google-maps'", "'./google-maps.mjs'"));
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
    businessName: 'Calzados Andes', slug: 'calzados-andes', addressMain: 'Av. Cevallos', addressNumber: '12-45', addressCross: 'Montalvo', businessContactPhone: '096 264 6958', socialWhatsapp: '',
    obligadoContabilidad: false, ruc: NATURAL, taxContactPhone: '096 264 6958', regimenSri: 'GENERAL',
    firstName: 'Ana', lastName: 'Lopez', emailAddress: 'ana@taller.ec', password: 'clave-segura', confirmPassword: 'clave-segura', adminContactPhone: '096 264 6958',
    paypal: false, transferenciaBancaria: true, pagoEnLocal: false, billeterasDigitales: [],
    primaryBankName: 'BANCO PICHINCHA C.A.', primaryAccountType: 'AHORROS', primaryAccountNumber: '2201928374', primaryAccountHolderName: 'Ana Lopez', primaryAccountHolderId: NATURAL.slice(0, 10),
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
    const files = ['seller-registration-form.tsx', 'pending-approval-card.tsx', 'registration-page.tsx', 'registration/institution-combobox.tsx', ...['business', 'tax', 'admin', 'payments'].map(step => `registration/steps/${step}-step.tsx`)];
    const keys = new Set();
    for (const file of files) {
        const source = readFileSync(path.join(root, 'src/features/seller', file), 'utf8');
        for (const [, key] of source.matchAll(/\bt(?:\.rich)?\(\s*['"]([A-Za-z0-9_]+)['"]/g)) keys.add(key);
    }
    assert.ok(keys.size > 80, `se esperaban más de 80 claves y hay ${keys.size}`);
    for (const locale of locales) for (const key of keys) assert.ok(key in messages[locale], `${locale}: falta ${key}`);
});

const {normalizeSocialLink} = await import(path.join(output, 'social-links.mjs'));
const {filterInstitution} = await import(path.join(output, 'institution-search.mjs'));
const serverSocial = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(readFileSync(path.join(root, '../server/src/plugins/multivendor/social-links.ts'), 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);

test('las redes aceptan «@usuario» o el enlace con o sin https y guardan el enlace completo (ECOMM-95)', () => {
    const cases = [
        ['instagram', '@calzados.andes', 'https://www.instagram.com/calzados.andes'],
        ['instagram', 'calzados_andes', 'https://www.instagram.com/calzados_andes'],
        ['instagram', 'instagram.com/calzados', 'https://instagram.com/calzados'],
        ['instagram', 'https://www.instagram.com/jorgihno_pp/', 'https://www.instagram.com/jorgihno_pp/'],
        ['facebook', 'facebook.com/tutienda', 'https://facebook.com/tutienda'],
        ['facebook', 'tutienda', 'https://www.facebook.com/tutienda'],
        ['facebook', 'https://www.facebook.com/profile.php?id=100087330354140', 'https://www.facebook.com/profile.php?id=100087330354140'],
        ['tiktok', '@alexis.pealoza4', 'https://www.tiktok.com/@alexis.pealoza4'],
        ['tiktok', 'tiktok.com/@tienda', 'https://tiktok.com/@tienda'],
        ['website', 'tutienda.ec', 'https://tutienda.ec/'],
        ['website', 'http://tutienda.ec/catalogo', 'http://tutienda.ec/catalogo'],
        ['instagram', '   ', ''],
    ];
    for (const [network, input, expected] of cases) {
        assert.deepEqual(normalizeSocialLink(network, input), {valid: true, value: expected}, `${network} ${input}`);
        assert.deepEqual(serverSocial.normalizeSocialLink(network, input), {valid: true, value: expected}, `servidor ${network} ${input}`);
    }
    const rejected = [
        ['instagram', '@con espacio', 'handle'], ['instagram', '@a/b', 'handle'], ['tiktok', '@x', 'handle'],
        ['instagram', 'facebook.com/tienda', 'host'], ['instagram', 'https://evil.com/instagram.com', 'host'], ['facebook', 'https://fakefacebook.com/x', 'host'],
        ['website', 'javascript:alert(1)', 'website'], ['website', 'localhost', 'website'], ['instagram', 'ftp://instagram.com/x', 'handle'],
    ];
    for (const [network, input, error] of rejected) {
        assert.deepEqual(normalizeSocialLink(network, input), {valid: false, error}, `${network} ${input}`);
        assert.equal(serverSocial.normalizeSocialLink(network, input).valid, false, `servidor ${network} ${input}`);
    }
});

test('el esquema muestra los errores de redes en su campo y con su traducción', () => {
    const errors = data => {
        const result = schema.safeParse(data);
        return result.success ? [] : result.error.issues.map(issue => [issue.path.join('.'), issue.message]);
    };
    assert.deepEqual(errors({...valid, socialInstagram: '@tienda', socialFacebook: 'facebook.com/tienda', socialTiktok: '@tienda.ec'}), []);
    assert.deepEqual(errors({...valid, socialInstagram: 'facebook.com/x'}), [['socialInstagram', 'vSocialHost']]);
    assert.deepEqual(errors({...valid, socialTiktok: '@a b'}), [['socialTiktok', 'vSocialHandle']]);
    assert.deepEqual(errors({...valid, socialWebsite: 'no es un sitio'}), [['socialWebsite', 'vWebsite']]);
    // ECOMM-195: el enlace de Google Maps del local es opcional y solo de Google Maps por https.
    assert.deepEqual(errors({...valid, addressMaps: 'https://maps.app.goo.gl/AbC123'}), []);
    assert.deepEqual(errors({...valid, addressMaps: 'https://example.com/maps'}), [['addressMaps', 'vAddressMaps']]);
    assert.deepEqual(errors({...valid, addressMaps: ''}), []);
    for (const locale of locales) for (const key of ['vSocialHandle', 'vSocialHost', 'vWebsite']) assert.ok(messages[locale][key]?.trim(), `${locale}: falta ${key}`);
    const form = readFileSync(path.join(root, 'src/features/seller/seller-registration-form.tsx'), 'utf8');
    assert.match(form, /1: \['businessName', 'slug', 'addressMain', 'addressNumber', 'addressCross', 'addressMaps', 'businessContactPhone', 'socialWhatsapp', 'socialInstagram', 'socialFacebook', 'socialTiktok', 'socialWebsite'\]/, 'el paso 1 valida la dirección (ECOMM-134) y las redes antes de avanzar');
    assert.match(form, /form\.handleSubmit\(onValid, onInvalid\)\(event\)/, 'al enviar con errores vuelve al paso del error; con todo válido abre los documentos (ECOMM-134)');
    assert.match(form, /<form onSubmit=\{handleFormSubmit\}>/);
    assert.match(form, /if \(currentStep < 4\) \{\s*event\.preventDefault\(\);\s*void nextStep\(\);/, 'Enter antes del paso 4 avanza');
    assert.match(form, /key="next"\s+type="button"/);
    assert.match(form, /key="submit"\s+type="submit"/, 'el botón «Siguiente» no se reutiliza como submit');
});

test('las billeteras DeUna y Peigo cuentan como modalidad de pago', () => {
    assert.deepEqual(issues({...valid, transferenciaBancaria: false, billeterasDigitales: ['DEUNA']}), []);
    assert.deepEqual(issues({...valid, transferenciaBancaria: false, billeterasDigitales: ['PEIGO', 'DEUNA']}), []);
    assert.deepEqual(issues({...valid, transferenciaBancaria: false, billeterasDigitales: []}), ['vPaymentRequired']);
    assert.equal(schema.safeParse({...valid, billeterasDigitales: ['PAYPHONE']}).success, false);
    const form = readFileSync(path.join(root, 'src/features/seller/seller-registration-form.tsx'), 'utf8');
    assert.match(form, /billeterasDigitales: data\.billeterasDigitales/);
});

test('la institución se elige de la lista y la cuenta secundaria exige titular y cédula o RUC', () => {
    assert.deepEqual(issues({...valid, primaryBankName: ''}), ['vBankName']);
    assert.deepEqual(issues({...valid, primaryAccountHolderId: '1234567890'}), ['vHolderId']);
    const errors = data => {
        const result = schema.safeParse(data);
        return result.success ? [] : result.error.issues.map(issue => [issue.path.join('.'), issue.message]);
    };
    assert.deepEqual(errors({...valid, hasSecondaryAccount: true}), [
        ['secondaryBankName', 'vBankName'], ['secondaryAccountNumber', 'vAccountNumber'], ['secondaryAccountHolderName', 'vHolderName'], ['secondaryAccountHolderId', 'vHolderId'],
    ]);
    const secondary = {hasSecondaryAccount: true, secondaryBankName: 'BANCO GUAYAQUIL S.A.', secondaryAccountType: 'CORRIENTE', secondaryAccountNumber: '1109876543', secondaryAccountHolderName: 'Ana Lopez', secondaryAccountHolderId: PRIVATE};
    assert.deepEqual(errors({...valid, ...secondary}), []);
    assert.deepEqual(errors({...valid, ...secondary, secondaryAccountHolderId: '1710034066'}), [['secondaryAccountHolderId', 'vHolderId']]);
    const form = readFileSync(path.join(root, 'src/features/seller/seller-registration-form.tsx'), 'utf8');
    assert.match(form, /secondaryBankAccount: data\.hasSecondaryAccount\n\s+\? \{/, 'la cuenta secundaria marcada siempre se envía');
    assert.doesNotMatch(form, /Banco Pichincha/, 'sin institución prellenada fuera del catálogo');
    const step = readFileSync(path.join(registration, 'steps/payments-step.tsx'), 'utf8');
    assert.match(step, /<AccountFields form=\{form\} prefix="secondary" institutions=\{institutions\} \/>/);
    for (const field of ['BankName', 'AccountNumber', 'AccountHolderName', 'AccountHolderId']) assert.match(step, new RegExp('name=\\{`\\$\\{prefix\\}' + field + '`\\}'));
});

test('el buscador de instituciones ignora tildes y mayúsculas y exige cada palabra', () => {
    const names = ['BANCO DE LA PRODUCCION S.A.', 'BANCO GENERAL RUMIÑAHUI S.A.', 'COOPERATIVA DE AHORRO Y CREDITO AMBATO LTDA', 'BANCO PICHINCHA C.A.'];
    const search = query => names.filter(name => filterInstitution(name, query));
    assert.deepEqual(search('producción'), ['BANCO DE LA PRODUCCION S.A.']);
    assert.deepEqual(search('rumiñahui'), ['BANCO GENERAL RUMIÑAHUI S.A.']);
    assert.deepEqual(search('ruminahui'), ['BANCO GENERAL RUMIÑAHUI S.A.']);
    assert.deepEqual(search('coop ambato'), ['COOPERATIVA DE AHORRO Y CREDITO AMBATO LTDA']);
    assert.deepEqual(search('pichincha'), ['BANCO PICHINCHA C.A.']);
    assert.equal(search('').length, names.length);
});
