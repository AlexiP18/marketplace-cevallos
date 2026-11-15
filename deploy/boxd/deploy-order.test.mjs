import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const script = new URL('./deploy.sh', import.meta.url);
const source = readFileSync(script, 'utf8');
const at = (text) => {
    const index = source.indexOf(text);
    assert.notEqual(index, -1, `deploy.sh no contiene: ${text}`);
    return index;
};

test('deploy.sh tiene sintaxis válida', () => {
    execFileSync('bash', ['-n', script.pathname]);
});

// ECOMM-71: el prerenderizado de la tienda consulta la Shop API; debe compilarse contra la API nueva ya activada.
test('la tienda se compila después de activar y arrancar la API nueva', () => {
    const order = [
        'npx vendure build all',
        'sudo systemctl stop cevallos-worker cevallos-admission cevallos-api',
        'pg_dump',
        'ln -sfnT "$release" "$live"',
        'sudo systemctl start cevallos-api',
        "API no disponible tras activar",
        'npm run build -w storefront',
        'sudo systemctl restart cevallos-storefront',
        'deployed-revision',
    ].map(at);
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.equal(source.split('npm run build -w storefront').length, 2, 'la tienda se compila una sola vez');
});

test('los Workers vuelven antes de compilar la tienda y la revisión solo se registra al final', () => {
    assert.ok(at('sudo systemctl restart cevallos-worker cevallos-admission\n') < at('npm run build -w storefront'));
    assert.ok(at('stopped=true') < at('npm run build -w storefront'), 'un fallo del build de la tienda activa el rollback');
});
