import { Injectable } from '@nestjs/common';
import { ID, Order, RequestContext, TransactionalConnection } from '@vendure/core';
import { In, IsNull } from 'typeorm';
import { ShippingNotification } from '../entities/community-shipment.entity';

/** Avisos de pedidos para el almacén (ECOMM-144): compra nueva, comprobante por revisar y pago confirmado. */
export const ORDER_NOTICE_KINDS = ['NEW_ORDER', 'PAYMENT_PROOF', 'PAYMENT_CONFIRMED'] as const;
export type OrderNoticeKind = typeof ORDER_NOTICE_KINDS[number];

const money = (cents: number, currency = 'USD') => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(cents / 100);
const hour = (date: Date) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' }).format(date);

/** ECOMM-178: medio de pago al comienzo del aviso «Pago confirmado». */
export function paymentMethodPhrase(method?: string | null) {
    if (!method) return '';
    if (/paypal/i.test(method)) return 'Pagado con PayPal. ';
    if (/payphone/i.test(method)) return 'Pagado con Payphone. ';
    if (/transferencia/i.test(method)) return 'Comprobante aprobado. ';
    return '';
}

/** ECOMM-158: estados en los que una compra sigue activa para el aviso en vivo. */
export const ACTIVE_NOTICE_STATES = {
    awaitingPayment: ['ArrangingPayment'],
    paid: ['PaymentAuthorized', 'PaymentSettled', 'PartiallyShipped'],
} as const;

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
        // Un aviso por pedido y tipo: si el evento se repite (reintento), no se duplica. ECOMM-164: un comprobante nuevo tras
        // «Rechazar y retener reserva» sí avisa, porque el aviso del anterior quedó atendido (leído).
        const where = kind === 'PAYMENT_PROOF' ? { channelId, kind, orderId, readAt: IsNull() } : { channelId, kind, orderId };
        if (await repo.count({ where })) return;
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

    /** ECOMM-164: el taller rechazó el comprobante y retuvo la reserva: su aviso queda atendido y el siguiente vuelve a avisar. */
    async proofHandled(ctx: RequestContext, sellerOrderId: ID, channelId: ID) {
        await this.connection.getRepository(ctx, ShippingNotification).update({ channelId: Number(channelId), kind: 'PAYMENT_PROOF', orderId: Number(sellerOrderId), readAt: IsNull() }, { readAt: new Date() });
    }

    /**
     * El pago del pedido de un taller quedó confirmado (PayPal o comprobante aprobado): listo para alistar. ECOMM-178: el
     * aviso dice el medio de pago; con PayPal el comprador pagó al instante y el almacén no aprobó nada.
     */
    async paymentConfirmed(ctx: RequestContext, sellerOrderId: ID) {
        const [order] = await this.sellerOrders(ctx, 'o.id = $1', sellerOrderId);
        if (!order?.channelId) return;
        const [payment]: Array<{ method: string }> = await this.connection.getRepository(ctx, Order).query(
            `SELECT method FROM payment WHERE "orderId" = $1 AND state = 'Settled' ORDER BY id DESC LIMIT 1`, [order.id]);
        await this.create(ctx, order.channelId, 'PAYMENT_CONFIRMED', `Pago confirmado · pedido ${order.code}`,
            `${paymentMethodPhrase(payment?.method)}${order.pairs === 1 ? '1 par listo' : `${order.pairs} pares listos`} para alistar y despachar.`, order.id);
    }

    /**
     * Avisos de pedidos sin leer del almacén activo posteriores a `afterId`, para el modal del dashboard. ECOMM-158: solo
     * de compras que siguen activas. «Nueva compra» y «Comprobante por revisar» mientras el pedido espera el pago;
     * «Pago confirmado» hasta que se despacha. Los pedidos ya despachados, entregados o cancelados no aparecen; siguen en
     * Notificaciones.
     */
    async latest(ctx: RequestContext, afterId?: ID | null) {
        const params: unknown[] = [Number(ctx.channelId), [...ORDER_NOTICE_KINDS], ACTIVE_NOTICE_STATES.awaitingPayment, ACTIVE_NOTICE_STATES.paid];
        if (afterId) params.push(Number(afterId));
        const ids: Array<{ id: number }> = await this.connection.getRepository(ctx, ShippingNotification).query(
            `SELECT n.id FROM shipping_notification n JOIN "order" o ON o.id = n."orderId"
              WHERE n."channelId" = $1 AND n."readAt" IS NULL AND n.kind = ANY($2::text[])
                AND ((n.kind IN ('NEW_ORDER', 'PAYMENT_PROOF') AND o.state = ANY($3::text[])) OR (n.kind = 'PAYMENT_CONFIRMED' AND o.state = ANY($4::text[])))
                ${afterId ? 'AND n.id > $5' : ''}
              ORDER BY n.id DESC LIMIT 20`,
            params,
        );
        if (!ids.length) return [];
        return this.connection.getRepository(ctx, ShippingNotification).find({ where: { id: In(ids.map(row => row.id)) }, order: { id: 'DESC' } });
    }
}
