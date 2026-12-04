const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { AUTHENTICATION_MESSAGES_ES } = require('../src/plugins/security/authentication-messages');

test('ECOMM-148: cada mensaje en español reemplaza un error de autenticación que Vendure trae en inglés', () => {
    const english = require('@vendure/core/dist/i18n/messages/en.json').errorResult;
    const spanish = require('@vendure/core/dist/i18n/messages/es.json').errorResult ?? {};
    assert.ok(AUTHENTICATION_MESSAGES_ES.INVALID_CREDENTIALS_ERROR);
    for (const [code, message] of Object.entries(AUTHENTICATION_MESSAGES_ES)) {
        assert.ok(english[code], `${code} no es un error de Vendure`);
        assert.equal(spanish[code], undefined, `${code} ya tiene traducción en Vendure`);
        assert.notEqual(message, english[code]);
        assert.doesNotMatch(message, /\{\{|\{[a-z]/i, 'sin variables que Vendure no rellenaría');
    }
});
