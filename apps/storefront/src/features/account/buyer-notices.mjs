/**
 * Avisos del comprador (ECOMM-213): lo que cambió en sus pedidos recientes y los strikes vigentes. Módulo puro, probado
 * en tests/account. Devuelve el tipo y los datos; los textos los pone el componente.
 * @typedef {{orderCode: string, workshop: string, stage: string, approvedAt?: string | null, rejection?: {reason: string, reviewedAt: string | null} | null}} NoticeWorkshop
 * @typedef {{code: string, updatedAt: string, marketplaceProgress: {stage: string, workshops: NoticeWorkshop[]}}} NoticeOrder
 * @typedef {{id: string, createdAt: string, reason: string, status: string, orderCode: string | null, workshopName: string}} NoticeStrike
 * @typedef {{id: string, kind: 'PENDING_PAYMENT'|'PAYMENT_APPROVED'|'PICKING'|'SHIPPED'|'DELIVERED'|'CANCELLED'|'REJECTED'|'STRIKE', tone: 'info'|'success'|'warning'|'destructive', workshop: string, orderCode: string, reason: string, parentCode: string | null, at: string | null, sortAt: string}} BuyerNotice
 */

/** Un pedido sin movimiento en este plazo ya no es noticia. */
export const NOTICE_DAYS = 14;
const TONES = {PENDING_PAYMENT: 'warning', PAYMENT_APPROVED: 'success', PICKING: 'info', SHIPPED: 'info', DELIVERED: 'success', CANCELLED: 'destructive', REJECTED: 'destructive', STRIKE: 'destructive'};

/**
 * Un aviso por pedido de taller, con su avance actual: al avanzar cambia el ID y el aviso vuelve a aparecer aunque el
 * anterior se haya descartado. El pago pendiente es del pedido completo, así que va una sola vez.
 * @param {NoticeOrder[]} orders @param {NoticeStrike[]} strikes @param {number} now @returns {BuyerNotice[]}
 */
export function buyerNotices(orders, strikes, now) {
    const since = now - NOTICE_DAYS * 86_400_000;
    const recent = value => Number.isFinite(Date.parse(value)) && Date.parse(value) >= since;
    /** @type {BuyerNotice[]} */
    const notices = [];
    for (const order of orders ?? []) {
        if (!recent(order.updatedAt)) continue;
        const workshops = order.marketplaceProgress?.workshops ?? [];
        const base = {reason: '', parentCode: order.code, at: null, sortAt: order.updatedAt};
        const waiting = workshops.filter(item => item.stage === 'PENDING_PAYMENT');
        if (waiting.length) notices.push({...base, id: `${order.code}:PENDING_PAYMENT`, kind: 'PENDING_PAYMENT', tone: 'warning', orderCode: order.code, workshop: waiting.map(item => item.workshop).join(', ')});
        for (const item of workshops) {
            const kind = item.stage === 'CANCELLED' && item.rejection ? 'REJECTED' : item.stage;
            // El comprobante en revisión lo acaba de enviar el propio comprador: no hay nada que avisarle.
            if (kind === 'PENDING_PAYMENT' || !(kind in TONES)) continue;
            const at = kind === 'PAYMENT_APPROVED' ? item.approvedAt ?? null : kind === 'REJECTED' ? item.rejection.reviewedAt ?? null : null;
            notices.push({...base, id: `${item.orderCode}:${kind}`, kind, tone: TONES[kind], orderCode: item.orderCode, workshop: item.workshop, reason: kind === 'REJECTED' ? item.rejection.reason : '', at, sortAt: at ?? order.updatedAt});
        }
    }
    for (const strike of strikes ?? []) {
        if (strike.status !== 'ACTIVE' || !recent(strike.createdAt)) continue;
        notices.push({id: `strike:${strike.id}`, kind: 'STRIKE', tone: 'destructive', orderCode: strike.orderCode ?? '', workshop: strike.workshopName, reason: strike.reason, parentCode: null, at: strike.createdAt, sortAt: strike.createdAt});
    }
    // ECOMM-241: un ID repetido mostraba el mismo aviso dos veces y, al descartar uno, se iban los dos.
    const seen = new Set();
    return notices.filter(notice => !seen.has(notice.id) && seen.add(notice.id)).sort((a, b) => Date.parse(b.sortAt) - Date.parse(a.sortAt));
}

/** Avisos descartados en este navegador, por cuenta. Sin un ID de cliente válido no hay clave. */
export function dismissedKey(customerId) {
    return typeof customerId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(customerId) ? `calzarte:notices-dismissed:${customerId}` : null;
}

/** Lista guardada; un valor dañado se trata como vacío. @param {string | null} raw @returns {string[]} */
export function parseDismissed(raw) {
    try {
        const value = JSON.parse(raw ?? '[]');
        return Array.isArray(value) ? value.filter(item => typeof item === 'string').slice(-200) : [];
    } catch { return []; }
}
