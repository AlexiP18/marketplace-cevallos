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
