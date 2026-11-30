/**
 * ECOMM-162: ventas en curso de un taller. Mientras un comprador espera pagar o el taller tiene un pedido pagado sin
 * despachar, el superadministrador no puede suspender el taller ni editar sus datos: dejaría al comprador sin quien le
 * cobre o le despache. Módulo puro: lo usan el servicio (autoridad) y el dashboard.
 */
export const ACTIVE_SALE_STATES = ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled', 'PartiallyFulfilled'] as const;

export type ActiveSaleAction = 'suspend' | 'edit';

/** Motivo del bloqueo, o null si el taller no tiene ventas en curso. */
export function activeSalesBlock(count: number, action: ActiveSaleAction, businessName = 'Este taller'): string | null {
    if (!count) return null;
    const sales = count === 1 ? '1 venta en curso' : `${count} ventas en curso`;
    const what = action === 'suspend' ? 'suspenderlo' : 'editar sus datos';
    return `${businessName} tiene ${sales} con compradores (pago pendiente o pedido pagado sin despachar). Podrás ${what} cuando las termine.`;
}
