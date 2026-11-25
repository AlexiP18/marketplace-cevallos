const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { ReservationService } = require('../src/plugins/marketplace/reservation.service');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

/** Servicio con una transacción y una cola simuladas: registra lo guardado, publicado y reprogramado. */
function harness(record) {
    const service = Object.create(ReservationService.prototype);
    const saved = [], published = [], queue = [];
    service.connection = {
        withTransaction: async (ctx, work) => work(ctx),
        getRepository: () => ({ findOne: async () => record, save: async row => saved.push({ ...row }), query: async () => [] }),
    };
    service.events = { publish: async event => published.push(event) };
    service.expiration = { remove: async id => queue.push(['remove', id]), add: async (name, data, opts) => queue.push(['add', opts.jobId, opts.delay]) };
    return { service, saved, published, queue };
}

const ctx = { channelId: 4, activeUserId: 7 };

test('ECOMM-127: el taller extiende la reserva, queda el registro y se reprograma el vencimiento', async () => {
    const record = { orderId: 48, channelId: 4, status: 'PENDING', expiresAt: new Date(Date.now() + 10 * 60_000), extensions: [] };
    const { service, saved, published, queue } = harness(record);
    const before = Date.now();
    const expiresAt = await service.extend(ctx, 48, 24, 'Paga mañana por transferencia');
    assert.ok(expiresAt.getTime() >= before + 24 * 3_600_000 - 1000);
    assert.equal(saved[0].extensions.length, 1);
    assert.deepEqual([saved[0].extensions[0].hours, saved[0].extensions[0].reason, saved[0].extensions[0].by], [24, 'Paga mañana por transferencia', '7']);
    assert.equal(published[0].extension.orderId, 48);
    assert.deepEqual(queue[0], ['remove', 'reservation-48']);
    assert.equal(queue[1][1], `reservation-48-ext-${expiresAt.getTime()}`, 'un id propio: no se pierde si el anterior no se pudo quitar');
});

test('ECOMM-127: no se extiende una reserva vencida, de otro taller, sin acuerdo o fuera de 1 a 72 horas', async () => {
    const pending = () => ({ orderId: 48, channelId: 4, status: 'PENDING', expiresAt: new Date(Date.now() + 60_000), extensions: [] });
    await assert.rejects(harness({ ...pending(), expiresAt: new Date(Date.now() - 1000) }).service.extend(ctx, 48, 24, 'acuerdo por WhatsApp'), /ya terminó/);
    await assert.rejects(harness({ ...pending(), status: 'EXPIRED' }).service.extend(ctx, 48, 24, 'acuerdo por WhatsApp'), /ya terminó/);
    await assert.rejects(harness({ ...pending(), channelId: 9 }).service.extend(ctx, 48, 24, 'acuerdo por WhatsApp'), /authorized|autoriz|Forbidden/i);
    await assert.rejects(harness(pending()).service.extend(ctx, 48, 24, 'no'), /acuerdo/);
    await assert.rejects(harness(pending()).service.extend(ctx, 48, 73, 'acuerdo por WhatsApp'), /1 a 72/);
    await assert.rejects(harness({ ...pending(), expiresAt: new Date(Date.now() + 5 * 3_600_000) }).service.extend(ctx, 48, 2, 'acuerdo por WhatsApp'), /después del actual/);
});

test('ECOMM-127: el vencimiento vuelve a mirar el plazo dentro del bloqueo y solo despachadores del canal extienden', () => {
    assert.match(read('plugins/marketplace/reservation.service.ts'), /current\.status !== 'PENDING' \|\| current\.expiresAt > new Date\(\)/);
    const resolver = read('plugins/marketplace/marketplace.resolver.ts');
    assert.match(resolver, /@Allow\('ManageWarehouseDispatch' as Permission\) @Mutation\(\)\s*async extendWarehouseReservation/);
    assert.match(resolver, /await this\.warehouse\.assertDispatchOrder\(ctx, orderId\);/);
    assert.match(read('migrations/1791778500000-reservation-extensions.ts'), /ADD COLUMN IF NOT EXISTS "extensions" jsonb NOT NULL DEFAULT '\[\]'/);
    assert.match(read('plugins/warehouse/dashboard/dispatch-page.tsx'), /extendWarehouseReservation\(orderId: \$id, hours: \$hours, reason: \$reason\)/);
});

test('ECOMM-127: si la cola falla al reprogramar, la extensión ya guardada se devuelve igual', async () => {
    const record = { orderId: 48, channelId: 4, status: 'PENDING', expiresAt: new Date(Date.now() + 10 * 60_000), extensions: [] };
    const { service, saved } = harness(record);
    service.expiration = { remove: async () => { throw new Error('job locked'); }, add: async () => { throw new Error('redis caído'); } };
    const original = console.error;
    console.error = () => {};
    try {
        const expiresAt = await service.extend(ctx, 48, 6, 'Paga esta tarde por transferencia');
        assert.ok(expiresAt instanceof Date);
        assert.equal(saved.length, 1);
    } finally {
        console.error = original;
    }
});

test('ECOMM-127: con varios talleres, se paga la parte vigente aunque otra haya vencido', async () => {
    const service = read('plugins/marketplace/reservation.service.ts');
    assert.match(service, /AND NOT EXISTS \(SELECT 1 FROM marketplace_reservation r WHERE r\."aggregateOrderId" = o\.id AND r\.status = 'PENDING'\)/, 'el carrito sigue activo con alguna parte pendiente');
    assert.match(read('plugins/warehouse/services/warehouse.service.ts'), /if \(child\.state === 'Cancelled'\) continue;/, 'sin instrucciones para la parte vencida');

    const { MarketplaceCheckoutResolver } = require('../src/plugins/marketplace/marketplace.resolver');
    const resolver = Object.create(MarketplaceCheckoutResolver.prototype);
    const soon = new Date(Date.now() + 60_000).toISOString();
    const later = new Date(Date.now() + 24 * 3_600_000).toISOString();
    resolver.reservations = {
        forOrder: async () => [
            { status: 'EXPIRED', expiresAt: soon, channelId: 3 },
            { status: 'PENDING', expiresAt: later, channelId: 4 },
        ],
        channelIdForCode: async (_ctx, code) => ({ gusmar: 3, wonderland: 4 })[code] ?? null,
    };
    // ECOMM-131: el resolver ubica antes el pedido (carrito o código) y pasa su id.
    const session = { session: { activeOrderId: 47 } };
    assert.equal((await resolver.activeReservationDeadline(session, 47, 'wonderland')).toISOString(), later);
    await assert.rejects(resolver.activeReservationDeadline(session, 47, 'gusmar'), /de este taller no está vigente/);
    assert.equal((await resolver.activeReservationDeadline(session, 47)).toISOString(), later, 'sin taller: la vigente más próxima');
});
