const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { DEFAULT_WORKSHOP_SCHEDULE, formatWorkshopSchedule, validateWorkshopSchedule, workshopScheduleLines } = require('../src/plugins/multivendor/workshop-schedule');
const { DEFAULT_WORKSHOP_STOREFRONT, mergeWorkshopStorefront } = require('../src/plugins/multivendor/workshop-theme');
const { checkSizeBlocks, sizeBlockOf, sizeBlocksFrom } = require('../src/plugins/multivendor/size-chart');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-139: horario por días con sábado, domingo y feriados', () => {
    assert.deepEqual(workshopScheduleLines(DEFAULT_WORKSHOP_SCHEDULE), ['Lunes a viernes: 08:00 a 17:00', 'Sábado: 09:00 a 13:00', 'Domingo: cerrado', 'Feriados: cerrado']);
    const weekend = { ...DEFAULT_WORKSHOP_SCHEDULE, to: 'SAT', holidays: { closed: false, open: '10:00', close: '12:00' } };
    assert.deepEqual(workshopScheduleLines(weekend), ['Lunes a sábado: 08:00 a 17:00', 'Domingo: cerrado', 'Feriados: 10:00 a 12:00'], 'el sábado ya está en el rango');
    assert.deepEqual(workshopScheduleLines({ ...DEFAULT_WORKSHOP_SCHEDULE, from: 'MON', to: 'SUN' }), ['Lunes a domingo: 08:00 a 17:00', 'Feriados: cerrado']);
    assert.ok(formatWorkshopSchedule(weekend).length <= 200);
});

test('ECOMM-139: el horario se valida en el servidor', () => {
    assert.match(validateWorkshopSchedule({ ...DEFAULT_WORKSHOP_SCHEDULE, from: 'FRI', to: 'MON' }).error, /anterior o igual/);
    assert.match(validateWorkshopSchedule({ ...DEFAULT_WORKSHOP_SCHEDULE, open: '18:00', close: '08:00' }).error, /posterior/);
    assert.match(validateWorkshopSchedule({ ...DEFAULT_WORKSHOP_SCHEDULE, open: '8:00' }).error, /24 horas/);
    assert.match(validateWorkshopSchedule({ ...DEFAULT_WORKSHOP_SCHEDULE, saturday: { closed: false, open: '13:00', close: '09:00' } }).error, /sábado/);
    assert.ok(validateWorkshopSchedule({ ...DEFAULT_WORKSHOP_SCHEDULE, sunday: { closed: true, open: 'x', close: 'y' } }).value, 'un día cerrado no exige horas');
    assert.match(validateWorkshopSchedule({ from: 'XYZ' }).error, /día de inicio/);
});

test('ECOMM-139: al guardar el horario por días, la tienda recibe sus líneas; sin horario queda vacío', () => {
    const saved = mergeWorkshopStorefront({ ...DEFAULT_WORKSHOP_STOREFRONT, schedule: 'Texto anterior' }, { scheduleRules: DEFAULT_WORKSHOP_SCHEDULE });
    assert.equal(saved.value.schedule, 'Lunes a viernes: 08:00 a 17:00\nSábado: 09:00 a 13:00\nDomingo: cerrado\nFeriados: cerrado');
    assert.deepEqual(saved.value.scheduleRules, DEFAULT_WORKSHOP_SCHEDULE);
    const cleared = mergeWorkshopStorefront(saved.value, { scheduleRules: null });
    assert.deepEqual([cleared.value.schedule, cleared.value.scheduleRules], ['', null]);
    assert.equal(mergeWorkshopStorefront(DEFAULT_WORKSHOP_STOREFRONT, { schedule: 'Lun a vie 8 a 5' }).value.schedule, 'Lun a vie 8 a 5', 'el texto anterior sigue valiendo');
    assert.match(mergeWorkshopStorefront(DEFAULT_WORKSHOP_STOREFRONT, { scheduleRules: { ...DEFAULT_WORKSHOP_SCHEDULE, close: '07:00' } }).error, /posterior/);
    assert.match(read('src/migrations/1791779000000-workshop-schedule-rules.ts'), /ADD COLUMN IF NOT EXISTS "scheduleRules" jsonb/);
    const editor = read('src/plugins/multivendor/dashboard/my-warehouse.tsx');
    assert.match(editor, /<ScheduleEditor value=\{settings\.scheduleRules\}/);
    assert.match(editor, /\.\.\.\(scheduleRules \? \{ scheduleRules \} : \{ schedule \}\)/, 'sin reglas se conserva el texto anterior');
});

// ECOMM-208: los bloques ya no son fijos (Pequeño 20–26, Mediano 27–36, Grande 37–45): salen de los rangos de talla del
// taller (Precios › «Ajuste por rango de talla»), y un número fuera de todos va en «Otros números» (OTHER).
test('ECOMM-139: tabla de tallas en bloques Pequeño, Mediano y Grande', () => {
    const blocks = sizeBlocksFrom([{ value: 'GRANDE', label: 'Grande', from: 37, to: 45 }, { value: 'PEQUENO', label: 'Pequeño', from: 21, to: 26 }, { value: 'MEDIANO', label: 'Mediano', from: 27, to: 36 }]);
    assert.deepEqual(blocks.map(block => `${block.label} (${block.from}–${block.to})`), ['Pequeño (21–26)', 'Mediano (27–36)', 'Grande (37–45)']);
    assert.deepEqual(['18', '21', '26.5', '27', '36.5', '37', '45', '47'].map(size => sizeBlockOf(size, blocks)), ['OTHER', 'PEQUENO', 'PEQUENO', 'MEDIANO', 'MEDIANO', 'GRANDE', 'GRANDE', 'OTHER']);
    assert.match(checkSizeBlocks([{ size: '30', block: 'PEQUENO' }], blocks), /30 corresponde al rango Mediano \(27–36\)/);
    assert.equal(checkSizeBlocks([{ size: '26,5', block: 'PEQUENO' }, { size: '', block: 'GRANDE' }], blocks), null);
    const page = read('src/plugins/multivendor/dashboard/size-chart.tsx');
    assert.match(page, /<div className="grid gap-4 md:grid-cols-2" data-size-blocks>/, 'dos columnas');
    assert.match(page, /\{editing\s*\? <>\s*<td className="py-1\.5 pr-2"><input/, 'los campos solo aparecen al editar');
    assert.match(page, /<td className="py-2 pr-2 font-semibold tabular-nums">\{row\.size \|\| '—'\}<\/td>/, 'sin editar, texto');
    assert.match(page, /Agregar talla/);
});

test('ECOMM-139: Ayuda y soporte solo para el superadministrador', () => {
    const page = read('src/plugins/support/dashboard/support-page.tsx');
    assert.match(page, /title: 'Ayuda y soporte', icon: LifeBuoy, requiresPermission: 'SuperAdmin'/);
    const { warehouseCanVisit } = require('../src/plugins/multivendor/dashboard/superadmin-scope');
    assert.equal(warehouseCanVisit('/support'), false);
});
