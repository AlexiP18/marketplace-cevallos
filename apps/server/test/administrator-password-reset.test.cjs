// ECOMM-132: «¿Olvidaste tu contraseña?» del dashboard.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { AdministratorPasswordResetService, ADMIN_RESET_TTL_MS } = require('../src/plugins/security/administrator-password-reset.service');
const { RATE_LIMIT_RULES } = require('../src/plugins/security/rate-limit');

function fixture({ user = { id: 5 }, administrator = { id: 2, emailAddress: 'ana@taller.test' }, method, resetResult } = {}) {
    const calls = [];
    const sql = [];
    const builder = {
        innerJoinAndSelect() { return builder; },
        innerJoin(_entity, _alias, condition) { sql.push(condition); return builder; },
        where(condition, params) { sql.push(condition); calls.push(['token', params.token]); return builder; },
        andWhere(condition) { sql.push(condition); return builder; },
        getOne: async () => method,
    };
    const connection = {
        getRepository: (_ctx, type) => {
            if (type.name === 'Administrator') return { findOne: async () => administrator };
            if (type.name === 'NativeAuthenticationMethod') return { createQueryBuilder: () => builder, update: async (where, values) => calls.push(['update', where, values]) };
            throw Error(type.name);
        },
    };
    const users = {
        setPasswordResetToken: async (_ctx, email) => { calls.push(['issue', email]); return user; },
        resetPasswordByToken: async (_ctx, token, password) => { calls.push(['reset', token, password]); return resetResult ?? { id: 5 }; },
    };
    const sessions = { deleteSessionsByUser: async (_ctx, revoked) => calls.push(['revoke', revoked.id]) };
    const events = { publish: async event => calls.push(['event', event.constructor.name, event.administrator.emailAddress]) };
    return { calls, sql, service: new AdministratorPasswordResetService(connection, users, sessions, events) };
}
const ctx = { apiType: 'admin' };

test('pedir el enlace responde igual exista o no la cuenta, y solo avisa a administradores', async () => {
    let f = fixture();
    assert.equal(await f.service.request(ctx, '  ana@taller.test '), true);
    assert.deepEqual(f.calls, [['issue', 'ana@taller.test'], ['event', 'AdministratorPasswordResetEvent', 'ana@taller.test']]);
    f = fixture({ user: null });
    assert.equal(await f.service.request(ctx, 'nadie@calzarte.test'), true, 'correo inexistente: misma respuesta');
    assert.deepEqual(f.calls, [['issue', 'nadie@calzarte.test']]);
    f = fixture({ administrator: null });
    assert.equal(await f.service.request(ctx, 'ana@taller.test'), true);
    assert.equal(f.calls.some(([kind]) => kind === 'event'), false, 'sin administrador activo, sin correo');
    for (const email of ['', '   ', `${'a'.repeat(250)}@x.ec`]) {
        f = fixture();
        assert.equal(await f.service.request(ctx, email), true);
        assert.deepEqual(f.calls, [], 'no se toca la base con un correo vacío o demasiado largo');
    }
});

test('el enlace solo sirve a un administrador, vence en una hora y cierra las sesiones al usarse', async () => {
    let f = fixture({ method: undefined });
    assert.equal((await f.service.reset(ctx, 'tok', 'NuevaClave2026')).errorCode, 'INVALID_TOKEN');
    assert.ok(f.sql.some(condition => /administrator\.userId = user\.id AND administrator\.deletedAt IS NULL/.test(condition)), 'un token de cliente no sirve');
    assert.ok(f.sql.includes('user.deletedAt IS NULL'));

    f = fixture({ method: { id: 9, updatedAt: new Date(Date.now() - ADMIN_RESET_TTL_MS - 1000) } });
    assert.equal((await f.service.reset(ctx, 'tok', 'NuevaClave2026')).errorCode, 'EXPIRED_TOKEN');
    assert.deepEqual(f.calls.at(-1), ['update', { id: 9 }, { passwordResetToken: null }], 'el token vencido se borra');
    assert.equal(f.calls.some(([kind]) => kind === 'reset'), false);

    f = fixture({ method: { id: 9, updatedAt: new Date() } });
    assert.deepEqual(await f.service.reset(ctx, 'tok', 'NuevaClave2026'), { success: true, errorCode: null, message: null });
    assert.deepEqual(f.calls.slice(1), [['reset', 'tok', 'NuevaClave2026'], ['revoke', 5]]);

    f = fixture({ method: { id: 9, updatedAt: new Date() }, resetResult: { __typename: 'PasswordValidationError', errorCode: 'PASSWORD_VALIDATION_ERROR', message: 'x' } });
    const weak = await f.service.reset(ctx, 'tok', 'corta');
    assert.equal(weak.errorCode, 'PASSWORD_VALIDATION');
    assert.match(weak.message, /entre 8 y 72/);
    assert.equal(f.calls.some(([kind]) => kind === 'revoke'), false, 'sin cambio, sin cerrar sesiones');

    assert.equal((await fixture().service.reset(ctx, '', 'NuevaClave2026')).errorCode, 'INVALID_TOKEN');
    assert.equal((await fixture().service.reset(ctx, 'x'.repeat(201), 'NuevaClave2026')).errorCode, 'INVALID_TOKEN');
});

test('límite de intentos: por correo y por origen al pedir; fallos por origen al usar el enlace', () => {
    const request = RATE_LIMIT_RULES.requestAdministratorPasswordReset;
    assert.deepEqual(request.map(rule => [rule.limit, rule.countOn]), [[3, 'attempt'], [10, 'attempt']]);
    assert.equal(request[0].key({ emailAddress: ' Ana@Taller.test ' }, { ip: '1.2.3.4' }), 'ana@taller.test');
    assert.equal(request[1].key({}, { ip: '1.2.3.4' }), '1.2.3.4');
    assert.deepEqual(RATE_LIMIT_RULES.resetAdministratorPassword.map(rule => [rule.limit, rule.countOn]), [[10, 'failure']]);
});

test('dashboard: el enlace del correo abre «Nueva contraseña» y el formulario revisa antes de enviar', () => {
    const { passwordResetProblem, resetTokenFromHash, looksLikeEmail } = require('../src/plugins/security/dashboard/password-change-rules');
    const { emailLinks } = require('../src/plugins/notifications/email-format');
    const link = emailLinks({ storefrontUrl: 'https://tienda.test', dashboardUrl: 'https://tienda.test/dashboard' }).dashboardResetPassword('MjAyNg==_ABC');
    assert.equal(link, 'https://tienda.test/dashboard/login#restablecer=MjAyNg%3D%3D_ABC', 'el token va en el fragmento, que no llega al servidor');
    assert.equal(resetTokenFromHash(new URL(link).hash), 'MjAyNg==_ABC');
    for (const hash of ['', '#', '#restablecer=', '#otro=1', '#restablecer=%E0%A4%A', `#restablecer=${'x'.repeat(201)}`]) assert.equal(resetTokenFromHash(hash), null, hash);
    assert.match(passwordResetProblem({ next: 'corta', confirmation: 'corta' }), /entre 8 y 72/);
    assert.match(passwordResetProblem({ next: 'nueva-clave-1', confirmation: 'nueva-clave-2' }), /no coincide/);
    assert.equal(passwordResetProblem({ next: 'nueva-clave-1', confirmation: 'nueva-clave-1' }), null);
    assert.equal(looksLikeEmail(' ana@taller.test '), true);
    assert.equal(looksLikeEmail('ana@taller'), false);
});

test('dashboard: «¿Olvidaste tu contraseña?» va bajo el formulario de inicio de sesión', () => {
    const fs = require('node:fs');
    const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/security', file), 'utf8');
    assert.match(read('dashboard/index.tsx'), /login: \{ afterForm: \{ component: AdministratorPasswordRecovery \} \}/);
    const component = read('dashboard/password-recovery.tsx');
    assert.match(component, /event\.preventDefault\(\); event\.stopPropagation\(\);/, 'el envío del diálogo no dispara el inicio de sesión');
    assert.match(component, /window\.history\.replaceState\(/, 'el token sale de la barra de direcciones');
    assert.match(read('api/administrator-password.resolver.ts'), /@Allow\(Permission\.Public\)\s+requestAdministratorPasswordReset/);
});
