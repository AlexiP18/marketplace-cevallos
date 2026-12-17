/**
 * ECOMM-190: reglas del despacho del envío comunitario por el almacén de turno. Módulo puro (lo prueba node:test).
 *
 * - Cada taller con pares entrega al almacén de turno su pedido pagado, alistado y con su factura electrónica.
 * - Un pedido cancelado queda fuera del envío. Un pedido que espera el pago o la revisión bloquea el despacho hasta que
 *   se confirme o se cancele (regla confirmada el 2026-12-05, como en ECOMM-172).
 * - El almacén de turno despacha cuando todos los pedidos pagados están entregados.
 * - ECOMM-193: los pares del propio almacén de turno no se le «entregan»: se marcan listos para el envío, con las mismas
 *   condiciones. `consolidates` distingue ese pedido para los textos.
 */
export type CommunityOrderRow = {
    orderId: string; code: string; channelId: string; workshop: string; state: string;
    pairs: number; scanned: number; invoice: boolean; handedOver: boolean;
    /** ECOMM-193: pedido del propio almacén de turno. */
    consolidates?: boolean;
};

/** Situación de cada pedido de taller en la sección del almacén de turno. */
export type CommunityOrderStatus = 'CANCELLED' | 'AWAITING_PAYMENT' | 'PICKING' | 'NO_INVOICE' | 'READY_TO_HAND_OVER' | 'HANDED_OVER' | 'SHIPPED';

const SHIPPED = ['PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];

export function communityOrderStatus(row: CommunityOrderRow): CommunityOrderStatus {
    if (row.state === 'Cancelled') return 'CANCELLED';
    if (SHIPPED.includes(row.state)) return 'SHIPPED';
    if (row.state !== 'PaymentSettled') return 'AWAITING_PAYMENT';
    if (row.handedOver) return 'HANDED_OVER';
    if (row.scanned < row.pairs) return 'PICKING';
    return row.invoice ? 'READY_TO_HAND_OVER' : 'NO_INVOICE';
}

/** Lo que falta para que el taller registre la entrega al turno, o null si puede. */
export function handoverBlocker(row: Pick<CommunityOrderRow, 'state' | 'pairs' | 'scanned' | 'invoice'>): string | null {
    if (row.state !== 'PaymentSettled') return 'El pago debe estar confirmado antes de entregar los pares al almacén de turno.';
    if (row.scanned < row.pairs) return 'Faltan pares por validar en el alistamiento.';
    if (!row.invoice) return 'Adjunta tu factura electrónica antes de entregar los pares al almacén de turno.';
    return null;
}

const list = (items: string[]) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`);

/**
 * Pedidos que despacha el almacén de turno y lo que impide despachar. `blocker` es null cuando todos los pedidos
 * pagados están entregados y ninguno espera el pago.
 */
export function communityDispatchPlan(rows: CommunityOrderRow[]): { included: CommunityOrderRow[]; blocker: string | null } {
    const waiting = rows.filter(row => communityOrderStatus(row) === 'AWAITING_PAYMENT').map(row => row.workshop);
    if (waiting.length) return { included: [], blocker: `Espera a que ${list(waiting)} ${waiting.length === 1 ? 'confirme o cancele su' : 'confirmen o cancelen su'} pago.` };
    const included = rows.filter(row => row.state === 'PaymentSettled');
    if (!included.length) return { included, blocker: 'Ningún taller del envío tiene el pago confirmado.' };
    const missing = included.filter(row => !row.handedOver && !row.consolidates).map(row => row.workshop);
    const ownPending = included.some(row => !row.handedOver && row.consolidates);
    const blocker = [
        missing.length ? `Falta la entrega de ${list(missing)}.` : '',
        ownPending ? 'Marca tus pares como listos para el envío en la pestaña Despacho.' : '',
    ].filter(Boolean).join(' ');
    return { included, blocker: blocker || null };
}
