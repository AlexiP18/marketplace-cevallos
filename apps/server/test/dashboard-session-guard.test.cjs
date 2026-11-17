const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { installDashboardSessionGuard, dashboardSessionGuardScript } = require('../src/plugins/security/dashboard/session-guard');

function storage(initial = {}) {
    const data = new Map(Object.entries(initial));
    return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}
function fakeWindow(status) {
    const win = { localStorage: storage({ 'vendure-session-token': 'jwt' }), sessionStorage: storage(), reloads: 0 };
    win.location = { reload: () => { win.reloads++; } };
    win.fetch = async () => ({ status, ok: status >= 200 && status < 300 });
    return win;
}
const logoutBody = JSON.stringify({ query: 'mutation LogOut {\n  logout {\n    success\n  }\n}', variables: {} });

test('cerrar sesión borra el JWT del navegador', async () => {
    const win = fakeWindow(200);
    installDashboardSessionGuard(win);
    await win.fetch('http://localhost:3000/admin-api?languageCode=es', { body: JSON.stringify({ query: '{ me { id } }' }) });
    assert.equal(win.localStorage.getItem('vendure-session-token'), 'jwt');
    await win.fetch('http://localhost:3000/admin-api?languageCode=es', { body: logoutBody });
    assert.equal(win.localStorage.getItem('vendure-session-token'), null);
});

test('un 401 borra el token y recarga una sola vez hasta que la API vuelva a responder', async () => {
    const win = fakeWindow(401);
    installDashboardSessionGuard(win);
    await win.fetch('http://localhost:3000/admin-api', { body: '{}' });
    await win.fetch('http://localhost:3000/admin-api', { body: '{}' });
    assert.equal(win.localStorage.getItem('vendure-session-token'), null);
    assert.equal(win.reloads, 1);
});

test('no afecta a otras URL y el script inyectado es autocontenido', async () => {
    const win = fakeWindow(401);
    installDashboardSessionGuard(win);
    await win.fetch('http://localhost:3000/shop-api', { body: logoutBody });
    assert.equal(win.localStorage.getItem('vendure-session-token'), 'jwt');
    assert.equal(win.reloads, 0);

    const injected = fakeWindow(200);
    const script = dashboardSessionGuardScript().replace(/^<script>|<\/script>$/g, '');
    vm.runInNewContext(script, { window: injected });
    await injected.fetch('http://localhost:3000/admin-api', { body: logoutBody });
    assert.equal(injected.localStorage.getItem('vendure-session-token'), null);
});
