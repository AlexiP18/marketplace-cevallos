import { ID, RequestContext, VendureEvent } from '@vendure/core';

export interface SubmittedPaymentProof {
    /** Pedido del taller (hijo del pedido principal). */
    orderId: ID;
    channelId: ID;
    amount: number;
    currencyCode: string;
    reference: string;
    institution: string;
    /** Vencimiento de la reserva: el taller debe revisar el comprobante antes. */
    expiresAt: Date;
}

/** El comprador adjuntó el comprobante de pago de la parte de un taller y queda pendiente de revisión (ECOMM-87). */
export class PaymentProofSubmittedEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public proof: SubmittedPaymentProof) {
        super();
    }
}
