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

/**
 * «4:09» con menos de una hora; «1:05:09» desde una hora (ECOMM-155: un taller puede dar horas de más).
 * @param {number} seconds
 */
export function formatClock(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(total / 3600);
    const rest = `${String(total % 60).padStart(2, '0')}`;
    return hours ? `${hours}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${rest}` : `${Math.floor(total / 60)}:${rest}`;
}

/**
 * Reservas pendientes agrupadas por plazo (ECOMM-155): los talleres que vencen a la vez comparten un temporizador; si
 * un taller dio más tiempo, tiene el suyo. Ordenadas de la que vence antes a la última.
 * @param {{status: string, expiresAt: string, serverTime: string, orderCode: string, workshop?: string | null}[]} rows
 * @param {number} elapsedMs
 * @returns {{seconds: number, expiresAt: string, workshops: string[], orderCodes: string[]}[]}
 */
export function pendingTimers(rows, elapsedMs) {
    /** @type {Map<string, {seconds: number, expiresAt: string, workshops: string[], orderCodes: string[]}>} */
    const groups = new Map();
    for (const row of rows) {
        if (row.status !== 'PENDING') continue;
        // Plazos a menos de un segundo de distancia son el mismo (los guarda la misma reserva del carrito).
        const key = String(Math.round(Date.parse(row.expiresAt) / 1000));
        const group = groups.get(key) ?? {seconds: reservationSecondsLeft(row.expiresAt, row.serverTime, elapsedMs), expiresAt: row.expiresAt, workshops: [], orderCodes: []};
        group.seconds = Math.min(group.seconds, reservationSecondsLeft(row.expiresAt, row.serverTime, elapsedMs));
        if (row.workshop && !group.workshops.includes(row.workshop)) group.workshops.push(row.workshop);
        group.orderCodes.push(row.orderCode);
        groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.seconds - b.seconds);
}

/** Estados del pedido de un taller que ya salió de la bodega (ECOMM-166). */
export const DISPATCHED_ORDER_STATES = ['PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];

/**
 * Bloques de tiempo que siguen teniendo sentido. ECOMM-177: una reserva pagada ya no tiene plazo que mostrar y
 * desaparece en cuanto se confirma el pago (antes, ECOMM-166, seguía hasta el despacho). El pago confirmado se avisa
 * con un mensaje (`paidToAnnounce`). Se muestran las reservas por pagar, vencidas o canceladas.
 * @template {{status: string, orderState?: string | null}} T
 * @param {T[]} rows
 * @returns {T[]}
 */
export function visibleReservations(rows) {
    return rows.filter(row => row.status !== 'PAID');
}

/** Pagos confirmados ya avisados en este navegador (ids de reserva). */
export const PAID_ANNOUNCED_KEY = 'calzarte:reservation-paid-announced';

/**
 * ECOMM-177: reservas pagadas que todavía hay que avisar. No se avisan las ya anunciadas ni las de pedidos ya
 * despachados: son compras viejas, no un pago que acaba de confirmarse.
 * @template {{id: string, status: string, orderState?: string | null}} T
 * @param {T[]} rows
 * @param {string[]} announced
 * @returns {T[]}
 */
export function paidToAnnounce(rows, announced) {
    return rows.filter(row => row.status === 'PAID' && !announced.includes(row.id) && !DISPATCHED_ORDER_STATES.includes(row.orderState ?? ''));
}
