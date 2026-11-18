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

// ECOMM-101: el canal guardado de otro usuario dejaba el dashboard en FORBIDDEN (403) al entrar.
const query = text => JSON.stringify({ query: text, variables: {} });
const loginBody = JSON.stringify({ query: 'mutation Login($username: String!, $password: String!) {\n  login(username: $username, password: $password) { __typename }\n}', variables: { username: 'taller', password: 'x' } });
function windowWith(status, items = {}) {
    const win = fakeWindow(status);
    for (const [key, value] of Object.entries(items)) win.localStorage.setItem(key, value);
    return win;
}

test('al iniciar sesión se olvida el canal del usuario anterior (Vendure guarda después el del nuevo)', async () => {
    const win = windowWith(200, { 'vendure-selected-channel-token': '__default_channel__' });
    installDashboardSessionGuard(win);
    await win.fetch('https://marketplace-cevallos.com/admin-api?languageCode=es', { body: loginBody });
    assert.equal(win.localStorage.getItem('vendure-selected-channel-token'), null);
    assert.equal(win.localStorage.getItem('vendure-session-token'), 'jwt', 'la sesión nueva la guarda el dashboard');
    assert.equal(win.reloads, 0);
});

test('cerrar sesión también olvida el canal', async () => {
    const win = windowWith(200, { 'vendure-selected-channel-token': 'nike' });
    installDashboardSessionGuard(win);
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: logoutBody });
    assert.deepEqual([win.localStorage.getItem('vendure-session-token'), win.localStorage.getItem('vendure-selected-channel-token')], [null, null]);
});

const withSession = { authorization: 'Bearer jwt', 'content-type': 'application/json' };

test('un 403 en las consultas de arranque limpia la sesión y el canal y recarga una sola vez', async () => {
    for (const name of ['CurrentUserInformation', 'ChannelInformation']) {
        const win = windowWith(403, { 'vendure-selected-channel-token': 'nike' });
        installDashboardSessionGuard(win);
        await win.fetch('https://marketplace-cevallos.com/admin-api?languageCode=es', { body: query(`query ${name} {\n  activeChannel { id }\n}`), headers: withSession });
        await win.fetch('https://marketplace-cevallos.com/admin-api?languageCode=es', { body: query(`query ${name} {\n  activeChannel { id }\n}`), headers: withSession });
        assert.deepEqual([win.localStorage.getItem('vendure-session-token'), win.localStorage.getItem('vendure-selected-channel-token'), win.reloads], [null, null, 1], name);
    }
});

test('un 403 de otra pantalla (permiso que el usuario no tiene) no cierra la sesión', async () => {
    const win = windowWith(403, { 'vendure-selected-channel-token': 'nike' });
    installDashboardSessionGuard(win);
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: query('query SellerProfileDetail($id: ID!) {\n  sellerProfile(id: $id) { id }\n}') });
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: 'multipart' });
    assert.deepEqual([win.localStorage.getItem('vendure-session-token'), win.localStorage.getItem('vendure-selected-channel-token'), win.reloads], ['jwt', 'nike', 0]);
});

// ECOMM-107: un bodeguero entraba y volvía al formulario porque la lista de canales le respondía 403.
test('un 403 en la lista de canales (rol sin ReadChannel) no cierra la sesión', async () => {
    const win = windowWith(403, { 'vendure-selected-channel-token': 'nike' });
    installDashboardSessionGuard(win);
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: query('query ChannelInformation {\n  channels {\n    items { id }\n  }\n}'), headers: withSession });
    assert.deepEqual([win.localStorage.getItem('vendure-session-token'), win.localStorage.getItem('vendure-selected-channel-token'), win.reloads], ['jwt', 'nike', 0]);
});

test('las consultas anónimas del formulario (403 sin sesión) no gastan la recarga', async () => {
    const win = windowWith(403);
    installDashboardSessionGuard(win);
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: query('query CurrentUserInformation {\n  me { id }\n}'), headers: { 'content-type': 'application/json' } });
    assert.deepEqual([win.reloads, win.sessionStorage.getItem('calzarte-session-reset')], [0, null]);
    // Con sesión (Headers del navegador), sí cuenta.
    const headers = { get: name => (name === 'authorization' ? 'Bearer jwt' : null) };
    await win.fetch('https://marketplace-cevallos.com/admin-api', { body: query('query CurrentUserInformation {\n  me { id }\n}'), headers });
    assert.equal(win.reloads, 1);
});
