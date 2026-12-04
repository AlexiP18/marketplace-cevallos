/**
 * Revisión del 2026-12-04: aviso al cliente cuando un taller le registra un strike. Módulo puro (lo prueba node:test).
 * @typedef {{id: string, createdAt: string, categoryLabel: string, reason: string, status: string, orderCode: string | null, workshopName: string}} NoticeStrike
 */

/** Último strike avisado en este navegador, por cuenta. Sin un ID de cliente válido no hay clave (ni aviso). */
export function strikeSeenKey(customerId) {
    return typeof customerId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(customerId) ? `cevallos.strike-notice.v1.${customerId}` : null;
}

/**
 * Strikes vigentes que el cliente aún no vio, del más antiguo al más reciente. Un strike anulado o resuelto ya no se
 * avisa.
 * @template {{id: string, status: string}} T
 * @param {T[]} strikes @param {string | null} seen @returns {T[]}
 */
export function freshStrikes(strikes, seen) {
    const last = Number(seen) || 0;
    return (Array.isArray(strikes) ? strikes : [])
        .filter(strike => strike && strike.status === 'ACTIVE' && Number(strike.id) > last)
        .sort((a, b) => Number(a.id) - Number(b.id));
}

/** El mayor ID entre lo ya visto y lo avisado ahora. @returns {string | null} */
export function nextSeen(strikes, seen) {
    const max = Math.max(Number(seen) || 0, ...(Array.isArray(strikes) ? strikes : []).map(strike => Number(strike.id) || 0));
    return max > 0 ? String(max) : null;
}

/** Enlace para apelar: abre el reclamo con el pedido y el motivo «El strike del taller es injusto». */
export function appealHref(strike) {
    if (!strike?.orderCode) return '/account/reputation';
    return `/account/reputation?reclamo=${encodeURIComponent(strike.orderCode)}&motivo=STRIKE_INJUSTO`;
}
