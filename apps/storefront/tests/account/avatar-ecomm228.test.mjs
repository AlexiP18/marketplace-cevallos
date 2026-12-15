import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {OUTPUT_SIZE, clampOffset, clampZoom, cropFrame, dataUrlBytes, outputTransform, rotatedSize, sourceProblem} from '../../src/features/account/avatar/avatar-crop-model.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));

test('ECOMM-228: la foto elegida se acepta por tipo y tamaño antes de recortarla', () => {
    assert.equal(sourceProblem({type: 'image/jpeg', size: 4 * 1024 * 1024}), null);
    assert.equal(sourceProblem({type: 'image/gif', size: 10}), 'type');
    assert.equal(sourceProblem({type: 'image/png', size: 5 * 1024 * 1024 + 1}), 'size');
});

test('ECOMM-228: el recorte siempre cubre el círculo, con zoom de 1 a 3 y giros de 90 grados', () => {
    assert.deepEqual(rotatedSize(1200, 800, 90), {width: 800, height: 1200});
    assert.equal(clampZoom(9), 3);
    assert.equal(clampZoom(0.2), 1);
    const frame = cropFrame({width: 1200, height: 800, rotation: 0, zoom: 1, view: 256});
    assert.equal(frame.scale, 0.32);
    assert.equal(frame.maxY, 0, 'el lado corto llena el círculo: no hay margen vertical');
    assert.equal(frame.maxX, 64);
    assert.deepEqual(clampOffset({x: 500, y: -40}, frame), {x: 64, y: 0});
    const turned = cropFrame({width: 1200, height: 800, rotation: 90, zoom: 2, view: 256});
    assert.deepEqual([turned.maxX, turned.maxY], [128, 256]);
    const out = outputTransform({width: 1200, height: 800, rotation: 0, zoom: 1, view: 256, offset: {x: 999, y: 0}});
    assert.equal(out.translateX, OUTPUT_SIZE / 2 + 64 * (OUTPUT_SIZE / 256), 'el desplazamiento se limita también al exportar');
    assert.equal(out.scale, 0.4);
    assert.equal(dataUrlBytes('data:image/png;base64,QUJD'), 3);
    assert.equal(dataUrlBytes('data:image/png;base64,QUI='), 2);
});

test('ECOMM-228: el perfil muestra la foto y el recorte se maneja con el teclado', () => {
    assert.match(read('features/account/routes/profile/page.tsx'), /<ProfilePhoto image=\{avatar\}/);
    const photo = read('features/account/avatar/profile-photo.tsx');
    assert.match(photo, /ArrowLeft: \[-step, 0\]/);
    assert.match(photo, /aria-busy=\{busy === 'save' \|\| undefined\}/);
    assert.doesNotMatch(photo, /react-dropzone/);
    assert.match(read('features/account/avatar/actions.ts'), /updateActiveCustomerAvatar\(image: \$image\)/);
    for (const locale of ['es', 'en', 'de']) {
        const account = json(`features/account/messages/${locale}.json`).Account;
        for (const key of ['photoTitle', 'photoCropHint', 'photoSave', 'photoTypeError', 'photoSizeError', 'photoSmallError']) assert.ok(account[key], `${locale} ${key}`);
        assert.ok(json(`features/authentication/messages/${locale}.json`).Auth.dataNotice.includes('<link>'), `${locale} dataNotice`);
    }
});

test('ECOMM-228: el registro con íconos conserva la etiqueta de cada campo y no se deshabilita al enviar', () => {
    const form = read('features/authentication/routes/register/registration-form.tsx');
    assert.match(form, /\{cloneElement\(children, control\)\}/, 'el id de FormControl llega al campo');
    assert.equal((form.match(/<IconField icon=/g) || []).length, 7);
    assert.match(form, /href="\/tratamiento-de-datos"/);
    assert.doesNotMatch(form, /<Button type="submit"[^>]*disabled=/);
    assert.match(form, /if \(isPending\) return;/);
});
