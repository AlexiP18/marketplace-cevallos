import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBaseUrl, runCampaign, summarize } from './http-latency-production.mjs';

async function fakeStore(handler) {
    const seen = [];
    const server = createServer(async (req, res) => {
        let body = '';
        for await (const chunk of req) body += chunk;
        seen.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
        handler(req, res, body ? JSON.parse(body) : null);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return { url: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise(resolve => server.close(resolve)) };
}

const catalog = { items: [{ id: '1', name: 'Botín cuero' }], totalItems: 1, totalModels: 1, workshops: [], filters: { talla: ['38'] }, elapsedMs: 1 };
const healthy = (req, res) => {
    if (req.url === '/es') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html><body>tienda</body></html>'); return; }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ data: { calzarteCatalog: catalog } }));
};

test('solo HTTPS sin credenciales; HTTP únicamente en loopback para pruebas', () => {
    assert.equal(checkBaseUrl('https://marketplace-cevallos.com').origin, 'https://marketplace-cevallos.com');
    assert.ok(checkBaseUrl('http://127.0.0.1:9'));
    assert.throws(() => checkBaseUrl('http://marketplace-cevallos.com'), /HTTPS/);
    assert.throws(() => checkBaseUrl('https://u:p@marketplace-cevallos.com'), /HTTPS/);
});

test('percentiles por rango más cercano y conteo de respuestas de 800 ms o más', () => {
    const times = Array.from({ length: 100 }, (_, i) => i + 1).concat([800, 1200]);
    const row = summarize('x', 5, times, 1000);
    assert.equal(row.samples, 102);
    assert.equal(row.p50Ms, 51);
    assert.equal(row.p95Ms, 97);
    assert.equal(row.maxMs, 1200);
    assert.equal(row.over800, 2);
    assert.equal(row.reqPerSec, 102);
});

test('mide 5 operaciones por nivel, solo lecturas anónimas', async () => {
    const store = await fakeStore(healthy);
    try {
        const report = await runCampaign({ baseUrl: store.url, levels: [1, 3], samples: 8, warmups: 2 });
        assert.equal(report.results.length, 10);
        assert.deepEqual(report.results.map(row => row.samples), Array(10).fill(8));
        assert.equal(report.samples, 80);
        assert.equal(report.over800, 0);
        assert.deepEqual(report.probe, { talla: '38', term: 'Botín', totalItems: 1, totalModels: 1 });
        // 1 sondeo + 2 niveles x 5 operaciones x (2 calentamientos + 8 muestras).
        assert.equal(store.seen.length, 1 + 2 * 5 * 10);
        for (const request of store.seen) {
            assert.equal(request.headers.authorization, undefined, 'sin credenciales');
            assert.ok(request.url === '/es' || request.url === '/shop-api');
            if (request.body) assert.match(request.body.query, /^query /, 'solo consultas, ninguna mutación');
        }
        const inputs = store.seen.filter(r => r.body).map(r => JSON.stringify(r.body.variables.input));
        assert.ok(inputs.includes('{"take":24,"inStock":true,"footwear":{"talla":"38"}}'));
        assert.ok(inputs.includes('{"take":24,"term":"Botín"}'));
        assert.ok(store.seen.filter(r => r.url === '/es').length >= 2 * (10 + 2));
    } finally { await store.close(); }
});

test('un error GraphQL, un estado distinto de 200 o una página incompleta detienen la medición', async () => {
    for (const [handler, message] of [
        [(req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ errors: [{ message: 'falla' }] })); }, /calzarteCatalog/],
        [(req, res) => { res.writeHead(502); res.end(); }, /HTTP 502/],
        [(req, res) => req.url === '/es' ? (res.writeHead(200, { 'content-type': 'text/html' }), res.end('<html>')) : healthy(req, res), /página HTML completa/],
    ]) {
        const store = await fakeStore(handler);
        try { await assert.rejects(runCampaign({ baseUrl: store.url, levels: [1], samples: 2, warmups: 0 }), message); }
        finally { await store.close(); }
    }
});

test('un catálogo vacío no se reporta como medición', async () => {
    const store = await fakeStore((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: { calzarteCatalog: { ...catalog, items: [] } } })); });
    try { await assert.rejects(runCampaign({ baseUrl: store.url, levels: [1], samples: 2, warmups: 0 }), /no tiene productos/); }
    finally { await store.close(); }
});

/** Tienda sana que empieza a responder 502 desde la solicitud número `from` (contando desde 1). */
function failingFrom(from) {
    let count = 0;
    return (req, res, body) => {
        if (++count >= from) { res.writeHead(502); res.end(); return; }
        healthy(req, res, body);
    };
}

test('un fallo a mitad de la medición entrega un informe parcial con las filas ya medidas', async () => {
    // Sondeo + 1 fila completa (2 calentamientos + 4 muestras) = 7 solicitudes; la 10.ª falla en la segunda fila.
    const store = await fakeStore(failingFrom(10));
    try {
        const error = await runCampaign({ baseUrl: store.url, levels: [1], samples: 4, warmups: 2 }).then(() => null, e => e);
        assert.match(error.message, /HTTP 502/);
        assert.equal(error.report.complete, false);
        assert.match(error.report.error, /HTTP 502/);
        assert.deepEqual(error.report.results.map(row => row.name), ['catálogo: portada (take 24)']);
        assert.equal(error.report.samples, 4);
        assert.equal(error.report.probe.term, 'Botín');
    } finally { await store.close(); }
});

test('al primer error los demás workers dejan de enviar solicitudes', async () => {
    // Sondeo + 2 calentamientos; solo la 6.ª solicitud (3.ª muestra) falla, con 4 workers y 200 muestras pendientes.
    let count = 0;
    const store = await fakeStore((req, res, body) => { if (++count === 6) { res.writeHead(502); res.end(); } else healthy(req, res, body); });
    try {
        await assert.rejects(runCampaign({ baseUrl: store.url, levels: [4], samples: 200, warmups: 2 }), /HTTP 502/);
        await new Promise(resolve => setTimeout(resolve, 50));
        assert.ok(store.seen.length <= 6 + 4, `se enviaron ${store.seen.length} solicitudes después del fallo`);
    } finally { await store.close(); }
});

test('una redirección no se sigue ni se mide como la tienda', async () => {
    const other = await fakeStore(healthy);
    const store = await fakeStore((req, res) => { res.writeHead(301, { location: `${other.url}${req.url}` }); res.end(); });
    try {
        await assert.rejects(runCampaign({ baseUrl: store.url, levels: [1], samples: 1, warmups: 0 }), /HTTP 301/);
        assert.equal(other.seen.length, 0);
    } finally { await store.close(); await other.close(); }
});

test('el job conserva el informe parcial como artefacto y termina con error', async () => {
    const store = await fakeStore(failingFrom(4));
    const dir = await mkdtemp(path.join(tmpdir(), 'rnf03-'));
    try {
        const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'http-latency-production.mjs');
        const output = path.join(dir, 'informe.json');
        const code = await new Promise(resolve => execFile(process.execPath, [script, output], { env: { ...process.env, CI_ENVIRONMENT_URL: '', PRODUCTION_URL: store.url } }, error => resolve(error ? error.code : 0)));
        assert.equal(code, 1);
        const report = JSON.parse(await readFile(output, 'utf8'));
        assert.equal(report.complete, false);
        assert.match(report.error, /HTTP 502/);
        assert.ok('runner' in report);
    } finally { await store.close(); await rm(dir, { recursive: true, force: true }); }
});

test('ECOMM-188: con continueOnError los errores HTTP se cuentan por fila y la medición sigue', async () => {
    // Sondeo + 2 calentamientos; la 6.ª y la 9.ª solicitudes fallan con 502.
    let count = 0;
    const store = await fakeStore((req, res, body) => { count++; if (count === 6 || count === 9) { res.writeHead(502); res.end(); } else healthy(req, res, body); });
    try {
        const report = await runCampaign({ baseUrl: store.url, levels: [1], samples: 10, warmups: 2, continueOnError: true, origin: 'el equipo local' });
        assert.equal(report.complete, true);
        assert.equal(report.results.length, 5);
        const first = report.results[0];
        assert.deepEqual([first.attempts, first.samples, first.errors], [10, 8, 2]);
        assert.equal(first.errorRate, 0.2);
        assert.equal(report.errors, 2);
        assert.equal(report.attempts, 50);
        assert.equal(report.samples, 48);
        assert.equal(report.errorMessages.length, 2);
        assert.match(report.scope, /desde el equipo local/);
    } finally { await store.close(); }
});

test('ECOMM-188: el tiempo del servidor (elapsedMs) se resume aparte del tiempo extremo a extremo', async () => {
    const store = await fakeStore(healthy);
    try {
        const report = await runCampaign({ baseUrl: store.url, levels: [1], samples: 4, warmups: 0 });
        const cover = report.results.find(row => row.name.startsWith('catálogo: portada'));
        assert.deepEqual([cover.serverSamples, cover.serverP50Ms, cover.serverP95Ms, cover.serverMaxMs], [4, 1, 1, 1]);
        const page = report.results.find(row => row.name.startsWith('tienda: página'));
        assert.deepEqual([page.serverSamples, page.serverP50Ms], [0, null]);
        assert.equal(report.results.find(row => row.name.startsWith('mixto')).serverSamples, 3);
        assert.equal(report.errors, 0);
    } finally { await store.close(); }
});
