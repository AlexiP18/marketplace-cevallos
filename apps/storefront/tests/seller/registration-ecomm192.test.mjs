import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {followBusinessName, slugFromName} from '../../src/features/seller/registration/slug.ts';
import {clock, orderedErrors, plainLabel, rateLimitWait, serverErrorField, stepOfField} from '../../src/features/seller/registration/form-errors.ts';

const root = path.join(import.meta.dirname, '..', '..', 'src');
const read = file => readFileSync(path.join(root, file), 'utf8');
const STEP_FIELDS = {
    1: ['businessName', 'slug', 'addressMain', 'addressNumber', 'addressCross', 'businessContactPhone', 'socialWhatsapp', 'socialInstagram', 'socialFacebook', 'socialTiktok', 'socialWebsite'],
    2: ['ruc', 'taxContactPhone', 'regimenSri'],
    3: ['firstName', 'lastName', 'emailAddress', 'password', 'confirmPassword', 'adminContactPhone'],
};

/** Escribe el nombre letra por letra, como en el campo, y devuelve el identificador final. */
const type = (steps, slug = '') => {
    let name = '';
    for (const next of steps) {
        slug = followBusinessName(name, next, slug);
        name = next;
    }
    return slug;
};

test('ECOMM-192: el identificador sigue al nombre al escribirlo, editarlo en medio, pegarlo o borrarlo', () => {
    assert.equal(slugFromName('  Calzados Los Ándes & Cía. '), 'calzados-los-andes-cia');
    assert.equal(slugFromName('a'.repeat(59) + ' b'), 'a'.repeat(59), 'sin guion final al cortar en 60');
    const typed = [...'Calzados Andes'].map((_, index, letters) => letters.slice(0, index + 1).join(''));
    assert.equal(type(typed), 'calzados-andes', 'letra por letra, incluido el espacio');
    assert.equal(type([...typed, 'Calzados Los Andes']), 'calzados-los-andes', 'una palabra agregada en medio');
    assert.equal(type([...typed, 'Calzados Ande', 'Calzados And']), 'calzados-and', 'al borrar letras');
    assert.equal(type([...typed, '']), '', 'al vaciar el nombre se vacía el identificador');
    assert.equal(type(['Taller Ñandú']), 'taller-nandu', 'al pegar el nombre completo');
});

test('ECOMM-192: un identificador escrito a mano se respeta hasta que se vacía', () => {
    assert.equal(followBusinessName('Calzados Andes', 'Calzados Andes Sur', 'mi-taller'), 'mi-taller');
    assert.equal(followBusinessName('Calzados Andes', 'Calzados Andes Sur', ''), 'calzados-andes-sur');
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /const nextSlug = followBusinessName\(form\.getValues\('businessName'\), val, currentSlug\);/);
    assert.doesNotMatch(form, /slugify\(val\.slice\(0, -1\)\)/, 'ya no compara solo con el nombre sin su última letra');
});

test('ECOMM-192: los errores se ordenan por paso y por posición, y el servidor marca su campo', () => {
    const errors = {primaryAccountNumber: {message: 'Cuenta'}, ruc: {message: 'RUC'}, slug: {message: 'Slug'}, businessName: {message: 'Nombre'}, transferenciaBancaria: {message: 'Modalidad'}};
    assert.deepEqual(orderedErrors(errors, STEP_FIELDS).map(item => [item.step, item.field]), [[1, 'businessName'], [1, 'slug'], [2, 'ruc'], [4, 'transferenciaBancaria'], [4, 'primaryAccountNumber']]);
    assert.equal(stepOfField('secondaryAccountHolderId', STEP_FIELDS), 4);
    assert.equal(plainLabel('Identificador URL (Slug) *'), 'Identificador URL (Slug)');
    const values = {businessContactPhone: '096 111 2222', taxContactPhone: '098 765 4321', adminContactPhone: '099 000 1111'};
    assert.equal(serverErrorField('El identificador URL (slug) "taller" ya está en uso. Por favor elija otro.', values), 'slug');
    assert.equal(serverErrorField('El celular 0987654321 ya está registrado para otro taller. Usa otro número.', values), 'taxContactPhone');
    assert.equal(serverErrorField('Este N.° de calificación artesanal JNDA ya está registrado para otro taller. Revisa el número.', values), 'calificacionArtesanalJnda');
    assert.equal(serverErrorField('La cuenta secundaria debe ser distinta de la principal.', values), 'secondaryAccountNumber');
    assert.equal(serverErrorField('El RUC debe tener exactamente 13 dígitos numéricos.', values), 'ruc');
    assert.equal(serverErrorField('La cédula o RUC del titular debe tener 10 o 13 dígitos válidos.', values), 'primaryAccountHolderId');
    assert.equal(serverErrorField('Error al conectar con la plataforma (502).', values), null);
});

test('ECOMM-192: el aviso de errores sale arriba a la derecha y lleva al paso y al campo', () => {
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /showErrorToast\(list, t\('errorToastTitle', \{ count: list\.length \}\)\);\n\s+goToField\(list\[0\]!\.field, list\[0\]!\.step\);/);
    assert.match(form, /position: 'top-right'/);
    assert.match(form, /onClick=\{\(\) => goToField\(item\.field, item\.step\)\}/, 'cada error del aviso lleva a su campo');
    assert.match(form, /data-step=\{currentStep\}/);
    assert.match(form, /scope\?\.querySelector\(`\[data-field="\$\{focusTarget\.field\}"\]`\)/);
    assert.match(form, /control\.scrollIntoView\(\{ block: 'center'/, 'el campo queda en el centro, no bajo la cabecera fija');
    assert.match(read('components/ui/form.tsx'), /"data-field": name,/);
});

test('ECOMM-192: «Demasiados intentos» espera con cuenta regresiva y conserva los datos', () => {
    assert.equal(rateLimitWait('Demasiados intentos. Espera 12 minutos e inténtalo de nuevo.'), 720);
    assert.equal(rateLimitWait('Demasiados intentos. Espera 12 minutos e inténtalo de nuevo.', 695), 695, 'los segundos del servidor mandan');
    assert.equal(rateLimitWait('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'), 0);
    assert.equal(rateLimitWait('El RUC no es válido.'), null);
    assert.equal(clock(725), '12:05');
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /const wait = rateLimitWait\(message, result\.retryAfterSeconds\);/);
    assert.match(form, /disabled=\{isPending \|\| checkingAccounts \|\| consentOpen \|\| waitSeconds > 0\}/);
    assert.match(form, /t\('retryIn', \{ time: clock\(waitSeconds\) \}\)/);
    assert.match(form, /if \(waitSeconds > 0\) return;/, 'Enter tampoco envía durante la espera');
    assert.doesNotMatch(form.slice(form.indexOf('const wait = rateLimitWait'), form.indexOf('// ECOMM-176: el registro avisa')), /form\.reset/, 'la espera no borra el formulario');
    assert.match(read('features/seller/actions.ts'), /e\.extensions\?\.retryAfterSeconds/);
    for (const locale of ['es', 'en', 'de']) {
        const {SellerRegistration} = JSON.parse(read(`features/seller/messages/${locale}.json`));
        for (const key of ['errorToastTitle', 'errorToastMore', 'secondaryFieldLabel', 'rateLimitTitle', 'rateLimitWait', 'rateLimitUnknown', 'rateLimitReady', 'retryIn']) assert.ok(SellerRegistration[key]?.trim(), `${locale}: falta ${key}`);
    }
});
