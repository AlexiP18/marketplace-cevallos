import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-147: un rechazo nuevo abre el modal una vez, también con la página abierta', () => {
    const badge = read('features/orders/order-progress.tsx');
    assert.match(badge, /export const rejectionSeenKey = \(orderCode: string\) => `calzarte:proof-rejected:\$\{orderCode\}`;/);
    assert.match(badge, /const fresh = rejectedKey\.split\(','\)\.filter\(item => !seen\.includes\(item\)\);/);
    assert.match(badge, /writeSeen\(code, \[\.\.\.seen, \.\.\.fresh\]\);\s*setRejectionOpen\(true\);/);
    assert.match(badge, /data-proof-rejected/, 'el detalle conserva el aviso para volver a abrirlo');
});

test('ECOMM-147: el modal muestra el motivo, volver a comprar y el contacto del taller', () => {
    const badge = read('features/orders/order-progress.tsx');
    assert.match(badge, /«\{item\.rejection\.reason\}»/);
    assert.match(badge, /const result = await rebuyLines\(item\.rejection\.rebuy\);/);
    assert.match(badge, /router\.push\('\/cart'\);/);
    assert.match(badge, /whatsappPayHref\(contact\?\.whatsapp, t\('whatsappMessage'/);
    assert.match(badge, /href=\{`\/workshops\/\$\{encodeURIComponent\(contact\.slug\)\}`\}/);
    const actions = read('features/orders/progress-actions.ts');
    assert.match(actions, /const result = await addToCart\(String\(line\.productVariantId\), line\.quantity\);/, 'mismas reglas que la ficha del producto');
    assert.match(actions, /\.slice\(0, 50\)\s*\.filter\(line => \/\^\\d\{1,10\}\$\/\.test/, 'valida lo que llega del navegador');
    assert.match(read('features/account/graphql.ts'), /rejection \{ reason reviewedAt workshopContact \{ slug whatsapp email phone \} rebuy \{ productVariantId quantity \} \}/);
    for (const locale of ['es', 'en', 'de']) {
        const {OrderProgress} = JSON.parse(read(`features/orders/messages/${locale}.json`));
        for (const key of ['rejectedTitle', 'rejectedBody', 'rejectedReason', 'rebuy', 'contactWhatsapp', 'workshopPage', 'seeReason']) assert.ok(OrderProgress[key], `${locale}.${key}`);
    }
});
