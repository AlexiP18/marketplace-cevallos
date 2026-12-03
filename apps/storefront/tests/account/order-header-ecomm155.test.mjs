import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatClock, pendingTimers} from '../../src/features/orders/reservation-clock.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-155: un temporizador por plazo, con los talleres que vencen a la vez', () => {
    const at = (iso, workshop, code, status = 'PENDING') => ({expiresAt: iso, serverTime: '2026-11-30T12:00:00Z', workshop, orderCode: code, status});
    const timers = pendingTimers([
        at('2026-11-30T12:45:00.200Z', 'Wonderland', 'A1'),
        at('2026-11-30T12:45:00.000Z', 'Calzado Rossy', 'B2'),
        at('2026-11-30T14:45:00Z', 'Nike', 'C3'),
        at('2026-11-30T12:10:00Z', 'Pagado', 'D4', 'PAID'),
    ], 0);
    assert.deepEqual(timers.map(timer => [timer.workshops, timer.seconds]), [[['Wonderland', 'Calzado Rossy'], 2700], [['Nike'], 9900]]);
    assert.equal(formatClock(2700), '45:00');
    assert.equal(formatClock(9900), '2:45:00', 'con horas cuando el taller dio más tiempo');
    assert.equal(formatClock(59), '0:59');
});

test('ECOMM-155: el contador del checkout y el flotante dicen de qué taller es cada plazo', () => {
    const countdown = read('features/orders/reservation-countdown.tsx');
    assert.match(countdown, /\{row\.workshop && <span className="inline-flex items-center gap-1\.5 font-semibold"><Store/);
    assert.match(countdown, /const timers = pendingTimers\(snapshot!\.rows, elapsed\);/);
    assert.match(countdown, /data-timer-workshops=\{timer\.workshops\.join\('\|'\)\}/);
    assert.match(read('features/orders/reservation-actions.ts'), /activeOrder \{ marketplaceReservations \{ id orderCode expiresAt serverTime status workshop orderState \} \}/);
    const server = readFileSync(new URL('../../../server/src/plugins/marketplace/marketplace.plugin.ts', import.meta.url), 'utf8');
    assert.match(server, /"Taller de la reserva \(ECOMM-155\)\." workshop: String /);
    for (const locale of ['es', 'en', 'de']) {
        const {OrderReservation} = JSON.parse(read(`features/orders/messages/${locale}.json`));
        assert.ok(OrderReservation.floatingByWorkshop && OrderReservation.floatingHintSeparate, locale);
    }
});

test('ECOMM-155: la cabecera del pedido muestra código, fecha y hora, avance, total, pares, talleres y envío', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    const header = detail.slice(detail.indexOf('data-order-header'), detail.indexOf('</header>'));
    assert.match(header, /t\('placedOnAt', \{date: formatDate\(order\.createdAt, 'long', locale\), time: formatTime\(order\.createdAt, locale\)\}\)/);
    assert.match(header, /<OrderProgressBadge code=\{order\.code\}/);
    for (const label of ['headerTotal', 'headerPairs', 'headerWorkshops', 'headerShipping']) assert.ok(header.includes(`t('${label}'`), label);
    assert.match(read('platform/i18n/format.ts'), /timeZone: 'America\/Guayaquil'/, 'misma hora en el servidor y el navegador');
    const progress = read('features/orders/order-progress.tsx');
    assert.match(progress, /<ul className="flex flex-wrap gap-2" aria-label=\{t\('byWorkshop'\)\} data-progress-workshops>/, 'ECOMM-166: el avance de cada taller en una fila');
    for (const locale of ['es', 'en', 'de']) {
        const {Account} = JSON.parse(read(`features/account/messages/${locale}.json`));
        for (const key of ['orderLabel', 'placedOnAt', 'headerTotal', 'headerPairs', 'headerPairsValue', 'headerWorkshops', 'headerShipping', 'headerShippingFree', 'headerCommunity']) assert.ok(Account[key], `${locale}.${key}`);
    }
});
