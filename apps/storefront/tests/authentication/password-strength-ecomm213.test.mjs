import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, analysePassword, crackTime} from '../../src/features/authentication/password-strength-model.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-213: el medidor usa los mismos límites que el servidor', () => {
    const config = readFileSync(new URL('../../../server/src/vendure-config.ts', import.meta.url), 'utf8');
    const rule = config.match(/passwordValidationStrategy[^]*?minLength:\s*(\d+)[^]*?maxLength:\s*(\d+)/);
    assert.ok(rule, 'la regla del servidor sigue en vendure-config.ts');
    assert.deepEqual([PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH], [Number(rule[1]), Number(rule[2])]);
});

test('ECOMM-213: una contraseña corta, común o previsible no se muestra como fuerte', () => {
    assert.deepEqual([analysePassword('').score, analysePassword('').advice, analysePassword('').fill], [0, 'empty', 0]);
    assert.equal(analysePassword('aB3$xY7').advice, 'tooShort');
    assert.ok(analysePassword('aB3$xY7').score <= 1, 'lo que el servidor rechaza no pasa de «Débil»');
    for (const common of ['password', 'contraseña', 'P4ssw0rd', 'ecuador']) assert.equal(analysePassword(common).advice, 'common', common);
    const predictable = analysePassword('Ecuador2024');
    assert.equal(predictable.advice, 'patterns');
    assert.deepEqual(predictable.findings.map(item => [item.kind, item.value]), [['word', 'ecuador'], ['year', '2024']]);
    assert.equal(predictable.checks.find(check => check.id === 'pattern').met, false);
    assert.deepEqual(analysePassword('aaaa1111').findings.map(item => item.kind), ['repeat'].concat([]), 'se informa la repetición');
    assert.equal(analysePassword('x'.repeat(73)).advice, 'tooLong');
    assert.equal(analysePassword('x'.repeat(73)).checks[0].met, false);
});

test('ECOMM-213: una frase larga y variada llega a «Fuerte» y la estimación crece con ella', () => {
    const strong = analysePassword('Botín-café 7 lunas sobre Mocha');
    assert.deepEqual([strong.score, strong.advice, strong.checks.every(check => check.met)], [4, 'strong', true]);
    assert.deepEqual(crackTime(0.2), {unit: 'instant', count: 0});
    assert.deepEqual(crackTime(90), {unit: 'minute', count: 2});
    assert.equal(crackTime(1e30).unit, 'ages');
});

test('ECOMM-213: registro, restablecer, cambiar y registro de talleres usan el campo con medidor', () => {
    for (const file of ['features/authentication/routes/register/registration-form.tsx', 'features/authentication/routes/reset-password/reset-password-form.tsx', 'features/account/routes/profile/change-password-form.tsx', 'features/seller/registration/steps/admin-step.tsx']) {
        const source = read(file);
        assert.equal((source.match(/<NewPasswordInput\b/g) ?? []).length, 1, file);
        assert.match(source, /<PasswordInput\b/, `${file}: confirmar no lleva medidor`);
    }
    const {PasswordStrength} = JSON.parse(read('features/authentication/messages/es.json'));
    for (const key of ['empty', 'tooShort', 'tooLong', 'common', 'patterns', 'case', 'mix', 'longer', 'strong']) assert.ok(PasswordStrength[key], key);
    for (const unit of ['instant', 'second', 'minute', 'hour', 'day', 'month', 'year', 'century', 'ages']) assert.match(PasswordStrength.crack[unit], /^Estimación:/, `${unit} se rotula como estimación`);
});
