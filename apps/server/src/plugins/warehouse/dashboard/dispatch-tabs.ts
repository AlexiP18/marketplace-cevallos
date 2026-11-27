/**
 * ECOMM-141: en qué pestaña de Pagos y despacho va cada pedido y en qué orden. Módulo puro (lo prueba node:test).
 *
 * Revisión de pagos:
 * - Por revisar: pedidos que esperan el pago; primero los comprobantes por revisar en orden de llegada, después los
 *   que aún no tienen comprobante (por fecha del pedido).
 * - Revisado: comprobantes aprobados (o rechazados de un pedido que no se canceló), los más recientes primero.
 * - Cancelado: pedidos cancelados que tenían comprobante (rechazado o sin revisar a tiempo).
 * Despacho: pagados sin despachar («Por despachar», en orden de llegada) y despachados (los más recientes primero).
 */
export type ReviewTab = 'PENDING' | 'REVIEWED' | 'CANCELLED';
export type DispatchTab = 'READY' | 'SHIPPED';
type TabOrder = {
    state: string; placedAt?: string;
    operation: { status?: string; uploadedAt?: string; reviewedAt?: string; delivery?: { date: string } };
    picking?: { scanned: number; total: number; completedAt: string | null };
};

const SHIPPED_STATES = ['PartiallyFulfilled', 'PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];

export function reviewTab(order: TabOrder): ReviewTab | null {
    if (order.state === 'Cancelled') return order.operation.status ? 'CANCELLED' : null;
    if (order.state === 'ArrangingPayment') return 'PENDING';
    return order.operation.status === 'APPROVED' || order.operation.status === 'REJECTED' ? 'REVIEWED' : null;
}

export function dispatchTab(order: TabOrder): DispatchTab | null {
    if (order.operation.delivery || SHIPPED_STATES.includes(order.state)) return 'SHIPPED';
    return order.state === 'PaymentSettled' ? 'READY' : null;
}

const time = (value?: string) => (value ? new Date(value).getTime() : 0);

/** `PENDING`: orden de llegada (los comprobantes por revisar primero); el resto, lo más reciente primero. */
export function sortForTab<T extends TabOrder>(orders: T[], tab: ReviewTab): T[] {
    if (tab === 'PENDING') {
        const waiting = (order: T) => (order.operation.status === 'PENDING' ? 0 : 1);
        return [...orders].sort((a, b) => waiting(a) - waiting(b) || time(a.operation.uploadedAt ?? a.placedAt) - time(b.operation.uploadedAt ?? b.placedAt));
    }
    const latest = (order: T) => time(order.operation.delivery?.date ?? order.operation.reviewedAt ?? order.operation.uploadedAt ?? order.placedAt);
    return [...orders].sort((a, b) => latest(b) - latest(a));
}

/** ECOMM-146: el pedido tiene todos sus pares escaneados en Alistamiento. */
export const isPicked = (order: TabOrder) => Boolean(order.picking?.completedAt);

/**
 * ECOMM-146: «Por despachar». Primero los alistados por completo, en el orden en que se terminaron; después los que faltan
 * alistar, en orden de llegada del pago.
 */
export function sortReadyToShip<T extends TabOrder>(orders: T[]): T[] {
    const arrival = (order: T) => time(order.operation.reviewedAt ?? order.operation.uploadedAt ?? order.placedAt);
    return [...orders].sort((a, b) => {
        const done = Number(isPicked(b)) - Number(isPicked(a));
        if (done) return done;
        return isPicked(a) ? time(a.picking!.completedAt!) - time(b.picking!.completedAt!) : arrival(a) - arrival(b);
    });
}

export type DispatchFocus = { view: 'review'; tab: ReviewTab } | { view: 'dispatch'; tab: DispatchTab };

/**
 * ECOMM-146: sección y pestaña donde se abre un pedido desde un enlace (correo, modal o Notificaciones). Un comprobante por
 * revisar va a Revisión; un pedido pagado o despachado, a Despacho; el resto, a su pestaña de Revisión.
 */
export function sectionFor(order: TabOrder): DispatchFocus | null {
    const review = reviewTab(order);
    if (review === 'PENDING') return { view: 'review', tab: 'PENDING' };
    const dispatch = dispatchTab(order);
    if (dispatch) return { view: 'dispatch', tab: dispatch };
    return review ? { view: 'review', tab: review } : null;
}
