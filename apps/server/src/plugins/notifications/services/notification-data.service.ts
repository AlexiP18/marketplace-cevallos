import { Injectable } from '@nestjs/common';
import { HistoryEntryType, SortOrder } from '@vendure/common/lib/generated-types';
import { Customer, HistoryService, ID, Order, RequestContext, TransactionalConnection } from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import type { EmailAggregate, EmailOrder, SellerOrderData } from '../email-content';

/**
 * Lecturas para los correos transaccionales (ECOMM-87). Solo consulta: pedidos y clientes de Vendure, y el perfil del
 * taller mediante el servicio que exporta multivendor. No modifica datos de otros dominios.
 */
@Injectable()
export class NotificationDataService {
    constructor(private connection: TransactionalConnection, private history: HistoryService, private sellers: SellerProfileService) {}

    customer(ctx: RequestContext, customerId: ID) {
        return this.connection.getRepository(ctx, Customer).findOne({ where: { id: customerId } });
    }

    customerOfUser(ctx: RequestContext, userId: ID) {
        return this.connection.getRepository(ctx, Customer).findOne({ where: { user: { id: userId } } });
    }

    /** Pedido principal recién reservado y sus pedidos por taller, en el orden en que se crearon. */
    async reservedOrder(ctx: RequestContext, aggregateOrderId: ID) {
        const orders = this.connection.getRepository(ctx, Order);
        const order = await orders.findOne({ where: { id: aggregateOrderId }, relations: ['customer'] });
        if (!order?.customer?.emailAddress) throw new Error(`El pedido ${aggregateOrderId} no tiene un cliente con correo.`);
        const children = await orders.find({ where: { aggregateOrderId }, relations: ['lines'], order: { id: 'ASC' } });
        const workshops = [];
        for (const child of children) {
            const profile = await this.workshopOf(ctx, child);
            workshops.push({ name: profile.businessName, lines: child.lines, totalWithTax: child.totalWithTax });
        }
        return { order, workshops };
    }

    /** Pedido de un taller con lo que necesitan el recibo, el envío, la cancelación y el aviso de venta. */
    async sellerOrder(ctx: RequestContext, orderId: ID): Promise<SellerOrderData & { recipient: string }> {
        const orders = this.connection.getRepository(ctx, Order);
        const order = await orders.findOne({
            where: { id: orderId },
            relations: ['customer', 'lines', 'lines.productVariant', 'lines.productVariant.translations', 'payments', 'fulfillments'],
        });
        if (!order?.customer?.emailAddress) throw new Error(`El pedido ${orderId} no tiene un cliente con correo.`);
        const aggregate = order.aggregateOrderId
            ? await orders.findOne({ where: { id: order.aggregateOrderId }, relations: ['payments', 'shippingLines', 'shippingLines.shippingMethod', 'shippingLines.shippingMethod.translations'] })
            : null;
        const profile = await this.workshopOf(ctx, order);
        return { order: order as unknown as EmailOrder, aggregate: aggregate as unknown as EmailAggregate | null, workshop: profile, recipient: order.customer.emailAddress };
    }

    /** Último motivo de cancelación registrado en el historial del pedido. */
    async cancellationReason(ctx: RequestContext, orderId: ID): Promise<string | undefined> {
        const { items } = await this.history.getHistoryForOrder(ctx, orderId, false, {
            filter: { type: { eq: HistoryEntryType.ORDER_CANCELLATION } }, sort: { createdAt: SortOrder.DESC }, take: 1,
        });
        const reason = items[0]?.data?.reason;
        return typeof reason === 'string' ? reason : undefined;
    }

    /** Taller, código y cliente del pedido cuyo comprobante debe revisarse. */
    async proofReview(ctx: RequestContext, orderId: ID, channelId: ID) {
        const order = await this.connection.getRepository(ctx, Order).findOne({ where: { id: orderId }, relations: ['customer'] });
        if (!order) throw new Error(`No existe el pedido ${orderId}.`);
        const workshop = await this.sellers.findByChannel(ctx, channelId);
        if (!workshop?.adminEmail) throw new Error(`El canal ${channelId} no tiene un taller con correo de administración.`);
        return { workshop, orderCode: order.code, customer: order.customer };
    }

    private async workshopOf(ctx: RequestContext, order: Order) {
        const channelId = order.lines?.[0]?.sellerChannelId;
        const profile = channelId ? await this.sellers.findByChannel(ctx, channelId) : null;
        if (!profile) throw new Error(`El pedido ${order.code} no pertenece a un taller registrado.`);
        return profile;
    }
}
