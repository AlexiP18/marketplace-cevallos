import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {WHATSAPP_URL, whatsappBase, whatsappHref} from '../../src/lib/whatsapp-link.mjs';
import {MAX_MESSAGES, chats, createWhatsappInbox, formatNumber} from '../../scripts/whatsapp-inbox.mjs';

const root = path.join(import.meta.dirname, '..', '..');
const read = file => readFileSync(path.join(root, file), 'utf8');

test('ECOMM-194: los enlaces van a wa.me salvo que la variable apunte a esta computadora', () => {
    assert.equal(whatsappHref('593991234567', 'Hola, taller', ''), 'https://wa.me/593991234567?text=Hola%2C%20taller');
    assert.equal(whatsappHref('593991234567', undefined, undefined), 'https://wa.me/593991234567', 'sin mensaje, solo el chat');
    assert.equal(whatsappHref('593991234567', 'Hola', 'http://localhost:8026'), 'http://localhost:8026/593991234567?text=Hola');
    assert.equal(whatsappBase('http://127.0.0.1:8026/algo'), 'http://127.0.0.1:8026', 'solo el origen');
    assert.equal(whatsappBase('http://[::1]:8026'), 'http://[::1]:8026');
    assert.equal(whatsappBase('https://bandeja.example.com'), WHATSAPP_URL, 'otro equipo: se ignora');
    assert.equal(whatsappBase('javascript:alert(1)'), WHATSAPP_URL);
    assert.equal(whatsappBase('no es una url'), WHATSAPP_URL);
});

test('ECOMM-194: todos los enlaces de WhatsApp de la tienda usan el constructor común', () => {
    for (const file of ['src/features/checkout/whatsapp-pay-link.tsx', 'src/features/seller/workshops/contact.ts', 'src/features/support/contact-links.ts']) {
        const source = read(file);
        assert.doesNotMatch(source, /`https:\/\/wa\.me/, `${file} no arma wa.me a mano`);
        assert.match(source, /whatsappHref\(/, file);
    }
    assert.match(read('.env.example'), /# NEXT_PUBLIC_WHATSAPP_URL=http:\/\/localhost:8026/);
    assert.match(read('.gitignore'), /^\/\.whatsapp-inbox\/$/m, 'los mensajes guardados no van a Git');
    assert.match(read('package.json'), /"dev:whatsapp": "node scripts\/whatsapp-inbox\.mjs"/);
    assert.match(read('scripts/whatsapp-inbox.mjs'), /\.listen\(port, '127\.0\.0\.1'/, 'solo escucha en esta computadora');
});

test('ECOMM-194: números legibles y chats agrupados, el más reciente primero', () => {
    assert.equal(formatNumber('593991234567'), '+593 99 123 4567');
    assert.equal(formatNumber('14155550100'), '+14155550100');
    const list = chats([
        {id: '1', to: '593991234567', text: 'a', at: '2026-12-06T10:00:00.000Z'},
        {id: '2', to: '593987654321', text: 'b', at: '2026-12-06T11:00:00.000Z'},
        {id: '3', to: '593991234567', text: 'c', at: '2026-12-06T09:00:00.000Z'},
    ]);
    assert.deepEqual(list.map(item => [item.to, item.messages.length]), [['593987654321', 1], ['593991234567', 2]]);
});

test('ECOMM-194: la bandeja guarda el mensaje con la forma de wa.me, lo muestra escapado y se vacía', async t => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'whatsapp-inbox-'));
    t.after(() => rmSync(dir, {recursive: true, force: true}));
    const file = path.join(dir, 'messages.json');
    const server = createWhatsappInbox({file});
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}`;
    const text = 'Hola GUSMAR, mi pedido F59EW3K7.\n<script>alert(1)</script>';
    const opened = await fetch(`${base}/593991234567?text=${encodeURIComponent(text)}`, {redirect: 'manual'});
    assert.equal(opened.status, 303);
    const location = opened.headers.get('location');
    assert.match(location, /^\/\?chat=593991234567&nuevo=[0-9a-f-]{36}$/);
    const [saved] = await (await fetch(`${base}/api/messages?to=593991234567`)).json();
    assert.deepEqual([saved.to, saved.text], ['593991234567', text]);
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).map(item => item.id), [saved.id], 'sobrevive a un reinicio');
    const html = await (await fetch(`${base}${location}`)).text();
    assert.match(html, /Mensaje registrado para \+593 99 123 4567/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>alert/);
    assert.equal((await fetch(`${base}/593987654321`, {redirect: 'manual'})).status, 303, 'un chat sin mensaje también se registra');
    assert.equal((await fetch(`${base}/no-es-un-numero`)).status, 404);
    assert.equal((await (await fetch(`${base}/api/messages`)).json()).length, 2);
    const reopened = createWhatsappInbox({file});
    await new Promise(resolve => reopened.listen(0, '127.0.0.1', resolve));
    t.after(() => reopened.close());
    assert.equal((await (await fetch(`http://127.0.0.1:${reopened.address().port}/api/messages`)).json()).length, 2, 'carga lo guardado');
    assert.equal((await fetch(`${base}/api/messages`, {method: 'DELETE'})).status, 204);
    assert.deepEqual(await (await fetch(`${base}/api/messages`)).json(), []);
    assert.ok(MAX_MESSAGES >= 1000);
});
