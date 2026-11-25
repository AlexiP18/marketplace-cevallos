import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-122: provincia y a su lado la ciudad de esa provincia; el país queda fijo en Ecuador', () => {
    const form = read('features/checkout/routes/steps/address-form.tsx');
    assert.ok(form.indexOf('htmlFor="province"') < form.indexOf('htmlFor="city"'), 'primero provincia, luego ciudad');
    assert.match(form, /onChange: \(\) => setValue\('city', '', \{shouldValidate: false\}\)/, 'al cambiar de provincia se limpia la ciudad');
    assert.match(form, /provinces\.find\(item => item\.name === province\)\?\.cities \?\? \[\]/);
    assert.match(form, /value=\{countryName\} readOnly/);
    assert.match(form, /export const ECUADOR = 'EC'/);
    assert.match(form, /<input type="hidden" \{\.\.\.register\('countryCode'\)\}\/>/);
});

test('ECOMM-122: el modal de dirección tiene cabecera y pie fijos, y es uno solo para la primera y las siguientes', () => {
    const form = read('features/checkout/routes/steps/address-form.tsx');
    const header = form.slice(form.indexOf('<header'), form.indexOf('</header>'));
    assert.match(header, /<MapPinHouse/);
    assert.match(header, /<DialogTitle/);
    assert.match(header, /<DialogClose/);
    const footer = form.slice(form.indexOf('<footer'), form.indexOf('</footer>'));
    assert.match(footer, /addressFormHint/);
    assert.match(footer, /type="submit"/);
    const step = read('features/checkout/routes/steps/shipping-address-step.tsx');
    assert.equal(step.match(/<AddressDialog/g)?.length, 1);
    assert.doesNotMatch(step, /CountrySelect/);
    assert.match(step, /countryCode: ECUADOR/);
});

test('ECOMM-122: las provincias llegan de Vendure al checkout', () => {
    assert.match(read('features/checkout/countries.ts'), /ecuadorProvinces \{ code name cities \}/);
    const countries = read('features/checkout/countries.ts');
    const cached = countries.slice(countries.indexOf('async function loadEcuadorProvincesCached'), countries.indexOf('export async function getEcuadorProvincesCached'));
    assert.doesNotMatch(cached, /catch/, 'un fallo no se guarda en la caché');
    assert.match(cached, /if \(!provinces\.length\) throw new Error/);
    assert.match(read('features/checkout/routes/page.tsx'), /getEcuadorProvincesCached\(locale\)/);
    assert.match(read('features/checkout/routes/page.tsx'), /provinces=\{provinces\}/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/checkout/messages/${locale}.json`)).Checkout;
        for (const key of ['provinceLabel', 'provinceRequired', 'selectProvince', 'selectCity', 'selectProvinceFirst', 'postalCodeOptional', 'countryLocked', 'addressFormHint']) assert.ok(messages[key], `${locale}: ${key}`);
    }
});
