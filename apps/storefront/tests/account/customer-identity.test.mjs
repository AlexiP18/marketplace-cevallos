import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const load = async url => {
    const code = ts.transpileModule(readFileSync(url, 'utf8'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
    return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
};
const store = await load(new URL('../../src/lib/ecuador-id.ts', import.meta.url));
const server = await load(new URL('../../../server/src/plugins/shared/ecuador-id.ts', import.meta.url));
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la tienda valida la cédula o el RUC igual que el servidor (ECOMM-82)', () => {
    const samples = ['1710034065', '17-1003406-5', '1710034065001', '1790011674001', '1760001550001', '0990005737001', '3010034068',
        '1710034064', '2510034065', '0010034065', '1770034065', '1780034065001', '1710034065000', '1760001550000', '171003406', '17100340AB', ''];
    for (const value of samples) assert.deepEqual(store.validateEcuadorId(value), server.validateEcuadorId(value), value);
    assert.equal(store.formatEcuadorId('17-1003406-5 abc 0012'), '1710034065001');
    assert.equal(store.ecuadorIdErrorCode(''), null, 'vacío: opcional');
    assert.equal(store.ecuadorIdErrorCode('1710034064'), 'verifier');
});

test('el registro exige el celular y ofrece la cédula o el RUC opcional', () => {
    const form = read('features/authentication/routes/register/registration-form.tsx');
    assert.match(form, /phoneNumber: z\.string\(\)\.min\(1, errors\('phoneRequired'\)\)/);
    assert.match(form, /name="identificacion"/);
    assert.match(form, /field\.onChange\(formatEcuadorId\(event\.target\.value\)\)/);
    assert.match(form, /errors\(`ecuadorId\.\$\{code\}`\)/);
    const action = read('features/authentication/routes/register/actions.ts');
    assert.match(action, /if \(!phoneNumber\) \{\s*return \{error: t\('phoneRequired'\)\};/);
    assert.match(action, /customFields: \{identificacion: id\.value\}/);
});

test('«Mi cuenta» edita el celular obligatorio y la cédula o el RUC', () => {
    const form = read('features/account/routes/profile/edit-profile-form.tsx');
    assert.match(form, /name="phoneNumber"[\s\S]*required/);
    assert.match(form, /name="identificacion"/);
    const action = read('features/account/routes/profile/actions.ts');
    assert.match(action, /updateCustomer\(input: \$input\) \{ id firstName lastName phoneNumber customFields \{ identificacion \} \}/);
    assert.match(action, /customFields: \{identificacion: id\?\.valid \? id\.value : ''\}/);
    assert.match(read('features/account/routes/profile/page.tsx'), /<EditProfileForm customer=\{customer\} contact=\{contact\} locked=\{locked\} \/>/);
});

test('Mayorista B2B solo cotiza por WhatsApp: sin curvas al carrito ni cédula para comprar (ECOMM-91)', () => {
    const actions = read('features/catalog/actions.ts');
    assert.doesNotMatch(actions, /addWholesaleItemsToOrder|requiresIdentification/);
    assert.match(actions, /mutation AddCatalogItems\(\$inputs:\[AddItemInput!\]!\)\{addItemsToOrder\(inputs:\$inputs\)/);
    const card = read('features/catalog/components/product-card.tsx');
    assert.match(card, /await addCatalogItems\(\[\{ productVariantId: variant\.id, quantity: 1 \}\]\)/, 'solo el par al detal');
    assert.doesNotMatch(card, /IdentificationPrompt|addCurve|setAskIdentification/);
    assert.match(card, /t\(mode === "b2b" \? "wholesaleQuoteOnly" : "reservationHelp"\)/);
    assert.match(card, /t\(valid \? "curveReadyToQuote" : "curveQuoteHint"\)/);
    assert.match(read('features/seller/workshops/product-whatsapp.tsx'), /t\(quoting \? 'quoteWhatsapp' : 'askWhatsapp'\)/);
    assert.match(read('features/account/identity.ts'), /^'use server';/, 'la cédula sigue editable en Mi cuenta');
});

test('los mensajes nuevos existen en los tres idiomas', () => {
    for (const locale of ['es', 'en', 'de']) {
        const platform = JSON.parse(read(`platform/i18n/messages/${locale}.json`));
        assert.deepEqual(Object.keys(platform.Errors.ecuadorId).sort(), ['establishment', 'format', 'province', 'thirdDigit', 'verifier'], locale);
        assert.ok(platform.Errors.phoneRequired && platform.Common.ecuadorIdPlaceholder, locale);
        const auth = JSON.parse(read(`features/authentication/messages/${locale}.json`)).Auth;
        assert.ok(auth.identificationLabel && auth.identificationHint && auth.phoneNumberLabel, locale);
        assert.doesNotMatch(auth.phoneNumberLabel, /opcional|optional/i, locale);
        const account = JSON.parse(read(`features/account/messages/${locale}.json`)).Account;
        assert.ok(account.phoneNumber && account.identification && account.identificationHint && account.phoneNumberValidation, locale);
        const catalog = JSON.parse(read(`features/catalog/messages/${locale}.json`)).Catalog;
        for (const key of ['wholesaleQuoteOnly', 'curveReadyToQuote', 'curveQuoteHint']) assert.ok(catalog[key], `${locale}.${key}`);
        for (const key of ['identificationTitle', 'identificationBody', 'identificationLabel', 'identificationSave', 'identificationSaving']) assert.ok(catalog[key], `${locale}.${key} (ECOMM-93: para cotizar)`);
        assert.match(`${auth.identificationHint} ${account.identificationHint}`, /cotizar|quote|Anfrage/i, `${locale}: la cédula es necesaria para cotizar al por mayor (ECOMM-93)`);
        const workshops = JSON.parse(read(`features/seller/messages/${locale}.json`)).Workshops;
        for (const key of ['quoteWhatsapp', 'quoteWhatsappLabel', 'productAskTitle', 'productAskBody']) assert.ok(workshops[key], `${locale}.${key}`);
    }
});
