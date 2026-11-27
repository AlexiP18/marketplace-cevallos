import { Injectable } from '@nestjs/common';
import { ID, Order, RequestContext, TransactionalConnection } from '@vendure/core';
import { In, IsNull, MoreThan } from 'typeorm';
import { ShippingNotification } from '../entities/community-shipment.entity';

/** Avisos de pedidos para el almacén (ECOMM-144): compra nueva, comprobante por revisar y pago confirmado. */
export const ORDER_NOTICE_KINDS = ['NEW_ORDER', 'PAYMENT_PROOF', 'PAYMENT_CONFIRMED'] as const;
export type OrderNoticeKind = typeof ORDER_NOTICE_KINDS[number];

const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(cents / 100);
const hour = (date: Date) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' }).format(date);

type SellerOrderRow = { id: number; code: string; channelId: number | null; pairs: number; total: number; currency: string };

/**
 * ECOMM-144: crea los avisos de pedidos en las notificaciones de cada almacén, a partir de los eventos de Marketplace y
 * Bodega. El dashboard los consulta cada pocos segundos (modal, campana y Notificaciones), así el almacenista se entera
 * sin recargar.
 */
@Injectable()
export class WarehouseNoticeService {
    constructor(private connection: TransactionalConnection) {}

    private async sellerOrders(ctx: RequestContext, where: string, id: ID): Promise<SellerOrderRow[]> {
        return this.connection.getRepository(ctx, Order).query(`
            SELECT o.id, o.code, line."sellerChannelId" AS "channelId", o."currencyCode" AS currency, o."subTotalWithTax" + o."shippingWithTax" AS total,
                   (SELECT coalesce(sum(l.quantity), 0) FROM order_line l WHERE l."orderId" = o.id)::int AS pairs
              FROM "order" o
              LEFT JOIN LATERAL (SELECT l."sellerChannelId" FROM order_line l WHERE l."orderId" = o.id LIMIT 1) line ON true
             WHERE ${where} AND o.type = 'Seller'`, [Number(id)]);
    }

    private async create(ctx: RequestContext, channelId: number, kind: OrderNoticeKind, title: string, body: string, orderId: number) {
        const repo = this.connection.getRepository(ctx, ShippingNotification);
        // Un aviso por pedido y tipo: si el evento se repite (reintento), no se duplica.
        if (await repo.count({ where: { channelId, kind, orderId } })) return;
        await repo.save(new ShippingNotification({ channelId, kind, title: title.slice(0, 200), body, communityShipmentId: null, orderId, readAt: null }));
    }

    /** El carrito se reservó: cada taller recibe «Nueva compra» con sus pares, el total y el plazo de pago. */
    async newOrder(ctx: RequestContext, aggregateOrderId: ID, expiresAt: Date) {
        for (const order of await this.sellerOrders(ctx, 'o."aggregateOrderId" = $1', aggregateOrderId)) {
            if (!order.channelId) continue;
            await this.create(ctx, order.channelId, 'NEW_ORDER', `Nueva compra · pedido ${order.code}`,
                `${order.pairs === 1 ? '1 par' : `${order.pairs} pares`} por ${money(Number(order.total), order.currency)}. El comprador tiene hasta el ${hour(expiresAt)} para pagar.`, order.id);
        }
    }

    /** El comprador envió el comprobante de la parte de un taller. */
    async paymentProof(ctx: RequestContext, sellerOrderId: ID, channelId: ID, amount: number, currency: string, expiresAt: Date) {
        const [order] = await this.sellerOrders(ctx, 'o.id = $1', sellerOrderId);
        if (!order) return;
        await this.create(ctx, Number(channelId), 'PAYMENT_PROOF', `Comprobante por revisar · pedido ${order.code}`,
            `El comprador envió el comprobante de ${money(amount, currency)}. Revísalo antes del ${hour(expiresAt)}, cuando vence la reserva.`, order.id);
    }

    /** El pago del pedido de un taller quedó confirmado (PayPal o comprobante aprobado): listo para alistar. */
    async paymentConfirmed(ctx: RequestContext, sellerOrderId: ID) {
        const [order] = await this.sellerOrders(ctx, 'o.id = $1', sellerOrderId);
        if (!order?.channelId) return;
        await this.create(ctx, order.channelId, 'PAYMENT_CONFIRMED', `Pago confirmado · pedido ${order.code}`,
            `${order.pairs === 1 ? '1 par listo' : `${order.pairs} pares listos`} para alistar y despachar.`, order.id);
    }

    /** Avisos de pedidos sin leer del almacén activo posteriores a `afterId`, para el modal del dashboard. */
    latest(ctx: RequestContext, afterId?: ID | null) {
        return this.connection.getRepository(ctx, ShippingNotification).find({
            where: { channelId: Number(ctx.channelId), readAt: IsNull(), kind: In([...ORDER_NOTICE_KINDS]), ...(afterId ? { id: MoreThan(Number(afterId)) } : {}) },
            order: { id: 'DESC' }, take: 20,
        });
    }
}
