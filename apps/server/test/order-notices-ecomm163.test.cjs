const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-163: el modal de compras en curso aparece en cada inicio de sesión', () => {
    const notice = read('src/plugins/warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /activeAdministrator \{ id user \{ id lastLogin \} \}/, 'el último inicio de sesión cambia en cada entrada');
    assert.match(notice, /export const entryKey = \(userId: string, channelId: string\) => `\$\{noticeKey\(userId, channelId\)\}:entrada`;/);
    assert.match(notice, /readSeen\(entry\) !== loginStamp/, 'ya no depende de la pestaña del navegador');
    assert.doesNotMatch(notice, /firstVisit/);
    assert.match(notice, /afterId: initial \? undefined : lastSeen \|\| undefined/, 'al entrar se leen todos los avisos activos sin leer');
    assert.match(notice, /setNotices\(showOnEntry \? active : forModal\)/);
    assert.match(notice, /retener la reserva para que el comprador envíe otro comprobante o liberar los pares/, 'ECOMM-164 en el texto del modal');
    // Vendure actualiza lastLogin al crear la sesión (también con la estrategia propia de ECOMM-152).
    assert.match(fs.readFileSync(require.resolve('@vendure/core/dist/service/services/auth.service.js'), 'utf8'), /user\.lastLogin = new Date\(\)/);
});
