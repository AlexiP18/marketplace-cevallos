/**
 * ECOMM-182 (RNF-03): tiempos HTTP de catálogo (/shop-api) y lectura QR (/admin-api) sobre una copia temporal de PostgreSQL.
 * Uso: HTTP_REPORT=<archivo.json> node test/run-isolated.cjs http-latency.campaign.ts
 * La API se ejecuta compilada (dist) en su propio proceso; el cliente mantiene 1, 5 y 10 solicitudes simultáneas, sin pausa.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { bootstrapWorker, ChannelService, NativeAuthenticationMethod, RequestContextService, runMigrations, TransactionalConnection } from '@vendure/core';
import { PasswordCipher } from '@vendure/core/dist/service/helpers/password-cipher/password-cipher';
import { config } from '../src/vendure-config';
import { SellerProfile } from '../src/plugins/multivendor/entities/seller-profile.entity';
import { LabelCodeService } from '../src/plugins/labeling/services/label-code.service';

const PORT = Number(process.env.HTTP_API_PORT || 3998), SAMPLES = 150, LEVELS = [1, 5, 10];

async function main() {
    const database = process.env.MARKETPLACE_TEST_DB || '';
    assert.match(database, /^vendure_mq_test_\d+$/, 'Se requiere una copia temporal de PostgreSQL');
    assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'));
    (config.dbConnectionOptions as any).database = database;
    await runMigrations(config);
    const worker = await bootstrapWorker(config), app = worker.app, connection = app.get(TransactionalConnection);
    const cwd = path.resolve(__dirname, '..');
    const api = spawn(process.execPath, [path.join(cwd, 'dist/index.js')], { cwd, env: { ...process.env, DB_NAME: database, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; api.stdout!.on('data', data => { log = (log + data).slice(-4000); }); api.stderr!.on('data', data => { log = (log + data).slice(-4000); });
    try {
        for (let tries = 0; !/now running on port/i.test(log); tries++) { assert.ok(tries < 1200 && api.exitCode === null, log); await new Promise(resolve => setTimeout(resolve, 100)); }
        const profile = await connection.rawConnection.getRepository(SellerProfile).createQueryBuilder('sp').innerJoinAndSelect('sp.channel', 'channel').innerJoinAndSelect('sp.administrator', 'admin').innerJoinAndSelect('admin.user', 'user')
            .where(`sp.status = 'ACTIVE' AND EXISTS (SELECT 1 FROM product_variant_channels_channel vc JOIN product_variant v ON v.id = vc."productVariantId" AND v."deletedAt" IS NULL WHERE vc."channelId" = channel.id)`).orderBy('sp.id').getOneOrFail();
        const ctx = await app.get(RequestContextService).create({ apiType: 'admin', channelOrToken: (await app.get(ChannelService).findOne(await app.get(RequestContextService).create({ apiType: 'admin' }), profile.channel.id))! });
        const password = randomUUID();
        await connection.rawConnection.getRepository(NativeAuthenticationMethod).update({ user: { id: profile.administrator.user.id } } as never, { passwordHash: await app.get(PasswordCipher).hash(password) });
        const [variant] = await connection.rawConnection.query(`SELECT v.id FROM product_variant v JOIN product_variant_channels_channel vc ON vc."productVariantId" = v.id AND vc."channelId" = $1 WHERE v."deletedAt" IS NULL ORDER BY v.id LIMIT 1`, [profile.channel.id]);
        const batch = randomUUID(), codes = await app.get(LabelCodeService).issueMany(ctx, variant.id, batch, 0, SAMPLES);
        await app.get(LabelCodeService).complete(ctx, batch);
        let token = '';
        async function call(endpoint: string, query: string, variables: object, headers: Record<string, string> = {}) {
            const start = performance.now();
            const response = await fetch(`http://127.0.0.1:${PORT}/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Apollo-Require-Preflight': 'true', ...headers }, body: JSON.stringify({ query, variables }) });
            const body: any = await response.json();
            const ms = performance.now() - start;
            token = response.headers.get('vendure-auth-token') || token;
            assert.equal(response.status, 200, JSON.stringify(body)); assert.equal(body.errors, undefined, JSON.stringify(body.errors));
            return { ms, data: body.data };
        }
        const login = await call('admin-api', 'mutation ($u: String!, $p: String!) { login(username: $u, password: $p) { __typename ... on ErrorResult { message } } }', { u: profile.administrator.user.identifier, p: password });
        assert.equal(login.data.login.__typename, 'CurrentUser', JSON.stringify(login.data));
        const staff = { Authorization: `Bearer ${token}`, 'vendure-token': profile.channel.token };
        const catalogQuery = `query ($input: SearchInput!) { calzarteCatalog(input: $input) { items { id productId sku name slug image priceWithTax currency stockAvailable channelCode workshop size lengthMm color material sole } totalItems totalModels workshops { code name } filters { talla color capellada suela } elapsedMs } }`;
        const { data: probe } = await call('shop-api', catalogQuery, { input: { take: 24 } });
        const talla = probe.calzarteCatalog.filters.talla[0], term = probe.calzarteCatalog.items[0].name.split(' ')[0];
        const operations: Record<string, (index: number) => Promise<{ ms: number; data: any }>> = {
            'catálogo: portada (take 24)': () => call('shop-api', catalogQuery, { input: { take: 24 } }),
            'catálogo: filtro de talla e inStock': () => call('shop-api', catalogQuery, { input: { take: 24, inStock: true, footwear: { talla } } }),
            'catálogo: búsqueda por término': () => call('shop-api', catalogQuery, { input: { take: 24, term } }),
            'QR: warehouseScanLookup': async index => { const result = await call('admin-api', 'query ($code: String!) { warehouseScanLookup(code: $code) { variantId sku source } }', { code: codes[index % codes.length] }, staff); assert.equal(result.data.warehouseScanLookup.source, 'LABEL_QR'); return result; },
            'mixto: 3 catálogo + 1 QR': index => Object.values(operations)[index % 4](index),
        };
        const results: any[] = [], loadBefore = os.loadavg(), measuredAt = new Date().toISOString();
        for (const concurrency of LEVELS) for (const [name, run] of Object.entries(operations)) {
            for (let index = 0; index < 10; index++) await run(index);
            const times: number[] = []; let next = 0;
            const start = performance.now();
            await Promise.all(Array.from({ length: concurrency }, async () => { while (next < SAMPLES) times.push((await run(next++)).ms); }));
            const wall = performance.now() - start, sorted = times.sort((a, b) => a - b), at = (q: number) => sorted[Math.ceil(sorted.length * q) - 1];
            results.push({ name, samples: sorted.length, concurrency, reqPerSec: sorted.length / wall * 1000, p50Ms: at(.5), p95Ms: at(.95), p99Ms: at(.99), maxMs: sorted[sorted.length - 1], over800: sorted.filter(ms => ms >= 800).length });
        }
        const report = { measuredAt, finishedAt: new Date().toISOString(), scope: `HTTP extremo a extremo en loopback contra la API compilada (dist), sin proxy ni TLS. Copia de la base de desarrollo, 1, 5 y 10 solicitudes simultáneas sin pausa entre solicitudes, 10 calentamientos por operación y nivel.`, thresholdMs: 800, dbPoolMax: Number(process.env.DB_POOL_MAX) || 10, loadBefore, loadAfter: os.loadavg(), results };
        console.log(`HTTP_RESULT ${JSON.stringify(report)}`);
        if (process.env.HTTP_REPORT) writeFileSync(process.env.HTTP_REPORT, JSON.stringify(report, null, 2) + '\n');
    } finally {
        if (api.exitCode === null) { const exited = once(api, 'exit'); api.kill('SIGTERM'); await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 15000))]); if (api.exitCode === null) api.kill('SIGKILL'); }
        await app.close();
    }
}
main().then(() => process.exit(), error => { console.error(error); process.exit(1); });
