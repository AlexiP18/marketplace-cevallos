import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {serverErrorField, FIELD_LABEL_KEYS} from '../../src/features/seller/registration/form-errors.ts';
import {safeGoogleMapsUrl} from '../../src/features/seller/workshops/google-maps.ts';

const root = path.join(import.meta.dirname, '..', '..', 'src');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('ECOMM-195: el paso 1 pide el enlace de Google Maps del local dentro de la dirección, y es opcional', () => {
    const step = read('features/seller/registration/steps/business-step.tsx');
    const address = step.slice(step.indexOf('t("addressLabel")'), step.indexOf('name="businessContactPhone"'));
    assert.match(address, /name="addressMaps"/, 'dentro del bloque de la dirección');
    assert.match(address, /<Input type="url" inputMode="url"/);
    const schema = read('features/seller/registration/schema.ts');
    assert.match(schema, /addressMaps: z\s*\.string\(\)\s*\.trim\(\)\s*\.max\(500\)\s*\.optional\(\)\s*\.refine\(\(value\) => !value \|\| safeGoogleMapsUrl\(value\) !== null, \{ message: t\('vAddressMaps'\) \}\)/);
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /'addressCross', 'addressMaps', 'businessContactPhone'/, 'pertenece al paso 1');
    assert.match(form, /googleMaps: data\.addressMaps\?\.trim\(\) \|\| undefined,/, 'se envía en socialLinks.googleMaps');
    for (const lang of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/seller/messages/${lang}.json`));
        const section = Object.values(messages).find(value => value && typeof value === 'object' && 'addressMapsLabel' in value) ?? messages;
        for (const key of ['addressMapsLabel', 'addressMapsPlaceholder', 'addressMapsHelp', 'vAddressMaps']) assert.ok(section[key], `${lang}: ${key}`);
    }
});

test('ECOMM-195: valida como el servidor y el error del servidor marca el campo', () => {
    assert.equal(safeGoogleMapsUrl('https://maps.app.goo.gl/AbC123'), 'https://maps.app.goo.gl/AbC123');
    assert.equal(safeGoogleMapsUrl('http://maps.app.goo.gl/AbC123'), null, 'solo https');
    assert.equal(safeGoogleMapsUrl('https://example.com/maps'), null);
    assert.equal(serverErrorField('El enlace de Google Maps debe ser https y de Google Maps.', {}), 'addressMaps');
    assert.equal(FIELD_LABEL_KEYS.addressMaps, 'addressMapsLabel');
});
