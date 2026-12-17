const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node/register/transpile-only');

const { WarehouseService } = require('../src/plugins/warehouse/services/warehouse.service');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('ECOMM-242: el servidor no ubica pares en una percha inexistente o inactiva', async () => {
    const rows = { 1: { id: 1, active: false }, 2: { id: 2, active: true } };
    const service = Object.create(WarehouseService.prototype);
    service.connection = { getRepository: () => ({ findOne: async ({ where }) => rows[where.id] ?? null }) };
    const scope = { channel: { id: 9 } };
    await assert.rejects(service.shelf({}, scope, 1), /inactiva/);
    await assert.rejects(service.shelf({}, scope, 3), /no pertenece a este almacén/);
    assert.equal((await service.shelf({}, scope, 2)).id, 2);
    const source = read('warehouse/services/warehouse.service.ts');
    const body = name => source.slice(source.indexOf(`    async ${name}(ctx: RequestContext`), source.indexOf(`    async ${name}(ctx: RequestContext`) + 600);
    assert.match(body('place'), /await this\.shelf\(ctx, profile, input\.shelfId\);/, 'ubicar por cantidad exige una percha activa');
    assert.match(body('placePair'), /await this\.shelfByScan\(ctx, profile, input\.shelf\);/, 'ubicar por caja exige una percha activa');
    service.connection = { getRepository: () => ({ findOne: async () => ({ id: 1, active: false }) }) };
    await assert.rejects(service.shelfByScan({}, scope, 'P-A01'), /No hay una percha activa con ese código/);
});

test('ECOMM-242: sin una percha activa, Recepción y perchas no abre el modal de ubicar', () => {
    const view = read('warehouse/dashboard/receipts-view.tsx');
    assert.match(view, /const noActiveShelf = shelves \? !shelves\.some\(shelf => shelf\.active\) : undefined;/);
    assert.match(view, /data-tour="place-boxes" onClick=\{openPlacement\}/, '«Ubicar cajas escaneando» pasa por la comprobación');
    assert.match(view, /<PendingReceptionPanel [^\n]*onPlace=\{openPlacement\}/, '«Ubicar en perchas» de los pares sin percha también');
    assert.match(view, /\{modal === 'ubicar' && noActiveShelf === false && <PlacementDialog/, 'el modal solo se monta con una percha activa');
    assert.match(view, /if \(modal === 'ubicar' && noActiveShelf\) \{ openModal\(null\); setFailure\(noShelfText\); \}/, 'un enlace guardado a ?pestana=ubicar no lo abre');
    assert.equal(view.match(/openModal\('ubicar'\)/g).length, 1, 'solo openPlacement abre el modal de ubicar');
    assert.match(view, /'Este almacén no tiene perchas activas\.' : 'Este almacén aún no tiene perchas\.'/, 'el aviso cubre perchas inactivas');
    assert.match(view, /Pide a un administrador del almacén que cree una/, 'quien no puede crear perchas sabe a quién pedirlo');
    assert.match(view, /aria-describedby=\{noActiveShelf \? 'place-needs-shelf' : undefined\}/);
    assert.match(read('warehouse/dashboard/shelves-panel.tsx'), /<div ref=\{designer\} data-new-shelf>/, 'el formulario «Crea tu primera percha» recibe el foco');
});
