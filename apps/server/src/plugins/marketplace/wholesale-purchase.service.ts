import { Injectable } from '@nestjs/common';
import { Order, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { CurveLine, hasWholesaleLines, WHOLESALE_QUOTE_ONLY } from './wholesale-rules';

/**
 * Mayorista B2B solo cotiza (ECOMM-91): las curvas se piden por WhatsApp a cada taller y no se agregan al carrito.
 * `addWholesaleItemsToOrder` se conserva en el esquema para responder con el motivo a una tienda anterior, y un carrito
 * con curvas creado antes no se puede reservar. La compra al detal no cambia.
 */
@Injectable()
export class WholesalePurchaseService {
    constructor(private connection: TransactionalConnection) {}

    async addCurve(_ctx: RequestContext, _lines: CurveLine[]): Promise<never> {
        throw new UserInputError(WHOLESALE_QUOTE_ONLY);
    }

    /** Antes de reservar: un carrito con curvas mayoristas no se confirma; hay que quitarlas. */
    async assertCheckoutAllowed(ctx: RequestContext) {
        const orderId = ctx.session?.activeOrderId;
        if (!orderId) return;
        const order = await this.connection.getRepository(ctx, Order).findOne({ where: { id: orderId }, relations: ['lines'] });
        if (hasWholesaleLines(order)) throw new UserInputError(WHOLESALE_QUOTE_ONLY);
    }
}
