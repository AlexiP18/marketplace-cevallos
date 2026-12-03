import { ID, RequestContext, VendureEvent } from '@vendure/core';

/**
 * ECOMM-164: el taller rechazó el comprobante de su parte pero retuvo la reserva: el comprador debe enviar otro antes de
 * `expiresAt` (nulo si la reserva no tiene vencimiento registrado).
 */
export class PaymentProofRetryEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public retry: { orderId: ID; channelId: ID; reason: string; expiresAt: Date | null }) {
        super();
    }
}
