/**
 * Estado de una compra del marketplace para el comprador. Módulo puro: lo usan el servicio de reservas, los
 * resolvers de la tienda y las pruebas.
 *
 * Un pedido de varios talleres tiene un pedido principal (Aggregate) y uno por taller (Seller). Cada taller cobra y
 * despacha lo suyo, así que el estado del principal no avanza: se queda en «ArrangingPayment». Lo que vale es el de
 * cada taller (ECOMM-172).
 */

/** Estados de un pedido de taller que todavía no se despacha: la compra sigue en proceso (ECOMM-170). */
export const PURCHASE_IN_PROGRESS_STATES: readonly string[] = ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled'];

export const PROFILE_LOCKED_MESSAGE = 'Tienes una compra en proceso. Podrás cambiar tus datos personales cuando todos los talleres despachen tu pedido o este se cancele.';

/** Motivo con el que se anula el pedido principal cuando ningún taller confirmó el pago (ECOMM-172). */
export const AGGREGATE_VOID_NOTE = 'Pedido anulado: ningún taller confirmó el pago, así que no se despacha nada. Los pares quedaron libres.';

const PROGRESS = ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled', 'PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];

/**
 * ECOMM-172: estado que ve el comprador. Sin pedidos por taller, el propio. Con ellos: «Cancelled» si se cancelaron
 * todos (el pedido no tiene validez); si no, el del taller más atrasado entre los vigentes, y «PartiallyShipped» o
 * «PartiallyDelivered» cuando unos talleres van por delante de otros. Los talleres cancelados no cuentan.
 */
export function effectiveOrderState(own: string, children: readonly string[]): string {
    if (!children.length) return own;
    const live = children.filter(state => state !== 'Cancelled');
    if (!live.length) return 'Cancelled';
    const rank = (state: string) => {
        const index = PROGRESS.indexOf(state);
        return index < 0 ? 0 : index;
    };
    const slowest = live.reduce((current, state) => (rank(state) < rank(current) ? state : current));
    const fastest = live.reduce((current, state) => (rank(state) > rank(current) ? state : current));
    if (rank(fastest) >= rank('PartiallyDelivered') && rank(slowest) < rank('Delivered') && rank(slowest) >= rank('Shipped')) return 'PartiallyDelivered';
    if (rank(fastest) >= rank('PartiallyShipped') && rank(slowest) < rank('Shipped')) return rank(slowest) >= rank('PaymentSettled') ? 'PartiallyShipped' : slowest;
    return slowest;
}

/** Talleres cancelados de un pedido con varios (para «1 de 3 talleres cancelado»). */
export function cancelledWorkshops(children: readonly string[]) {
    return { cancelled: children.filter(state => state === 'Cancelled').length, total: children.length };
}
