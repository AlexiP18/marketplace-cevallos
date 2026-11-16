import { ID, RequestContext, VendureEvent } from '@vendure/core';

/**
 * El carrito quedó reservado y dividido en un pedido por taller, con el plazo para pagarlos (ECOMM-87). Se publica una
 * sola vez por pedido principal, dentro de la transacción de la reserva.
 */
export class MarketplaceOrderReservedEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public aggregateOrderId: ID, public expiresAt: Date) {
        super();
    }
}
