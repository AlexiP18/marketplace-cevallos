/**
 * ECOMM-182 (RNF-MV-01, RNF-MV-03 por HTTP): campaña k6 autenticada sobre una copia temporal de PostgreSQL y un prefijo
 * Redis aislado. Uso: K6_OUT=<carpeta> K6_REPETITIONS=3 node test/run-isolated.cjs k6-reservation.campaign.ts
 * La API y los Workers `admission` y `general` corren en procesos separados, como en producción.
 *
 * Escala (RNF-MV-01, 500 y 1000 VUs): K6_VUS_LIST=500,1000 K6_SCRIPT=02_race_condition_escalado_autenticado.js
 * K6_SQL_FILE=k6-escalado-sql-check.txt. Por cada nivel corre «escaso» (K6_SCARCE_STOCK pares) y «suficiente» (un par
 * por VU). El calentamiento corre una vez, con el primer nivel, y queda fuera del dictamen.
 */
import assert from 'node:assert/strict';
import { ChildProcess, execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bootstrapWorker, ChannelService, CustomerService, ProductService, ProductVariantService, RequestContextService, runMigrations, TransactionalConnection, User } from '@vendure/core';
import { GlobalFlag } from '@vendure/common/lib/generated-types';
import { config } from '../src/vendure-config';
import { MarketplacePlugin } from '../src/plugins/marketplace/marketplace.plugin';
import { LabelingPlugin } from '../src/plugins/labeling/labeling.plugin';
import { StatisticsPlugin } from '../src/plugins/statistics/statistics.plugin';
import { ReservationService } from '../src/plugins/marketplace/reservation.service';
import { WarehouseService } from '../src/plugins/warehouse/services/warehouse.service';
import { receiveOnShelf } from './support/receive-on-shelf';

const K6_IMAGE = process.env.K6_IMAGE || 'grafana/k6:1.4.0';
const PASSWORD = 'Prueba-2026', PORT = Number(process.env.K6_API_PORT || 3999);
const LEVELS = (process.env.K6_VUS_LIST || '100').split(',').map(Number);
assert.ok(LEVELS.length && LEVELS.every(level => Number.isInteger(level) && level > 0), 'K6_VUS_LIST: números enteros separados por coma');
const SCRIPT = process.env.K6_SCRIPT || '01_race_condition_100vus_autenticado.js';
assert.match(SCRIPT, /^0\d_[\w-]+\.js$/, 'K6_SCRIPT: un guion de test/k6');
const SCARCE = Number(process.env.K6_SCARCE_STOCK || 3);
const scenariosFor = (vus: number, first: boolean) => [
    ...(first ? [{ name: 'calentamiento', stock: vus, warmup: true }] : []),
    { name: 'escaso', stock: SCARCE, warmup: false }, { name: 'suficiente', stock: vus, warmup: false },
];

async function main() {
    const database = process.env.MARKETPLACE_TEST_DB || '';
    assert.match(database, /^vendure_mq_test_\d+$/, 'Se requiere una copia temporal de PostgreSQL');
    assert.ok(process.env.REDIS_PREFIX?.startsWith('mq-test-'), 'Se requiere un prefijo Redis de prueba');
    const out = path.resolve(process.env.K6_OUT || 'k6-out'); mkdirSync(out, { recursive: true });
    (config.dbConnectionOptions as any).database = database;
    const files = await mkdtemp(path.join(os.tmpdir(), 'vendure-k6-'));
    for (const plugin of [MarketplacePlugin, LabelingPlugin, StatisticsPlugin]) plugin.options.privateFiles = files;
    await runMigrations(config);
    const env = { ...process.env, DB_NAME: database, PRIVATE_JOB_FILES_PATH: files, PORT: String(PORT) };
    const cwd = path.resolve(__dirname, '..'), children: ChildProcess[] = [];
    const start = (entry: string, ready: RegExp, extra: Record<string, string>) => new Promise<void>((resolve, reject) => {
        const child = spawn(process.execPath, [path.join(cwd, 'dist', entry)], { cwd, env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
        children.push(child);
        let log = '';
        const timer = setTimeout(() => reject(new Error(`No inició ${entry}: ${log.slice(-1500)}`)), 120000);
        const read = (data: Buffer) => { log = (log + data).slice(-8000); if (ready.test(log)) { clearTimeout(timer); resolve(); } };
        child.stdout!.on('data', read); child.stderr!.on('data', read);
        child.once('exit', code => { clearTimeout(timer); reject(new Error(`${entry} terminó (${code}): ${log.slice(-1500)}`)); });
    });
    // Solo prepara el fixture: no procesa colas. La API y los Workers medidos son los compilados en dist.
    const role = MarketplacePlugin.options.workerRole; MarketplacePlugin.options.workerRole = 'general';
    const worker = await bootstrapWorker(config);
    MarketplacePlugin.options.workerRole = role;
    const app = worker.app, connection = app.get(TransactionalConnection);
    const reservations = app.get(ReservationService) as any;
    await Promise.all(reservations.workers.map((item: any) => item.close()));
    if (reservations.timer) clearInterval(reservations.timer);
    const psql = (sql: string) => execFileSync('docker', ['exec', 'vendure-prueba-postgres_db-1', 'psql', '-U', process.env.DB_USERNAME!, '-d', database, '-c', sql]).toString();
    try {
        await start('index.js', /now running on port/i, {});
        await Promise.all(['general', 'admission'].map(value => start('index-worker.js', /Vendure Worker is ready/, { MARKETPLACE_WORKER_ROLE: value })));
        const channels = app.get(ChannelService);
        const user = await connection.rawConnection.getRepository(User).findOneOrFail({ where: { identifier: process.env.SUPERADMIN_USERNAME }, relations: ['roles.channels'] });
        const ctx = await app.get(RequestContextService).create({ apiType: 'admin', channelOrToken: await channels.getDefaultChannel(), user });
        const [seller] = await connection.rawConnection.query(`SELECT "channelId" AS id FROM seller_profile WHERE status = 'ACTIVE' ORDER BY id LIMIT 1`);
        const sellerCtx = ctx.copy(); (sellerCtx as any)._channel = await channels.findOne(ctx, seller.id);
        const sqlFile = path.join(out, process.env.K6_SQL_FILE || 'k6-100vus-sql-check.txt'); writeFileSync(sqlFile, '');
        let failed = false;
        for (const [levelIndex, VUS] of LEVELS.entries()) for (let repetition = 1; repetition <= Number(process.env.K6_REPETITIONS || 1); repetition++) for (const scenario of scenariosFor(VUS, levelIndex === 0)) {
            if (scenario.warmup && repetition > 1) continue;
            const stamp = Date.now(), tag = scenario.warmup ? 'calentamiento' : `${scenario.name}-r${repetition}`;
            const product = await app.get(ProductService).create(sellerCtx, { translations: [{ languageCode: ctx.languageCode, name: `Prueba k6 ${tag}`, slug: `k6-${stamp}`, description: '' }] });
            const [variant] = await app.get(ProductVariantService).create(sellerCtx, [{ productId: product.id, sku: '', price: 1000, trackInventory: GlobalFlag.TRUE, useGlobalOutOfStockThreshold: false, outOfStockThreshold: 0, translations: [{ languageCode: ctx.languageCode, name: 'Par k6' }] }]);
            const shelf = await connection.withTransaction(sellerCtx, tx => app.get(WarehouseService).createShelf(tx, { code: `K6-${stamp}` }));
            await receiveOnShelf(connection, app.get(WarehouseService), sellerCtx, { variantId: variant.id, shelf, quantity: scenario.stock, reason: `Fixture k6 ${tag}` });
            const emails = Array.from({ length: VUS }, (_, index) => `k6-${stamp}-${index}@example.invalid`);
            // De a 4 (el hash de la contraseña usa el pool de hilos de libuv): con 1000 VUs la preparación tarda menos.
            for (let index = 0; index < VUS; index += 4) {
                await Promise.all(emails.slice(index, index + 4).map(async emailAddress => {
                    const created: any = await app.get(CustomerService).create(ctx, { firstName: 'Prueba', lastName: 'K6', emailAddress }, PASSWORD);
                    assert.equal(created.errorCode, undefined, JSON.stringify(created));
                }));
            }
            writeFileSync(path.join(files, 'emails.json'), JSON.stringify(emails));
            execFileSync('chmod', ['-R', 'a+rX', files]);
            const initial = psql(`SELECT "productVariantId","stockLocationId","stockOnHand","stockAllocated" FROM stock_level WHERE "productVariantId" = ${variant.id}`);
            const summary = `k6-${VUS}vus-${tag}-summary.json`, startedAt = new Date().toISOString(), loadBefore = os.loadavg();
            const k6 = spawn('docker', ['run', '--rm', '--network', 'host', '--user', `${process.getuid!()}:${process.getgid!()}`, '-v', `${path.join(__dirname, 'k6')}:/scripts:ro,z`, '-v', `${files}:/data:ro,z`, '-v', `${out}:/out:z`,
                '-e', `SHOP_API=http://127.0.0.1:${PORT}/shop-api`, '-e', `VARIANT_ID=${variant.id}`, '-e', `STOCK=${scenario.stock}`, '-e', `VUS=${VUS}`, '-e', `PASSWORD=${PASSWORD}`, '-e', 'EMAILS=/data/emails.json',
                K6_IMAGE, 'run', '--no-usage-report', '--log-format', 'raw', `--summary-export=/out/${summary}`, `/scripts/${SCRIPT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
            let log = ''; k6.stdout!.on('data', data => { log += data; }); k6.stderr!.on('data', data => { log += data; });
            const [code] = await once(k6, 'close');
            const finishedAt = new Date().toISOString(), loadAfter = os.loadavg();
            writeFileSync(path.join(out, `k6-${VUS}vus-${tag}.log`), log);
            const rows = log.split('\n').filter(line => line.startsWith('RESERVA ')).map(line => JSON.parse(line.slice(8)));
            const all = rows.map(row => row.orderId).join(',') || '0', lost = rows.filter(row => !row.confirmed).map(row => row.orderId).join(',') || '0';
            const meta = { tag, stock: scenario.stock, vus: VUS, startedAt, finishedAt, loadBefore, loadAfter, k6ExitCode: code, variantId: variant.id, confirmed: rows.filter(row => row.confirmed).length, insufficient: rows.filter(row => row.errorCode === 'INSUFFICIENT_STOCK').length, rows: rows.length };
            writeFileSync(path.join(out, `k6-${VUS}vus-${tag}-meta.json`), JSON.stringify(meta, null, 2));
            appendFileSync(sqlFile, [`=== ${VUS} VUs · ${tag} · variante ${variant.id} · ${startedAt} → ${finishedAt} ===`, '-- 0. stock_level antes de la ráfaga', initial,
                '-- 1. stock_level después de la ráfaga', psql(`SELECT "productVariantId","stockLocationId","stockOnHand","stockAllocated" FROM stock_level WHERE "productVariantId" = ${variant.id}`),
                `-- 2. marketplace_reservation por estado (${VUS} pedidos de la ráfaga)`, psql(`SELECT status, COUNT(*) FROM marketplace_reservation WHERE "aggregateOrderId" IN (${all}) GROUP BY status`),
                '-- 3. Subórdenes de los pedidos rechazados', psql(`SELECT COUNT(*) AS subordenes_huerfanas FROM "order" WHERE "aggregateOrderId" IN (${lost})`),
                '-- 4. marketplace_checkout_hold por estado', psql(`SELECT status, COUNT(*) FROM marketplace_checkout_hold WHERE "orderId" IN (${all}) GROUP BY status`),
                '-- 5. Subórdenes de los pedidos aprobados', psql(`SELECT COUNT(*) AS subordenes_aprobadas FROM "order" WHERE "aggregateOrderId" IN (${all})`),
                '-- 6. Movimientos de la variante', psql(`SELECT type, COUNT(*), SUM(quantity) FROM stock_movement WHERE "productVariantId" = ${variant.id} GROUP BY type ORDER BY type`),
                '-- 7. Filas de la variante con stockAllocated > stockOnHand o saldo negativo', psql(`SELECT COUNT(*) AS filas_fuera_de_invariante FROM stock_level WHERE "productVariantId" = ${variant.id} AND ("stockAllocated" > "stockOnHand" OR "stockOnHand" < 0 OR "stockAllocated" < 0)`)].join('\n') + '\n');
            console.log(`K6 ${JSON.stringify(meta)}`);
            if (code !== 0 && !scenario.warmup) failed = true;
        }
        if (failed) process.exitCode = 99;
    } finally {
        for (const child of children) { child.removeAllListeners('exit'); if (child.exitCode === null) { const exited = once(child, 'exit'); child.kill('SIGTERM'); await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 15000))]); if (child.exitCode === null) child.kill('SIGKILL'); } }
        await app.close();
        await rm(files, { recursive: true, force: true });
    }
}
main().then(() => process.exit(), error => { console.error(error); process.exit(1); });
