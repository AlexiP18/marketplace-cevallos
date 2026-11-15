import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/seller/workshops/contact.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {ecuadorPhoneDigits, safeHttpsUrl, workshopContactLinks} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('normaliza teléfonos de Ecuador en los formatos guardados por los talleres', () => {
    assert.equal(ecuadorPhoneDigits('097 465 4654'), '593974654654');
    assert.equal(ecuadorPhoneDigits('09748754879'), null, 'once dígitos no es un número válido');
    assert.equal(ecuadorPhoneDigits('0991234567'), '593991234567');
    assert.equal(ecuadorPhoneDigits('+593 99 123 4567'), '593991234567');
    assert.equal(ecuadorPhoneDigits('032 345 678'), '59332345678', 'fijo con código de provincia');
    assert.equal(ecuadorPhoneDigits('llamar al 099'), null);
    assert.equal(ecuadorPhoneDigits(''), null);
});

test('solo admite enlaces https', () => {
    assert.equal(safeHttpsUrl('https://instagram.com/tallercolibri'), 'https://instagram.com/tallercolibri');
    assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
    assert.equal(safeHttpsUrl('http://facebook.com/x'), null);
    assert.equal(safeHttpsUrl('https://localhost'), null);
    assert.equal(safeHttpsUrl('no es una url'), null);
});

test('arma los enlaces de contacto de un taller y descarta los inválidos', () => {
    const links = workshopContactLinks('097 897 8465', {
        whatsapp: '097 897 8465', facebook: 'https://www.facebook.com/profile.php?id=1', instagram: '', tiktok: 'javascript:alert(1)', website: 'https://portafolio.example.com/',
    });
    assert.deepEqual(links.map(link => [link.kind, link.href]), [
        ['phone', 'tel:+593978978465'],
        ['whatsapp', 'https://wa.me/593978978465'],
        ['facebook', 'https://www.facebook.com/profile.php?id=1'],
        ['website', 'https://portafolio.example.com/'],
    ]);
    assert.equal(links.find(link => link.kind === 'facebook').label, 'facebook.com');
    assert.deepEqual(workshopContactLinks(null, null), []);
});
