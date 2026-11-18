import { RequestContext, VendureEvent } from '@vendure/core';

/**
 * Un taller conectó su cuenta de Cloudinary (ECOMM-105). Se publica después de guardar, y el traslado de sus fotos de
 * productos existentes se programa cuando la transacción ya terminó, para que el Worker encuentre la cuenta.
 */
export class SellerMediaAccountConnectedEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public channelId: number) { super(); }
}
