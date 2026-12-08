import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {serverErrorField} from '../../src/features/seller/registration/form-errors.ts';

const root = path.join(import.meta.dirname, '..', '..', 'src');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('ECOMM-198: un celular ya registrado lleva a su campo aunque el servidor lo escriba con espacios', () => {
    const values = {businessContactPhone: '096 111 2222', socialWhatsapp: '099 333 4444', taxContactPhone: '097 465 4654', adminContactPhone: '098 000 1111'};
    const message = number => `El celular ${number} ya está registrado para otro taller. Usa otro número.`;
    assert.equal(serverErrorField(message('097 465 4654'), values), 'taxContactPhone', 'antes solo se leía «097» y caía en el celular del negocio');
    assert.equal(serverErrorField(message('098 000 1111'), values), 'adminContactPhone');
    assert.equal(serverErrorField(message('+593 99 333 4444'), values), 'socialWhatsapp', 'el WhatsApp también se compara');
    assert.equal(serverErrorField(message('0961112222'), values), 'businessContactPhone');
    assert.equal(serverErrorField(message('095 555 5555'), values), 'businessContactPhone', 'sin coincidencia, el primer celular del formulario');
});

test('ECOMM-198: la página del taller ya no enlaza al catálogo mayorista', () => {
    const page = read('features/seller/workshops/routes/detail-page.tsx');
    assert.doesNotMatch(page, /showWholesale|wholesaleCatalog|modo=b2b/);
    assert.match(page, /\{theme && <span aria-hidden="true" data-workshop-accent className="absolute inset-x-0 bottom-0 h-1\.5" style=\{\{backgroundColor: theme\.accent\}\}\/>\}/, 'el color de acento sigue visible');
    assert.doesNotMatch(read('features/seller/workshops/data.ts'), /showWholesaleLink/);
    for (const locale of ['es', 'en', 'de']) assert.equal(JSON.parse(read(`features/seller/messages/${locale}.json`)).Workshops?.wholesaleCatalog, undefined, locale);
});
