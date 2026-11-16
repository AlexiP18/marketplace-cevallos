import { Injectable } from '@nestjs/common';
import { ActiveOrderService, CustomerService, ForbiddenError, Order, OrderService, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { curveError, CurveLine, hasValidIdentification, hasWholesaleLines, WHOLESALE_ID_REQUIRED } from './wholesale-rules';

/**
 * Compra Mayorista B2B (ECOMM-82): solo clientes con cédula o RUC válidos agregan curvas, y un carrito con curvas no se
 * confirma si el cliente ya no tiene una identificación válida. La compra al detal no cambia.
 */
@Injectable()
export class WholesalePurchaseService {
    constructor(private connection: TransactionalConnection, private customers: CustomerService, private activeOrders: ActiveOrderService, private orders: OrderService) {}

    async addCurve(ctx: RequestContext, lines: CurveLine[]) {
        const invalid = curveError(lines);
        if (invalid) throw new UserInputError(invalid);
        if (!ctx.activeUserId) throw new ForbiddenError();
        const customer = await this.customers.findOneByUserId(ctx, ctx.activeUserId);
        if (!customer) throw new ForbiddenError();
        if (!hasValidIdentification(customer)) throw new UserInputError(WHOLESALE_ID_REQUIRED);
        const order = await this.activeOrders.getActiveOrder(ctx, undefined, true);
        const result = await this.orders.addItemsToOrder(ctx, order.id, lines.map(line => ({
            productVariantId: line.productVariantId, quantity: line.quantity, customFields: { curvaMayorista: true },
        })));
        return { order: result.order, errorResults: result.errorResults };
    }

    /** Antes de reservar: si el carrito tiene curvas mayoristas, el cliente debe tener cédula o RUC válidos. */
    async assertCheckoutAllowed(ctx: RequestContext) {
        const orderId = ctx.session?.activeOrderId;
        if (!orderId) return;
        const order = await this.connection.getRepository(ctx, Order).findOne({ where: { id: orderId }, relations: ['lines', 'customer'] });
        if (hasWholesaleLines(order) && !hasValidIdentification(order?.customer)) throw new UserInputError(WHOLESALE_ID_REQUIRED);
    }
}
