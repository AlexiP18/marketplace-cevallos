const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true, compilerOptions: { jsx: 'react-jsx' } });
const Module = require('node:module');
// El dashboard no se carga en Node: sus módulos de interfaz se reemplazan por objetos vacíos.
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
    if (['@vendure/dashboard', '@tanstack/react-router', 'lucide-react'].includes(request)) return {};
    return originalLoad.call(this, request, ...rest);
};
const { registrationsToShow } = require('../src/plugins/multivendor/dashboard/pending-registrations-notice');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const items = [{ id: '12', createdAt: '', businessName: 'Nuevo', adminFirstName: 'A', adminLastName: 'B' }, { id: '7', createdAt: '', businessName: 'Viejo', adminFirstName: 'C', adminLastName: 'D' }];

test('ECOMM-183: al entrar se muestran las solicitudes pendientes una vez por inicio de sesión', () => {
    assert.deepEqual(registrationsToShow({ initial: true, items, total: 2, lastSeen: null, entryShown: false }), items);
    assert.deepEqual(registrationsToShow({ initial: true, items, total: 2, lastSeen: '12', entryShown: true }), [], 'ya se mostró en este inicio de sesión');
    assert.deepEqual(registrationsToShow({ initial: true, items: [], total: 0, lastSeen: null, entryShown: false }), [], 'sin pendientes no hay modal');
});

test('ECOMM-183: con el dashboard abierto, solo las solicitudes nuevas abren el modal', () => {
    assert.deepEqual(registrationsToShow({ initial: false, items, total: 2, lastSeen: '7', entryShown: true }).map(item => item.id), ['12']);
    assert.deepEqual(registrationsToShow({ initial: false, items, total: 2, lastSeen: '12', entryShown: true }), []);
});

test('ECOMM-183: el aviso es del superadministrador y la tabla resalta las filas pendientes', () => {
    const notice = read('src/plugins/multivendor/dashboard/pending-registrations-notice.tsx');
    assert.match(notice, /if \(!isAuthenticated \|\| !userId \|\| !superadmin\) return;/);
    assert.match(notice, /filter: \{ status: \{ eq: "PENDING_APPROVAL" \} \}/);
    assert.match(read('src/plugins/multivendor/dashboard/index.tsx'), /component: PendingRegistrationsNotice/);
    const list = read('src/plugins/multivendor/dashboard/seller-profile-list.tsx');
    assert.match(list, /data-seller-status=\{status\}/);
    assert.match(list, /PENDING_APPROVAL: 'Pendiente de aprobación'/, 'el texto acompaña al color');
    assert.match(read('src/plugins/multivendor/dashboard/seller-profile-list.css'), /tr:has\(\[data-seller-status="PENDING_APPROVAL"\]\)/);
});
