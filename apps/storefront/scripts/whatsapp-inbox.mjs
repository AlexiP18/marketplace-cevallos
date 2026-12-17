#!/usr/bin/env node
/**
 * Bandeja local de WhatsApp (ECOMM-194), solo para desarrollo. Hace con los enlaces de WhatsApp lo que Mailpit hace con
 * el correo: en lugar de abrir WhatsApp con un celular inventado, la tienda abre esta bandeja, que guarda el mensaje
 * y lo muestra en el chat del número que lo recibiría.
 *
 * Uso: `npm run dev:whatsapp` y, en `apps/storefront/.env.local`, `NEXT_PUBLIC_WHATSAPP_URL=http://localhost:8026`.
 * Reinicia `next dev` después de cambiar la variable.
 *
 * Rutas, con la misma forma de wa.me:
 *  - GET /593991234567?text=…  guarda el mensaje y abre el chat de ese número;
 *  - GET /                     bandeja, agrupada por número;
 *  - GET /api/messages[?to=…]  mensajes en JSON, para pruebas automáticas;
 *  - DELETE /api/messages      vacía la bandeja (el botón «Vaciar bandeja» usa POST /api/messages/clear).
 *
 * Escucha solo en 127.0.0.1. Guarda hasta 1000 mensajes en `.whatsapp-inbox/messages.json`, fuera de Git.
 */
import {createServer} from 'node:http';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const MAX_MESSAGES = 1000;
const MAX_TEXT = 4096;
const NUMBER = /^\/(\d{8,15})\/?$/;

const escape = value => String(value).replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);

/** +593 99 123 4567 para un celular de Ecuador; el resto, con «+» y sin cambios. */
export function formatNumber(digits) {
    const match = /^593(\d{2})(\d{3})(\d{4})$/.exec(digits);
    return match ? `+593 ${match[1]} ${match[2]} ${match[3]}` : `+${digits}`;
}

const time = iso => new Intl.DateTimeFormat('es-EC', {dateStyle: 'medium', timeStyle: 'medium'}).format(new Date(iso));
const linkify = text => escape(text).replace(/https?:\/\/[^\s<]+/g, url => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);

/** Chats de la bandeja: un grupo por número, el de mensajes más recientes primero. */
export function chats(messages) {
    const groups = new Map();
    for (const message of messages) groups.set(message.to, [...(groups.get(message.to) ?? []), message]);
    return [...groups.entries()]
        .map(([to, list]) => ({to, messages: list, last: list.at(-1)}))
        .sort((a, b) => b.last.at.localeCompare(a.last.at));
}

function page(messages, {chat, added}) {
    const list = chats(messages);
    const active = list.find(item => item.to === chat) ?? list[0];
    const fresh = added && messages.find(message => message.id === added);
    const sidebar = list.map(item => `<li><a class="chat${item === active ? ' active' : ''}" href="/?chat=${item.to}"${item === active ? ' aria-current="page"' : ''}>
        <span class="row"><strong>${formatNumber(item.to)}</strong><span class="count" aria-label="${item.messages.length} mensajes">${item.messages.length}</span></span>
        <span class="preview">${escape(item.last.text || 'Abrió el chat sin mensaje')}</span>
        <time datetime="${item.last.at}">${time(item.last.at)}</time></a></li>`).join('');
    const bubbles = active ? active.messages.map(message => `<li class="bubble${message.id === added ? ' new' : ''}" id="m-${message.id}">
        ${message.text ? `<p>${linkify(message.text)}</p>` : '<p class="muted">Abrió el chat sin mensaje escrito.</p>'}
        <time datetime="${message.at}">${time(message.at)}</time></li>`).join('') : '';
    const main = active
        ? `<header class="chat-head"><h2>${formatNumber(active.to)}</h2><p class="muted">${active.messages.length === 1 ? '1 mensaje' : `${active.messages.length} mensajes`} para este número</p></header>
           <ol class="bubbles">${bubbles}</ol>`
        : `<div class="empty"><h2>Todavía no hay mensajes</h2>
           <p>Toca un botón de WhatsApp en la tienda: el mensaje aparece aquí, en el chat del número que lo recibiría.</p>
           <p class="muted">La tienda debe tener <code>NEXT_PUBLIC_WHATSAPP_URL=http://localhost:8026</code> en <code>.env.local</code> y haberse reiniciado.</p></div>`;
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>WhatsApp local · ${messages.length} mensajes</title>
<style>
:root{color-scheme:light dark;--bg:#f4f5f2;--panel:#fff;--text:#1d2320;--muted:#59615c;--line:#d5dad6;--accent:#0e6f3a;--bubble:#dcf3e3;--focus:#0b57d0}
@media (prefers-color-scheme:dark){:root{--bg:#121614;--panel:#1b201d;--text:#e8ece9;--muted:#a3aca6;--line:#323a35;--accent:#5fd08f;--bubble:#163d27;--focus:#8ab4f8}}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;background:var(--bg);color:var(--text)}
a{color:var(--accent)}:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.top{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:1px solid var(--line);background:var(--panel)}
.top h1{margin:0;font-size:20px}.top p{margin:0}.muted{color:var(--muted)}
button{min-height:36px;padding:6px 14px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--text);font:inherit;cursor:pointer}button:hover{background:var(--bg)}
.notice{margin:16px 20px 0;padding:10px 14px;border:1px solid var(--accent);border-radius:8px;background:var(--panel)}
.layout{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;padding:16px 20px}
@media (min-width:720px){.layout{grid-template-columns:minmax(220px,300px) minmax(0,1fr)}}
nav ul,.bubbles{list-style:none;margin:0;padding:0}nav li+li{margin-top:8px}
.chat{display:grid;gap:2px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--text);text-decoration:none}
.chat.active{border-color:var(--accent);box-shadow:inset 4px 0 0 var(--accent)}
.row{display:flex;justify-content:space-between;gap:8px}.count{min-width:24px;padding:0 8px;border-radius:12px;background:var(--accent);color:var(--panel);text-align:center;font-size:14px}
.preview{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--muted)}time{font-size:14px;color:var(--muted)}
main{min-width:0;padding:16px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}
.chat-head h2,.empty h2{margin:0;font-size:24px}.chat-head p{margin:0 0 12px}
.bubbles{display:grid;gap:10px}.bubble{max-width:min(560px,100%);padding:10px 12px;border-radius:12px 12px 12px 4px;background:var(--bubble)}
.bubble p{margin:0 0 4px;white-space:pre-wrap;overflow-wrap:anywhere}.bubble.new{outline:2px solid var(--accent)}
.layout.single{grid-template-columns:minmax(0,1fr)}.layout.single main{display:grid;place-items:center;min-height:calc(100vh - 120px)}
.empty{max-width:60ch;text-align:center}.empty p{margin:12px 0 0}code{overflow-wrap:anywhere}
</style></head><body>
<div class="top"><div><h1>WhatsApp local</h1><p class="muted">Solo desarrollo: los mensajes no salen de esta computadora.</p></div>
${messages.length ? '<form method="post" action="/api/messages/clear"><button type="submit">Vaciar bandeja</button></form>' : ''}</div>
${fresh ? `<p class="notice" role="status">Mensaje registrado para ${formatNumber(fresh.to)}. En WhatsApp real, quien tocó el botón lo vería escrito y lo enviaría desde su celular.</p>` : ''}
<div class="layout${list.length ? '' : ' single'}">
${list.length ? `<nav aria-label="Chats"><ul>${sidebar}</ul></nav>` : ''}
<main>${main}</main>
</div>
<script>
const total=${messages.length};
setInterval(async()=>{try{const response=await fetch('/api/messages');const list=await response.json();if(list.length!==total)location.reload();}catch{}},2000);
${fresh ? `document.getElementById('m-${fresh.id}')?.scrollIntoView({block:'center'});` : ''}
</script>
</body></html>`;
}

/** Servidor de la bandeja; `file` guarda los mensajes entre reinicios. */
export function createWhatsappInbox({file} = {}) {
    let messages = [];
    if (file) {
        try { messages = JSON.parse(readFileSync(file, 'utf8')); } catch { messages = []; }
    }
    const save = () => {
        if (!file) return;
        mkdirSync(path.dirname(file), {recursive: true});
        writeFileSync(file, JSON.stringify(messages, null, 2));
    };
    const send = (response, status, body, type = 'text/html; charset=utf-8', headers = {}) => {
        response.writeHead(status, {'content-type': type, 'cache-control': 'no-store', ...headers});
        response.end(body);
    };
    return createServer((request, response) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const number = NUMBER.exec(url.pathname);
        if (request.method === 'GET' && number) {
            const message = {id: randomUUID(), to: number[1], text: (url.searchParams.get('text') ?? '').slice(0, MAX_TEXT), at: new Date().toISOString()};
            messages = [...messages, message].slice(-MAX_MESSAGES);
            save();
            return send(response, 303, '', 'text/plain', {location: `/?chat=${message.to}&nuevo=${message.id}`});
        }
        if (url.pathname === '/api/messages' && request.method === 'GET') {
            const to = url.searchParams.get('to');
            return send(response, 200, JSON.stringify(to ? messages.filter(message => message.to === to) : messages), 'application/json; charset=utf-8');
        }
        if ((url.pathname === '/api/messages' && request.method === 'DELETE') || (url.pathname === '/api/messages/clear' && request.method === 'POST')) {
            messages = [];
            save();
            return request.method === 'DELETE' ? send(response, 204, '') : send(response, 303, '', 'text/plain', {location: '/'});
        }
        if (url.pathname === '/' && request.method === 'GET') {
            return send(response, 200, page(messages, {chat: url.searchParams.get('chat'), added: url.searchParams.get('nuevo')}));
        }
        if (url.pathname === '/favicon.ico') return send(response, 204, '');
        return send(response, 404, 'No encontrado', 'text/plain; charset=utf-8');
    });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.WHATSAPP_INBOX_PORT || 8026);
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.whatsapp-inbox', 'messages.json');
    createWhatsappInbox({file}).listen(port, '127.0.0.1', () => {
        console.log(`WhatsApp local en http://localhost:${port}`);
        console.log(`En apps/storefront/.env.local: NEXT_PUBLIC_WHATSAPP_URL=http://localhost:${port} (y reinicia next dev).`);
    });
}
