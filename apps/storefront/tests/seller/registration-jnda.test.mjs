import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const locales = ['es', 'en', 'de'];

test('ECOMM-136: la calificación JNDA de otro taller se avisa en su campo al registrar (ECOMM-176: sin consulta previa)', () => {
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /if \(\/JNDA\/\.test\(message\)\) \{\n\s+setCurrentStep\(2\);\n\s+form\.setError\('calificacionArtesanalJnda', \{ message: t\('jndaTaken'\) \}, \{ shouldFocus: true \}\)/);
    assert.doesNotMatch(read('features/seller/actions.ts'), /sellerJndaAvailable/);
    for (const locale of locales) {
        const {SellerRegistration} = JSON.parse(read(`features/seller/messages/${locale}.json`));
        assert.ok(SellerRegistration.jndaTaken, `${locale}.jndaTaken`);
        assert.equal(SellerRegistration.consentReceiptsTitle, undefined, `${locale} sin constancia`);
    }
});

test('ECOMM-136: un campo con ayuda no desplaza al de al lado (contraseñas del paso 3, cuenta del paso 4)', () => {
    // En una fila de dos columnas el campo más bajo se estira; sin `content-start` sus filas internas se reparten el alto
    // y el input y el icono de ver contraseña bajan.
    assert.match(read('components/ui/form.tsx'), /className=\{cn\("grid content-start gap-2", className\)\}/);
});
