import assert from 'node:assert/strict';
import {test} from 'node:test';
import {formatClock, LOW_TIME_SECONDS, soonestPendingReservation} from '../../src/features/orders/reservation-clock.mjs';

const at = (minutes, status = 'PENDING') => ({status, serverTime: '2026-11-23T12:00:00.000Z', expiresAt: new Date(Date.parse('2026-11-23T12:00:00.000Z') + minutes * 60000).toISOString()});

test('el contador flotante sigue la reserva pendiente que vence antes (ECOMM-116)', () => {
    assert.equal(soonestPendingReservation([], 0), null);
    assert.equal(soonestPendingReservation([at(45, 'PAID'), at(10, 'EXPIRED')], 0), null);
    const soonest = soonestPendingReservation([at(45), at(30), at(5, 'PAID')], 0);
    assert.equal(soonest.seconds, 30 * 60);
    assert.equal(soonestPendingReservation([at(45)], 60_000).seconds, 44 * 60, 'descuenta el tiempo transcurrido');
    assert.equal(soonestPendingReservation([at(1)], 120_000).seconds, 0, 'no baja de cero');
});

test('formato del reloj y umbral de poco tiempo', () => {
    assert.equal(formatClock(45 * 60), '45:00');
    assert.equal(formatClock(61), '1:01');
    assert.equal(formatClock(0), '0:00');
    assert.equal(LOW_TIME_SECONDS, 300);
});
