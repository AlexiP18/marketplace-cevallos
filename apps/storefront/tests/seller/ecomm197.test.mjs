import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {shouldRevalidateOnBlur} from '../../src/features/seller/registration/form-errors.ts';

const root = path.join(import.meta.dirname, '..', '..', 'src');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('ECOMM-197: al salir de un campo con error se vuelve a validar y el mensaje se quita si ya se corrigió', () => {
    assert.equal(shouldRevalidateOnBlur(true, 'Calzado Pérez', undefined), true);
    assert.equal(shouldRevalidateOnBlur(false, 'Calzado Pérez', undefined), false, 'un campo sin error no se valida al salir');
    assert.equal(shouldRevalidateOnBlur(true, '1790012345001', {value: '1790012345001'}), false, 'el valor que el servidor rechazó conserva su error');
    assert.equal(shouldRevalidateOnBlur(true, '1790012345002', {value: '1790012345001'}), true, 'al cambiarlo, se vuelve a validar');
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /<CardContent ref=\{stepsRef\} className="p-6 sm:p-8 space-y-6" onBlur=\{revalidateOnBlur\}>/, 'escucha la salida de cualquier campo del paso');
    assert.match(form, /closest\('\[data-field\]'\)\?\.getAttribute\('data-field'\)/, 'el campo se toma de FormControl');
    assert.match(form, /serverRejected\.current\.delete\(name\);\n\s+void form\.trigger\(name\);/);
    assert.match(form, /form\.setError\('calificacionArtesanalJnda', \{ message: t\('jndaTaken'\) \}, \{ shouldFocus: true \}\);\n\s+rememberRejected\('calificacionArtesanalJnda'\);/, 'los errores del servidor recuerdan el valor rechazado');
    assert.match(form, /form\.setError\('primaryAccountNumber', \{ message: t\('bankAccountTaken'\) \}, \{ shouldFocus: true \}\);\n\s+rememberRejected\('primaryAccountNumber'\);/);
    assert.match(form, /if \(field\) \{ form\.setError\(field as keyof SellerFormData, \{ message \}\); rememberRejected\(field as keyof SellerFormData\); \}/);
    assert.match(read('components/ui/form.tsx'), /"data-field": name,/);
});
