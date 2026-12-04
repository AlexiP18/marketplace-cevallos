/**
 * ECOMM-182 (RNF-03): tiempos HTTP de la tienda pública en producción, medidos desde un runner de GitLab.
 * Solo lecturas anónimas: la portada del catálogo, un filtro, una búsqueda en /shop-api y la página /es de la tienda.
 * No inicia sesión, no crea pedidos ni etiquetas y no usa credenciales. La medición local equivalente es
 * apps/server/test/http-latency.campaign.ts; aquí se suman la red pública, TLS, nginx y la tienda Next.js.
 * Uso: node deploy/production/http-latency-production.mjs <informe.json>
 */
import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

export const THRESHOLD_MS = 800;
export const LEVELS = [1, 5, 10];
export const SAMPLES = 150;
export const WARMUPS = 10;

const CATALOG_QUERY = 'query ($input: SearchInput!) { calzarteCatalog(input: $input) { items { id productId sku name slug image priceWithTax currency stockAvailable channelCode workshop size lengthMm color material sole } totalItems totalModels workshops { code name } filters { talla color capellada suela } elapsedMs } }';

/** Producción solo por HTTPS y sin credenciales en la URL; las pruebas usan un servidor local por HTTP. */
export function checkBaseUrl(value) {
    const url = new URL(value);
    const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
    if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password) {
        throw new Error('La medición requiere una URL HTTPS sin credenciales');
    }
    return url;
}

/** Percentil por rango más cercano, igual que la campaña local. */
export function summarize(name, concurrency, times, wallMs) {
    const sorted = [...times].sort((a, b) => a - b);
    const at = q => sorted[Math.ceil(sorted.length * q) - 1];
    return {
        name, samples: sorted.length, concurrency, reqPerSec: sorted.length / wallMs * 1000,
        p50Ms: at(0.5), p95Ms: at(0.95), p99Ms: at(0.99), maxMs: sorted[sorted.length - 1],
        over800: sorted.filter(ms => ms >= THRESHOLD_MS).length,
    };
}

export async function runCampaign({ baseUrl, levels = LEVELS, samples = SAMPLES, warmups = WARMUPS, request = fetch, log = () => {} }) {
    const base = checkBaseUrl(baseUrl);

    async function timed(path, init, check) {
        const start = performance.now();
        // Sin seguir redirecciones: una respuesta 3xx o de otro origen no se mide como si fuera la tienda.
        const response = await request(new URL(path, base), { ...init, redirect: 'manual', signal: AbortSignal.timeout(15000) });
        const body = await response.text();
        const ms = performance.now() - start;
        if (response.status !== 200) throw new Error(`${path}: HTTP ${response.status}`);
        if (response.url && new URL(response.url).origin !== base.origin) throw new Error(`${path}: respondió otro origen (${new URL(response.url).origin})`);
        return { ms, data: check(body, response) };
    }
    const catalog = input => timed('/shop-api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Apollo-Require-Preflight': 'true' },
        body: JSON.stringify({ query: CATALOG_QUERY, variables: { input } }),
    }, body => {
        const result = JSON.parse(body);
        if (result.errors?.length || !result.data?.calzarteCatalog) throw new Error(`calzarteCatalog: ${JSON.stringify(result.errors ?? result)}`);
        return result.data.calzarteCatalog;
    });
    const page = () => timed('/es', { headers: { Accept: 'text/html' } }, (body, response) => {
        if (!(response.headers.get('content-type') || '').includes('text/html') || !body.includes('</html>')) throw new Error('/es: la tienda no devolvió una página HTML completa');
        return null;
    });

    const results = [], measuredAt = new Date().toISOString();
    const report = extra => ({
        measuredAt, finishedAt: new Date().toISOString(), baseUrl: base.origin, thresholdMs: THRESHOLD_MS,
        scope: `HTTPS extremo a extremo contra producción desde un runner de GitLab: red pública, TLS, nginx, API y tienda Next.js. Solo lecturas anónimas; ${levels.join(', ')} solicitudes simultáneas sin pausa, ${warmups} calentamientos por operación y nivel. El QR de bodega no se mide aquí porque requiere sesión de personal.`,
        samples: results.reduce((sum, row) => sum + row.samples, 0), over800: results.reduce((sum, row) => sum + row.over800, 0),
        ...extra, results,
    });
    let probeInfo = null;
    try {
        const { data: probe } = await catalog({ take: 24 });
        if (!probe.items.length) throw new Error('El catálogo público de producción no tiene productos: no hay qué medir');
        const talla = probe.filters.talla?.[0], term = probe.items[0].name.split(' ')[0];
        probeInfo = { talla: talla ?? null, term, totalItems: probe.totalItems, totalModels: probe.totalModels };
        const catalogOps = [
            ['catálogo: portada (take 24)', () => catalog({ take: 24 })],
            ['catálogo: filtro de talla e inStock', () => catalog({ take: 24, inStock: true, ...(talla ? { footwear: { talla } } : {}) })],
            ['catálogo: búsqueda por término', () => catalog({ take: 24, term })],
        ];
        const operations = [
            ...catalogOps,
            ['tienda: página /es (HTML)', page],
            ['mixto: 3 catálogo + 1 página', index => (index % 4 === 3 ? page() : catalogOps[index % 4][1]())],
        ];

        for (const concurrency of levels) for (const [name, run] of operations) {
            for (let index = 0; index < warmups; index++) await run(index);
            const times = [];
            let next = 0, failed = false;
            const start = performance.now();
            // Al primer error los demás workers dejan de enviar solicitudes.
            await Promise.all(Array.from({ length: concurrency }, async () => {
                while (!failed && next < samples) {
                    try { times.push((await run(next++)).ms); } catch (error) { failed = true; throw error; }
                }
            }));
            const row = summarize(name, concurrency, times, performance.now() - start);
            log(row);
            results.push(row);
        }
    } catch (error) {
        // Informe parcial con las filas ya medidas, para que el artefacto exista aunque la medición se corte.
        error.report = report({ probe: probeInfo, complete: false, error: error.message });
        throw error;
    }
    return report({ probe: probeInfo, complete: true });
}

async function main() {
    const [output] = process.argv.slice(2);
    if (!output) throw new Error('Uso: node http-latency-production.mjs <informe.json>');
    const baseUrl = process.env.CI_ENVIRONMENT_URL || process.env.PRODUCTION_URL || 'https://marketplace-cevallos.com';
    const fmt = value => value.toFixed(1).padStart(7);
    const runner = { description: process.env.CI_RUNNER_DESCRIPTION || null, jobUrl: process.env.CI_JOB_URL || null, commit: process.env.CI_COMMIT_SHA || null };
    let report;
    try {
        report = await runCampaign({
            baseUrl,
            log: row => console.log(`${String(row.concurrency).padStart(2)} ${row.name.padEnd(38)} ${fmt(row.reqPerSec)} req/s p50${fmt(row.p50Ms)} p95${fmt(row.p95Ms)} p99${fmt(row.p99Ms)} máx${fmt(row.maxMs)}  ${row.over800}/${row.samples}`),
        });
    } catch (error) {
        if (error.report) await writeFile(output, JSON.stringify({ ...error.report, runner }, null, 2) + '\n');
        throw error;
    }
    await writeFile(output, JSON.stringify({ ...report, runner }, null, 2) + '\n');
    console.log(`Total: ${report.over800}/${report.samples} respuestas de ${THRESHOLD_MS} ms o más`);
    if (report.over800 > 0) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
