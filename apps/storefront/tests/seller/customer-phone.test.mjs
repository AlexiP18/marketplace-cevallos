import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/lib/ecuador-mobile.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {ECUADOR_MOBILE, formatEcuadorianMobile} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('formatea el celular mientras se escribe y valida el resultado final', () => {
    assert.equal(formatEcuadorianMobile('0962646958'), '096 264 6958');
    assert.equal(formatEcuadorianMobile('096264'), '096 264');
    assert.equal(formatEcuadorianMobile('09'), '09');
    assert.equal(formatEcuadorianMobile('+1 (555) 000-0000123'), '155 500 0000');
    assert.equal(formatEcuadorianMobile('09626469581234'), '096 264 6958', 'máximo 10 dígitos');
    assert.ok(ECUADOR_MOBILE.test('096 264 6958'));
    for (const value of ['155 500 0000', '096 264 695', '0962646958']) assert.equal(ECUADOR_MOBILE.test(value), false, value);
});

test('el registro de clientes usa el formato de Ecuador en el campo y en el servidor', () => {
    const form = read('features/authentication/routes/register/registration-form.tsx');
    assert.match(form, /placeholder="096 264 6958"/);
    assert.match(form, /onChange=\{event => field\.onChange\(formatEcuadorianMobile\(event\.target\.value\)\)\}/);
    assert.match(form, /ECUADOR_MOBILE\.test\(value\)/);
    const action = read('features/authentication/routes/register/actions.ts');
    assert.match(action, /phoneNumber && !ECUADOR_MOBILE\.test\(phoneNumber\)/);
});
