/**
 * ECOMM-188 (RNF-03): tiempo base de red hacia la tienda pública, con `curl -w`, para separar la red pública
 * (DNS, TCP y TLS) del tiempo del servidor. Cada muestra es un proceso de curl nuevo: resuelve el nombre, abre TCP y
 * negocia TLS desde cero (el resolvedor del sistema puede responder el DNS desde su caché).
 * Mide dos solicitudes de solo lectura: GET /es y POST /shop-api con `{ __typename }`, la consulta GraphQL más corta.
 * Uso: node deploy/production/network-baseline.mjs <informe.json> [muestras=5]
 */
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checkBaseUrl } from './http-latency-production.mjs';

const run = promisify(execFile);
const FORMAT = '{"dns":%{time_namelookup},"connect":%{time_connect},"tls":%{time_appconnect},"ttfb":%{time_starttransfer},"total":%{time_total},"status":%{http_code},"ip":"%{remote_ip}","http":"%{http_version}"}';

/** Convierte las marcas acumuladas de curl (segundos desde el inicio) en fases separadas, en milisegundos. */
export function phases(raw) {
    const ms = value => value * 1000;
    return {
        status: raw.status, remoteIp: raw.ip, httpVersion: raw.http,
        dnsMs: ms(raw.dns), tcpMs: ms(raw.connect - raw.dns), tlsMs: ms(raw.tls - raw.connect),
        handshakeMs: ms(raw.tls), serverAndTransferMs: ms(raw.ttfb - raw.tls), ttfbMs: ms(raw.ttfb), totalMs: ms(raw.total),
    };
}

export function stats(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return {
        n: sorted.length, min: sorted[0], max: sorted[sorted.length - 1],
        median: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
        mean: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    };
}

async function sample(base, target) {
    const args = ['--silent', '--show-error', '--http1.1', '--max-time', '15', '--output', '/dev/null', '--write-out', FORMAT];
    if (target === 'shop-api') args.push('--request', 'POST', '--header', 'Content-Type: application/json', '--header', 'Apollo-Require-Preflight: true', '--data', '{"query":"{ __typename }"}');
    const { stdout } = await run('curl', [...args, new URL(target === 'shop-api' ? '/shop-api' : '/es', base).href]);
    return phases(JSON.parse(stdout));
}

async function main() {
    const [output, count = '5'] = process.argv.slice(2);
    if (!output) throw new Error('Uso: node network-baseline.mjs <informe.json> [muestras]');
    const base = checkBaseUrl(process.env.PRODUCTION_URL || 'https://marketplace-cevallos.com');
    const { stdout: version } = await run('curl', ['--version']);
    const report = { measuredAt: new Date().toISOString(), baseUrl: base.origin, curl: version.split('\n')[0], targets: {} };
    for (const target of ['es', 'shop-api']) {
        const samples = [];
        for (let index = 0; index < Number(count); index++) samples.push(await sample(base, target));
        const keys = ['dnsMs', 'tcpMs', 'tlsMs', 'handshakeMs', 'serverAndTransferMs', 'ttfbMs', 'totalMs'];
        report.targets[target] = { samples, summary: Object.fromEntries(keys.map(key => [key, stats(samples.map(row => row[key]))])) };
        const s = report.targets[target].summary;
        console.log(`${target.padEnd(8)} DNS ${s.dnsMs.median.toFixed(1)} TCP ${s.tcpMs.median.toFixed(1)} TLS ${s.tlsMs.median.toFixed(1)} servidor+transferencia ${s.serverAndTransferMs.median.toFixed(1)} total ${s.totalMs.median.toFixed(1)} ms (medianas, n=${s.totalMs.n}); estados ${[...new Set(samples.map(row => row.status))].join(',')}`);
    }
    report.finishedAt = new Date().toISOString();
    await writeFile(output, JSON.stringify(report, null, 2) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
