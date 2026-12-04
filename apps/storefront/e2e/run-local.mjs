/**
 * ECOMM-188: ejecuta la suite E2E contra el build de producción local, sin tocar la base de desarrollo.
 * Uso, desde la raíz: `npm run build && npm run test:e2e`.
 *
 * 1. Copia la base de desarrollo en una base temporal (`vendure_e2e_<marca>`), igual que test/run-isolated.cjs.
 * 2. Inicia la API compilada (apps/server/dist, con el dashboard compilado, no el Vite de desarrollo) y `next start` de la
 *    tienda en puertos propios. Las fotos salen de la API en 127.0.0.1, así que se permite esa IP en el optimizador.
 * 3. Ejecuta Playwright con E2E_BASE_URL (tienda) y E2E_DASHBOARD_URL (API y /dashboard).
 * 4. Detiene los procesos, borra la base temporal y las claves de Redis con su prefijo.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const server = path.join(root, 'apps/server'), storefront = path.join(root, 'apps/storefront');
const serverRequire = createRequire(path.join(server, 'package.json'));
serverRequire('dotenv').config({ path: path.join(server, '.env'), quiet: true });

const API_PORT = Number(process.env.E2E_API_PORT || 3200), WEB_PORT = Number(process.env.E2E_WEB_PORT || 3201);
const postgres = process.env.E2E_POSTGRES_CONTAINER || 'vendure-prueba-postgres_db-1';
const database = `vendure_e2e_${Date.now()}`, prefix = `e2e-${database}`;
const user = process.env.DB_USERNAME;

for (const [file, hint] of [[path.join(server, 'dist/index.js'), 'servidor'], [path.join(server, 'dist/dashboard/index.html'), 'dashboard'], [path.join(storefront, '.next/BUILD_ID'), 'tienda']]) {
    if (!existsSync(file)) throw new Error(`Falta el build de producción (${hint}: ${path.relative(root, file)}). Ejecuta primero \`npm run build\`.`);
}

const docker = (...args) => execFileSync('docker', args, { maxBuffer: 150 * 1024 * 1024 });
async function waitFor(url, child, log) {
    for (let tries = 0; tries < 1200; tries++) {
        if (child.exitCode !== null) throw new Error(`El proceso terminó antes de responder ${url}:\n${log()}`);
        try { if ((await fetch(url, { redirect: 'manual' })).status < 500) return; } catch { /* aún no escucha */ }
        await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error(`Sin respuesta de ${url}:\n${log()}`);
}
function start(command, args, cwd, env) {
    let output = '';
    const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', data => { output = (output + data).slice(-6000); });
    child.stderr.on('data', data => { output = (output + data).slice(-6000); });
    return { child, log: () => output };
}
async function stop(child) {
    if (!child || child.exitCode !== null) return;
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill('SIGTERM');
    await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 15000))]);
    if (child.exitCode === null) child.kill('SIGKILL');
}

let api, web, status = 1;
docker('exec', postgres, 'createdb', '-U', user, database);
try {
    const dump = docker('exec', postgres, 'pg_dump', '-U', user, process.env.DB_NAME);
    const restored = spawnSync('docker', ['exec', '-i', postgres, 'psql', '-q', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', database], { input: dump, maxBuffer: 150 * 1024 * 1024 });
    if (restored.status !== 0) throw new Error(restored.stderr?.toString());
    console.log(`E2E: base temporal ${database}; API en :${API_PORT}, tienda en :${WEB_PORT}`);
    // Un puerto sin servidor para Vite: el plugin del dashboard sirve dist/dashboard aunque haya un Vite de desarrollo en 5173.
    const vitePort = Number(process.env.E2E_UNUSED_VITE_PORT || API_PORT + 2);
    if (await fetch(`http://127.0.0.1:${vitePort}`).then(() => true, () => false)) throw new Error(`El puerto ${vitePort} debe estar libre (E2E_UNUSED_VITE_PORT).`);
    api = start(process.execPath, ['dist/index.js'], server, { DB_NAME: database, PORT: String(API_PORT), REDIS_PREFIX: prefix, DASHBOARD_VITE_PORT: String(vitePort) });
    await waitFor(`http://127.0.0.1:${API_PORT}/dashboard/login`, api.child, api.log);
    web = start(process.execPath, [serverRequire.resolve('next/dist/bin/next', { paths: [storefront] }), 'start', '-p', String(WEB_PORT)], storefront, {
        NODE_ENV: 'production', VENDURE_SHOP_API_URL: `http://127.0.0.1:${API_PORT}/shop-api`,
        // Las fotos salen de la API local (127.0.0.1); en producción vienen del dominio público.
        STOREFRONT_ALLOW_LOCAL_IMAGES: '1',
    });
    await waitFor(`http://127.0.0.1:${WEB_PORT}/es`, web.child, web.log);
    const run = spawnSync(process.execPath, [serverRequire.resolve('@playwright/test/cli', { paths: [storefront] }), 'test', ...process.argv.slice(2)], {
        cwd: storefront, stdio: 'inherit',
        env: { ...process.env, E2E_BASE_URL: `http://localhost:${WEB_PORT}`, E2E_DASHBOARD_URL: `http://localhost:${API_PORT}` },
    });
    status = run.status ?? 1;
} catch (error) {
    console.error(error.message);
} finally {
    await stop(web?.child);
    await stop(api?.child);
    docker('exec', postgres, 'dropdb', '--force', '-U', user, database);
    const Redis = serverRequire('ioredis');
    const redis = new Redis({ host: process.env.REDIS_HOST || '127.0.0.1', port: Number(process.env.REDIS_PORT || 6479), password: process.env.REDIS_PASSWORD || undefined });
    try {
        let cursor = '0';
        do {
            const [next, keys] = await redis.scan(cursor, 'MATCH', `${prefix}:*`, 'COUNT', 500);
            cursor = next;
            if (keys.length) await redis.unlink(...keys);
        } while (cursor !== '0');
    } finally { await redis.quit(); }
}
process.exit(status);
