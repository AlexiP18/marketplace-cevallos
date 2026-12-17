const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { normalizeScannedCode } = require('../src/plugins/shared/scanned-code');
const { parseShelfScan } = require('../src/plugins/warehouse/pair-states');
const { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, isAdjustmentReason, minimumAdjustmentNote } = require('../src/plugins/warehouse/adjustment-reasons');

const src = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const UUID = '1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d';

test('ECOMM-202: la lectura de un lector USB con teclado latinoamericano o español se corrige', () => {
    assert.equal(normalizeScannedCode(`SBX1Ñ${UUID.replace(/-/g, "'")}`), `SBX1:${UUID}`);
    assert.equal(normalizeScannedCode(`sbx1ñ${UUID.toUpperCase().replace(/-/g, "'")}`), `SBX1:${UUID}`);
    assert.equal(normalizeScannedCode(`  SBX1:${UUID.toUpperCase()}\n`), `SBX1:${UUID}`, 'un QR bien leído solo se limpia');
    assert.equal(normalizeScannedCode(`SBS1Ñ${UUID.replace(/-/g, "'")}`), `SBS1:${UUID}`);
    assert.deepEqual(parseShelfScan(`SBS1Ñ${UUID.replace(/-/g, "'")}`), { scanCode: `SBS1:${UUID}` });
    assert.equal(normalizeScannedCode(' P-A01 '), 'P-A01', 'el código visible de una percha no cambia');
    assert.equal(normalizeScannedCode("PV-4769'X"), "PV-4769'X", 'un SKU u otro texto no se toca');
    assert.equal(normalizeScannedCode('SBX1Ñ'), 'SBX1Ñ', 'sin código después del prefijo no se inventa nada');
});

test('ECOMM-202: los códigos de motivo del ajuste coinciden con el CHECK de la migración y tienen nombre', () => {
    const migration = src('migrations/1791780700000-warehouse-label-replacement.ts');
    const reasons = migration.match(/const REASONS = `([^`]+)`/)[1].split(', ').map(value => value.replace(/'/g, ''));
    assert.deepEqual(reasons, [...ADJUSTMENT_REASONS]);
    for (const code of ADJUSTMENT_REASONS) assert.ok(ADJUSTMENT_REASON_LABEL[code], `${code} necesita su nombre`);
    assert.equal(isAdjustmentReason('DETERIORO'), true);
    assert.equal(isAdjustmentReason('deterioro'), false);
    assert.equal(isAdjustmentReason(undefined), false);
    assert.equal(minimumAdjustmentNote('OTRO'), 15);
    assert.equal(minimumAdjustmentNote('DIFERENCIA_CONTEO'), 8);
});

test('ECOMM-202: la migración protege las notas del kardex salvo su primer llenado y se puede revertir', () => {
    const dir = path.join(__dirname, '../src/migrations');
    const migration = src('migrations/1791780700000-warehouse-label-replacement.ts');
    assert.match(migration, /BEFORE UPDATE OR DELETE ON "warehouse_movement_note"/);
    assert.match(migration, /IF TG_OP = 'UPDATE' AND OLD\.reason = '' AND OLD\."reasonCode" IS NULL/, 'solo se completa una nota vacía');
    assert.match(migration, /"replacedById" IS NULL OR \("voidedAt" IS NOT NULL/, 'un QR con reemplazo está anulado');
    for (const undo of ['DROP TRIGGER warehouse_movement_note_write_once', 'DROP COLUMN "reasonCode"', 'DROP COLUMN "replacedById", DROP COLUMN "voidedAt"']) assert.ok(migration.includes(undo), `down() debe hacer ${undo}`);
    assert.equal(fs.readdirSync(dir).filter(file => file.startsWith('1791780700000-')).length, 1);
});

test('ECOMM-202: cada lector con cámara ofrece el lector USB salvo donde la pantalla ya tiene su campo', () => {
    const scanner = src('plugins/shared/dashboard/code-scanner.tsx');
    assert.match(scanner, /manual = true/);
    assert.match(scanner, /normalizeScannedCode\(typed\)/);
    assert.match(scanner, /event\.preventDefault\(\);\s*void submitTyped\(\)/, 'el Enter del lector no envía el formulario de la pantalla');
    const dir = path.join(__dirname, '../src/plugins');
    const screens = [];
    const walk = folder => { for (const entry of fs.readdirSync(folder, { withFileTypes: true })) { const full = path.join(folder, entry.name); if (entry.isDirectory()) walk(full); else if (entry.name.endsWith('.tsx')) screens.push(full); } };
    walk(dir);
    for (const file of screens) {
        const source = fs.readFileSync(file, 'utf8');
        for (const tag of source.match(/<CodeScanner\b[^>]*>/g) ?? []) {
            if (!tag.includes('manual={false}')) continue;
            // Una pantalla que oculta el campo USB del lector debe tener su propio campo de texto para leer.
            assert.match(source, /<input\b/, `${path.relative(dir, file)} oculta el campo USB sin tener uno propio`);
        }
    }
});
