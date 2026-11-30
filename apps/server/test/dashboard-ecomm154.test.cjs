const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { ReservationService, QUICK_EXTENSION_MINUTES, reservationStart } = require('../src/plugins/marketplace/reservation.service');
const clock = require('../src/plugins/warehouse/dashboard/reservation-clock');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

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
const pending = minutesLeft => ({ orderId: 48, channelId: 4, status: 'PENDING', expiresAt: new Date(Date.now() + minutesLeft * 60_000), extensions: [] });

test('ECOMM-154: +10 min suma al plazo actual, queda en el historial, se reprograma y no avisa por correo', async () => {
    assert.deepEqual([...QUICK_EXTENSION_MINUTES], [10, 30, 60]);
    const record = pending(3);
    const previous = record.expiresAt.getTime();
    const { service, saved, published, queue } = harness(record);
    const expiresAt = await service.addTime(ctx, 48, 10);
    assert.equal(expiresAt.getTime(), previous + 10 * 60_000, 'suma al plazo actual, no desde ahora');
    assert.deepEqual([saved[0].extensions[0].minutes, saved[0].extensions[0].reason, saved[0].extensions[0].by], [10, 'Tiempo adicional desde el contador (+10 min)', '7']);
    assert.equal(published.length, 0, 'sin correo al comprador');
    assert.deepEqual(queue[0], ['remove', 'reservation-48']);
    assert.equal(queue[1][1], `reservation-48-ext-${expiresAt.getTime()}`);
});

test('ECOMM-154: solo 10, 30 o 60 minutos, de reservas pendientes del canal y hasta 72 horas desde ahora', async () => {
    await assert.rejects(harness(pending(5)).service.addTime(ctx, 48, 15), /\+10 min, \+30 min o \+1 h/);
    await assert.rejects(harness({ ...pending(5), channelId: 9 }).service.addTime(ctx, 48, 10), /authorized|autoriz|Forbidden/i);
    await assert.rejects(harness({ ...pending(5), status: 'PAID' }).service.addTime(ctx, 48, 10), /ya terminó/);
    await assert.rejects(harness(pending(-1)).service.addTime(ctx, 48, 10), /ya terminó/);
    await assert.rejects(harness(pending(72 * 60 - 20)).service.addTime(ctx, 48, 30), /72 horas/);
    // «Extender el plazo» sigue avisando por correo.
    const { service, published } = harness(pending(5));
    await service.extend(ctx, 48, 24, 'Paga mañana por transferencia');
    assert.equal(published.length, 1);
});

test('ECOMM-154: el plazo empieza en el primer vencimiento menos la duración de la reserva, aunque haya extensiones', () => {
    const first = new Date('2026-11-29T18:45:00Z');
    assert.equal(reservationStart({ expiresAt: first, extensions: [] }, 45).toISOString(), '2026-11-29T18:00:00.000Z');
    const extended = { expiresAt: new Date('2026-11-30T18:45:00Z'), extensions: [{ from: first.toISOString(), to: '2026-11-30T18:45:00.000Z', hours: 24, reason: 'acuerdo', by: '7', at: '2026-11-29T18:30:00Z' }] };
    assert.equal(reservationStart(extended, 45).toISOString(), '2026-11-29T18:00:00.000Z');
});

test('ECOMM-154: el contador muestra el tiempo, la urgencia y la parte del plazo que queda', () => {
    assert.equal(clock.formatRemaining(3909), '1:05:09');
    assert.equal(clock.formatRemaining(249), '4:09');
    assert.equal(clock.formatRemaining(-3), '0:00');
    assert.deepEqual([3600, 900, 899, 299, 0].map(clock.reservationUrgency), ['calm', 'soon', 'soon', 'urgent', 'expired']);
    assert.equal(clock.remainingShare(0, 100, 25), 0.75);
    assert.equal(clock.remainingShare(0, 100, 150), 0);
    assert.equal(clock.remainingShare(null, 100, 50), 1);
    assert.deepEqual(clock.QUICK_ADD_OPTIONS.map(option => option.minutes), [...QUICK_EXTENSION_MINUTES], 'mismos botones que acepta el servidor');
    for (const label of Object.values(clock.URGENCY_LABELS)) assert.ok(label.length > 3, 'la urgencia también se dice con texto');
});

test('ECOMM-154: en Pagos y despacho el contador y la extensión del plazo van arriba', () => {
    const page = read('plugins/warehouse/dashboard/dispatch-page.tsx');
    const review = page.slice(page.indexOf('function ReviewSection'), page.indexOf('// ---------- Despacho ----------'));
    const countdown = review.indexOf('<ReservationCountdown orderId={order.id} canAddTime />');
    const extend = review.indexOf('data-extend-reservation');
    const customer = review.indexOf('<CustomerInfo order={order} />');
    assert.ok(countdown > 0 && countdown < extend && extend < customer, 'contador, luego extender el plazo y después los datos del pedido');
    const component = read('plugins/warehouse/dashboard/reservation-countdown.tsx');
    assert.match(component, /addWarehouseReservationTime\(orderId: \$id, minutes: \$minutes\)/);
    assert.match(component, /canAddTime && seconds > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Sumar tiempo al plazo">/);
    assert.match(component, /role="progressbar"/);
    assert.match(component, /motion-reduce:transition-none/);
    assert.match(read('plugins/warehouse/dashboard/index.tsx'), /<ReservationCountdown orderId=\{String\(context\.entity\.id\)\} \/>/, 'el detalle del pedido no suma tiempo');
    const resolver = read('plugins/marketplace/marketplace.resolver.ts');
    assert.match(resolver, /@Allow\('ManageWarehouseDispatch' as Permission\) @Mutation\(\)\s*async addWarehouseReservationTime[^]*?await this\.warehouse\.assertDispatchOrder\(ctx, orderId\);\s*return this\.reservations\.addTime\(ctx, orderId, minutes\);/);
    assert.match(read('plugins/marketplace/marketplace.plugin.ts'), /serverTime: DateTime! startedAt: DateTime \}/);
});

test('ECOMM-154: cada campo de contraseña tiene su icono de ver u ocultar', () => {
    const field = read('plugins/shared/dashboard/password-field.tsx');
    assert.match(field, /type=\{visible \? 'text' : 'password'\}/);
    assert.match(field, /<button type="button" onClick=\{\(\) => setVisible\(value => !value\)\} aria-pressed=\{visible\}/);
    assert.match(field, /aria-label=\{visible \? 'Ocultar contraseña' : 'Mostrar contraseña'\}/);
    const recovery = read('plugins/security/dashboard/password-recovery.tsx');
    assert.equal((recovery.match(/<PasswordField /g) || []).length, 2, '«Nueva contraseña» y su confirmación');
    const profile = read('plugins/security/dashboard/administrator-password.tsx');
    assert.match(profile, /<PasswordField\s+id=\{`\$\{id\}-\$\{key\}`\}/);
    assert.match(read('plugins/multivendor/dashboard/warehouse-users.tsx'), /<PasswordField id="warehouse-user-password" name="password"/);
    for (const source of [recovery, profile]) {
        assert.doesNotMatch(source, /Mostrar contraseñas/, 'sin la casilla común');
        assert.doesNotMatch(source, /<label[^>]*>[^<]*\s*<PasswordField/, 'el botón queda fuera de la etiqueta');
    }
});
