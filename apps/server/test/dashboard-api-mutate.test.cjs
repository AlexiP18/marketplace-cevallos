const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../src/plugins');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(dir, entry.name)] : []);

// En el SDK del dashboard, `api.mutate(documento)` sin variables devuelve una función (para useMutation) y no envía
// nada: «Desconectar PayPal» (ECOMM-60) y «Volver a la tabla de referencia» (ECOMM-73) parecían funcionar sin hacerlo.
test('las mutaciones del dashboard que se ejecutan directamente pasan variables', () => {
    const offenders = [];
    for (const file of files(root).filter(file => file.includes(`${path.sep}dashboard${path.sep}`))) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(/await\s+api\.mutate\(\s*[A-Za-z_$][\w$]*\s*\)/g)) offenders.push(`${path.relative(root, file)}: ${match[0]}`);
    }
    assert.deepEqual(offenders, []);
});
