import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyDeployment } from './verify-deployment.mjs';

const revision = 'a'.repeat(40);
const execution = { exit_code: 0, output: `${revision}\n` };
const base = 'https://cevallos-marketplace.nyc.boxd.sh';
const response = (url, overrides = {}) => ({
    ok: true, status: 200, url: String(url),
    headers: new Headers({ 'content-type': String(url).endsWith('/shop-api') ? 'application/json' : 'text/html' }),
    json: async () => ({ data: { __typename: 'Query' } }),
    ...overrides,
});

test('confirma la revisión, los servicios y las tres rutas, incluida la consulta GraphQL', async () => {
    const requests = [];
    const result = await verifyDeployment(revision, execution, base, async (url, options) => {
        requests.push({ path: url.pathname, options });
        return response(url);
    });
    assert.equal(result.services, 'active');
    assert.deepEqual(requests.map(r => r.path).sort(), ['/', '/dashboard', '/shop-api']);
    const api = requests.find(r => r.path === '/shop-api').options;
    assert.equal(api.method, 'POST');
    assert.equal(JSON.parse(api.body).query, '{ __typename }');
    assert.equal(api.headers['Apollo-Require-Preflight'], 'true');
});

test('rechaza SHA distinto o servicios fallidos antes de consultar HTTP', async () => {
    const unexpected = () => assert.fail('No debe realizar peticiones HTTP');
    await assert.rejects(verifyDeployment('incorrecto', execution, base, unexpected), /SHA/);
    await assert.rejects(verifyDeployment(revision, { exit_code: 1 }, base, unexpected), /servicios/);
    await assert.rejects(verifyDeployment(revision, { exit_code: 0, output: 'b'.repeat(40) }, base, unexpected), /no coincide/);
    await assert.rejects(verifyDeployment(revision, execution, 'http://example.com', unexpected), /HTTPS/);
});

for (const [name, overrides] of [
    ['HTTP fallido', { ok: false, status: 503 }],
    ['redirección externa', { url: 'https://otro.example.com/' }],
    ['HTML en la API', { headers: new Headers({ 'content-type': 'text/html' }) }],
    ['errores GraphQL', { json: async () => ({ data: { __typename: 'Query' }, errors: [{ message: 'Error' }] }) }],
    ['respuesta GraphQL incompleta', { json: async () => ({ data: {} }) }],
]) {
    test(`rechaza ${name} aunque las otras rutas respondan`, async () => {
        let attempts = 0;
        await assert.rejects(verifyDeployment(revision, execution, base, async url => {
            if (url.pathname === '/shop-api') attempts++;
            return response(url, url.pathname === '/shop-api' ? overrides : {});
        }));
        assert.equal(attempts, name === 'HTTP fallido' ? 3 : 1);
    });
}

test('recupera un arranque transitorio con reintentos acotados por ruta', async () => {
    const attempts = {};
    const result = await verifyDeployment(revision, execution, base, async url => {
        attempts[url.pathname] = (attempts[url.pathname] || 0) + 1;
        if (url.pathname === '/shop-api') {
            if (attempts[url.pathname] === 1) throw new Error('Conexión interrumpida');
            if (attempts[url.pathname] === 2) return response(url, { ok: false, status: 502 });
        }
        return response(url);
    });
    assert.equal(result.shopApi.status, 200);
    assert.deepEqual(attempts, { '/': 1, '/dashboard': 1, '/shop-api': 3 });
});

test('propaga una interrupción de red o timeout', async () => {
    await assert.rejects(verifyDeployment(revision, execution, base, async () => {
        throw new Error('Timeout');
    }), /Timeout/);
});

test('la consulta remota exige cada servicio activo y no emite un SHA si uno falla', () => {
    const directory = mkdtempSync(join(tmpdir(), 'cevallos-boxd-probe-'));
    try {
        const setup = join(directory, 'setup.sh');
        writeFileSync(setup, `sudo() { [[ "$*" == "systemctl is-active --quiet "* ]] || return 99; [[ "$4" != "$FAILED_SERVICE" ]]; }\ncat() { printf '%s\\n' "$EXPECTED_REVISION"; }\n`);
        for (const failed of ['', 'cevallos-api', 'cevallos-worker', 'cevallos-admission', 'cevallos-storefront']) {
            const result = spawnSync('bash', [fileURLToPath(new URL('./probe-deployment.sh', import.meta.url))], {
                encoding: 'utf8',
                env: { ...process.env, BASH_ENV: setup, FAILED_SERVICE: failed, EXPECTED_REVISION: revision },
            });
            assert.equal(result.status === 0, failed === '', result.stderr);
            assert.equal(result.stdout.trim(), failed ? '' : revision);
        }
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});
