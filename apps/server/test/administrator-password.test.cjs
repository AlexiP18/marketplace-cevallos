const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { parse, getOperationAST } = require('graphql');
const { ForbiddenError } = require('@vendure/core');
const { AdministratorPasswordService } = require('../src/plugins/security/administrator-password.service');
const { changesPasswordWithoutVerification } = require('../src/plugins/security/api/administrator-password.plugin');
const { passwordChangeProblem } = require('../src/plugins/security/dashboard/password-change-rules');
const { orderInsightsWidgets } = require('../src/plugins/statistics/dashboard/insights-order');

const errorResult = errorCode => ({ __typename: 'ErrorResult', errorCode, message: errorCode });

function service(result) {
    const calls = [];
    const users = { updatePassword: async (...args) => { calls.push(args); return result; } };
    return { passwords: new AdministratorPasswordService(users), calls };
}

test('cambia la contraseña del administrador activo solo con la actual correcta', async () => {
    const ok = service(true);
    assert.deepEqual(await ok.passwords.change({ activeUserId: '1' }, 'actual-123', 'nueva-1234'), { success: true, errorCode: null, message: null });
    assert.deepEqual(ok.calls[0].slice(1), ['1', 'actual-123', 'nueva-1234']);

    const wrong = service(errorResult('INVALID_CREDENTIALS_ERROR'));
    assert.equal((await wrong.passwords.change({ activeUserId: '1' }, 'otra', 'nueva-1234')).errorCode, 'INVALID_CREDENTIALS');

    const weak = service(errorResult('PASSWORD_VALIDATION_ERROR'));
    assert.equal((await weak.passwords.change({ activeUserId: '1' }, 'actual-123', 'corta')).errorCode, 'PASSWORD_VALIDATION');
});

test('rechaza repetir la contraseña y las peticiones sin administrador', async () => {
    const same = service(true);
    assert.equal((await same.passwords.change({ activeUserId: '1' }, 'actual-123', 'actual-123')).errorCode, 'SAME_PASSWORD');
    assert.equal(same.calls.length, 0);
    await assert.rejects(service(true).passwords.change({}, 'actual-123', 'nueva-1234'), ForbiddenError);
});

test('la API no permite cambiar la contraseña con updateActiveAdministrator', () => {
    const check = (query, variables) => { const document = parse(query); return changesPasswordWithoutVerification(getOperationAST(document), variables, document); };
    assert.equal(check('mutation { updateActiveAdministrator(input: { password: "nueva-1234" }) { id } }'), true);
    assert.equal(check('mutation M($input: UpdateActiveAdministratorInput!) { updateActiveAdministrator(input: $input) { id } }', { input: { firstName: 'Ana', password: 'nueva-1234' } }), true);
    assert.equal(check('mutation M($p: String) { updateActiveAdministrator(input: { password: $p }) { id } }', { p: 'nueva-1234' }), true);
    // El perfil de Vendure envía `password: undefined` cuando el campo está vacío.
    assert.equal(check('mutation M($input: UpdateActiveAdministratorInput!) { updateActiveAdministrator(input: $input) { id } }', { input: { firstName: 'Ana' } }), false);
    assert.equal(check('mutation M($input: UpdateActiveAdministratorInput!) { updateActiveAdministrator(input: $input) { id } }', { input: { firstName: 'Ana', password: '' } }), false);
    assert.equal(check('mutation { changeActiveAdministratorPassword(currentPassword: "a", newPassword: "b") { success } }'), false);
    assert.equal(check('query { activeAdministrator { id } }'), false);
    // Revisión de la MR: fragmentos y valores por defecto de las variables no se saltan la regla.
    assert.equal(check('mutation { ...F } fragment F on Mutation { updateActiveAdministrator(input: { password: "nueva-1234" }) { id } }'), true);
    assert.equal(check('mutation { ... on Mutation { updateActiveAdministrator(input: { password: "nueva-1234" }) { id } } }'), true);
    assert.equal(check('mutation M($p: String = "nueva-1234") { updateActiveAdministrator(input: { password: $p }) { id } }', {}), true);
    assert.equal(check('mutation { ...F } fragment F on Mutation { updateActiveAdministrator(input: { firstName: "Ana" }) { id } }'), false);
    assert.equal(check('mutation { ...F } fragment F on Mutation { ...F }'), false, 'un fragmento circular no cuelga la revisión');
});

test('el formulario exige la actual, la nueva y una confirmación que coincida', () => {
    assert.equal(passwordChangeProblem({ current: '', next: 'nueva-1234', confirmation: 'nueva-1234' }), 'Escribe tu contraseña actual.');
    assert.match(passwordChangeProblem({ current: 'actual-123', next: 'corta', confirmation: 'corta' }), /entre 8 y 72/);
    assert.match(passwordChangeProblem({ current: 'actual-123', next: 'nueva-1234', confirmation: 'nueva-12345' }), /no coincide/);
    assert.match(passwordChangeProblem({ current: 'actual-123', next: 'actual-123', confirmation: 'actual-123' }), /distinta/);
    assert.equal(passwordChangeProblem({ current: 'actual-123', next: 'nueva-1234', confirmation: 'nueva-1234' }), null);
});

test('el perfil oculta el campo nativo de contraseña cuando está el bloque verificado', () => {
    const css = fs.readFileSync(path.join(__dirname, '../src/plugins/security/dashboard/administrator-password.css'), 'utf8');
    assert.match(css, /html\[data-verified-password-change\] \[data-slot="field"\]:has\(input#field-password\)/);
});

test('el superadministrador no ve «Imágenes» y el menú contraído tiene estilos propios', () => {
    const scope = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/dashboard/navigation-scope.css'), 'utf8');
    assert.match(scope, /\[data-superadmin-dashboard\] a\[href\$="\/image-storage"\]/);
    const theme = fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/dashboard/administration.css'), 'utf8');
    assert.match(theme, /\[data-collapsible="icon"\] \[data-sidebar="group-label"\] \{ opacity: 0;/);
    assert.match(theme, /\[data-collapsible="icon"\] \[data-sidebar="menu-button"\] \{ min-height: 0;/);
});

test('Perspectivas ordena las filas: métricas, resumen y últimos pedidos', () => {
    assert.deepEqual(orderInsightsWidgets(['metrics-widget', 'latest-orders-widget', 'orders-summary-widget', 'extra']), ['metrics-widget', 'orders-summary-widget', 'latest-orders-widget', 'extra']);
    assert.deepEqual(orderInsightsWidgets(['latest-orders-widget']), ['latest-orders-widget']);
});
