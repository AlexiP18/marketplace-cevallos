const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

// TypeORM carga cada exportación de un archivo de migración como migración y exige que su nombre termine en un
// timestamp de 13 dígitos; si no, runMigrations falla y no aplica ninguna (pasó en producción con ECOMM-107).
test('los archivos de migración solo exportan clases de migración con timestamp', () => {
    const dir = path.join(__dirname, '../src/migrations');
    for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.ts'))) {
        const exports = require(path.join(dir, file));
        const entries = Object.entries(exports).filter(([key]) => key !== '__esModule');
        assert.ok(entries.length, `${file} no exporta ninguna migración`);
        for (const [name, value] of entries) {
            assert.equal(typeof value, 'function', `${file}: «${name}» no es una clase`);
            assert.match(name, /\d{13}$/, `${file}: «${name}» no termina en un timestamp; TypeORM la rechazaría`);
            assert.equal(typeof value.prototype?.up, 'function', `${file}: «${name}» no tiene up()`);
        }
    }
});
