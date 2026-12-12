const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { ESLint } = require('eslint');

// ECOMM-208: «Gestionar variantes» llamaba a un hook después de los `return` de carga y React cerraba la página con
// «Rendered more hooks than during the previous render». Ni los tipos ni las pruebas de funciones puras lo detectan.
test('las pantallas del dashboard cumplen las reglas de los hooks de React', async () => {
    const eslint = new ESLint({
        cwd: path.join(__dirname, '..'),
        overrideConfigFile: true,
        overrideConfig: [{
            files: ['**/*.ts', '**/*.tsx'],
            languageOptions: { parser: require('@typescript-eslint/parser'), parserOptions: { ecmaFeatures: { jsx: true } } },
            linterOptions: { reportUnusedDisableDirectives: 'off' },
            plugins: { 'react-hooks': require('eslint-plugin-react-hooks') },
            rules: { 'react-hooks/rules-of-hooks': 'error' },
        }],
    });
    const results = await eslint.lintFiles(['src/plugins/**/dashboard/**/*.{ts,tsx}']);
    assert.ok(results.length > 50, 'se revisan las pantallas del dashboard');
    const errors = results.flatMap(result => result.messages.map(message => `${path.relative(path.join(__dirname, '..'), result.filePath)}:${message.line} ${message.message}`));
    assert.deepEqual(errors, []);
});
