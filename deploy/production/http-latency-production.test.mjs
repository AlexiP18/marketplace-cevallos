import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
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
