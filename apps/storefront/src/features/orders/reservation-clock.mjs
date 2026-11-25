/** @param {string} expiresAt @param {string} serverTime @param {number} elapsedMs */
export function reservationSecondsLeft(expiresAt, serverTime, elapsedMs) {
    const duration = Date.parse(expiresAt) - Date.parse(serverTime);
    return Number.isFinite(duration) && Number.isFinite(elapsedMs)
        ? Math.max(0, Math.ceil((duration - Math.max(0, elapsedMs)) / 1000))
        : 0;
}

/** Evento del navegador al reservar o liberar: los contadores se actualizan sin esperar su consulta (ECOMM-116). */
export const RESERVATION_CHANGED_EVENT = 'calzarte:reservation-changed';
/** Desde aquí el contador flotante avisa que queda poco tiempo. */
export const LOW_TIME_SECONDS = 5 * 60;
/** Plazo completo de una reserva (ECOMM-116): el anillo del contador minimizado parte de aquí (ECOMM-123). */
export const RESERVATION_WINDOW_SECONDS = 45 * 60;
/** Marca local con el vencimiento (ms) de la reserva del pedido activo: el contador global solo consulta si existe. */
export const RESERVATION_DEADLINE_KEY = 'calzarte:reservation-deadline';
/** Evento al cambiar esa marca en esta pestaña (`storage` solo avisa a las demás). */
export const RESERVATION_DEADLINE_EVENT = 'calzarte:reservation-deadline';

/**
 * Fracción del plazo que queda (1 al reservar, 0 al vencer), para el anillo del contador minimizado.
 * @param {number} seconds
 */
export function remainingFraction(seconds) {
    return Math.min(1, Math.max(0, seconds / RESERVATION_WINDOW_SECONDS));
}

/**
 * Reserva pendiente que vence antes, con sus segundos restantes; `null` si no hay ninguna pendiente.
 * @param {{status: string, expiresAt: string, serverTime: string}[]} rows
 * @param {number} elapsedMs
 */
export function soonestPendingReservation(rows, elapsedMs) {
    let soonest = null;
    for (const row of rows) {
        if (row.status !== 'PENDING') continue;
        const seconds = reservationSecondsLeft(row.expiresAt, row.serverTime, elapsedMs);
        if (!soonest || seconds < soonest.seconds) soonest = {row, seconds};
    }
    return soonest;
}

/** @param {number} seconds */
export function formatClock(seconds) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
