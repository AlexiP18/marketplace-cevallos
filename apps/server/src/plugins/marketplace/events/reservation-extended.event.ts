import { ID, RequestContext, VendureEvent } from '@vendure/core';

/** El taller extendió el plazo de pago de su pedido por acuerdo con el comprador (ECOMM-127). */
export class MarketplaceReservationExtendedEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public extension: { orderId: ID; channelId: ID; previousExpiresAt: Date; expiresAt: Date; hours: number; reason: string }) {
        super();
    }
}
