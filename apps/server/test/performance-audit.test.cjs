const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

test('P1: el kardex filtra las ubicaciones del almacén dentro del CTE, antes de las ventanas', () => {
    const service = read('plugins/warehouse/services/warehouse.service.ts');
    const cte = service.slice(service.indexOf('WITH history AS ('), service.indexOf('SELECT m."id", m."createdAt"'));
    assert.match(cte, /OVER \(PARTITION BY movement\."productVariantId", movement\."stockLocationId"/);
    assert.match(cte, /WHERE movement\."stockLocationId" IN \(SELECT "stockLocationId" FROM "stock_location_channels_channel" WHERE "channelId" = \$1\)/);
});

test('P4 y P6: índices de reservas por pedido principal y del kardex, y pool de Postgres explícito', () => {
    const migration = read('migrations/1791778700000-performance-indexes.ts');
    assert.match(migration, /ON "marketplace_reservation" \("aggregateOrderId", "status"\)/);
    assert.match(migration, /ON "stock_movement" \("stockLocationId", "createdAt" DESC, "id" DESC\)/);
    const config = read('vendure-config.ts');
    assert.match(config, /max: Number\(process\.env\.DB_POOL_MAX\) \|\| 10/);
    // Revisión de la MR: los límites de tiempo son opcionales, para no cortar trabajos del Worker ni migraciones.
    assert.match(config, /Number\(process\.env\.DB_STATEMENT_TIMEOUT_MS\) > 0 \? \{ statement_timeout:/);
    assert.match(config, /Number\(process\.env\.DB_IDLE_TX_TIMEOUT_MS\) > 0 \? \{ idle_in_transaction_session_timeout:/);
});

test('P6: las migraciones corren sin los límites de tiempo de la API', () => {
    require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
    const { migrationConfig } = require('../src/migration-config');
    const base = { apiOptions: {}, dbConnectionOptions: { type: 'postgres', extra: { max: 10, statement_timeout: 120000, idle_in_transaction_session_timeout: 60000 } } };
    const migrations = migrationConfig(base);
    assert.deepEqual(migrations.dbConnectionOptions.extra, { max: 10 });
    assert.equal(base.dbConnectionOptions.extra.statement_timeout, 120000, 'la API conserva sus límites');
});
