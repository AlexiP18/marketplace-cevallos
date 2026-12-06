import { Injectable } from '@nestjs/common';
import { ChannelService, EventBus, ID, isGraphQlErrorResult, Order, OrderService, FulfillmentService, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { CommunityShipmentService } from '../../shipping/services/community-shipment.service';
import type { CommunityShipment } from '../../shipping/entities/community-shipment.entity';
import { WarehouseDispatchDocument } from '../entities/warehouse-dispatch-document.entity';
import { WarehouseOrderOperation } from '../entities/warehouse-order-operation.entity';
import { DispatchDocumentsSentEvent } from '../events/dispatch-documents-sent.event';
import { DISPATCH_DOCUMENT_LABELS, DISPATCH_DOCUMENT_LIMITS, missingDispatchDocuments, validateDispatchDocument } from './dispatch-document';
import { communityDispatchPlan, communityOrderStatus, handoverBlocker, type CommunityOrderRow } from './community-dispatch-rules';
import { WarehouseService } from './warehouse.service';

/** Mismo bloqueo que el despacho de un pedido de taller (`WarehouseService.operationalOrder`). */
const ORDER_LOCK = 17917761;

/**
 * ECOMM-190: envío comunitario en «Pagos y despacho». Cada taller entrega sus pares al almacén de turno con su factura;
 * el almacén de turno adjunta las dos guías y su factura y despacha a la vez los pedidos de todos los talleres.
 *
 * Los documentos del almacén de turno se guardan en `warehouse_dispatch_document` con su canal y el id del pedido del
 * comprador (Aggregate), que es uno por envío. Las consultas de esta clase leen pedidos de otros canales del mismo envío:
 * solo las usa el almacén de turno de ese envío (`CommunityShipmentService.lockConsolidated` o `consolidating`).
 */
@Injectable()
export class CommunityDispatchService {
    constructor(
        private connection: TransactionalConnection,
        private warehouse: WarehouseService,
        private community: CommunityShipmentService,
        private orderService: OrderService,
        private fulfillments: FulfillmentService,
        private channels: ChannelService,
        private events: EventBus,
    ) {}

    /** Pedidos de taller del envío, con su pago, alistamiento, factura y entrega. */
    private async orders(ctx: RequestContext, shipment: CommunityShipment): Promise<CommunityOrderRow[]> {
        const rows: Array<Omit<CommunityOrderRow, 'handedOver'>> = await this.connection.getRepository(ctx, Order).query(`
            SELECT o.id::text AS "orderId", o.code, o.state, line."sellerChannelId"::text AS "channelId", coalesce(sp."businessName", 'Taller') AS workshop,
                   (SELECT coalesce(sum(l.quantity), 0) FROM order_line l WHERE l."orderId" = o.id)::int AS pairs,
                   (SELECT count(*) FROM warehouse_pick_scan s WHERE s."orderId" = o.id)::int AS scanned,
                   EXISTS (SELECT 1 FROM warehouse_dispatch_document d WHERE d."orderId" = o.id AND d.kind = 'FACTURA') AS invoice
              FROM "order" o
              LEFT JOIN LATERAL (SELECT l."sellerChannelId" FROM order_line l WHERE l."orderId" = o.id AND l."sellerChannelId" IS NOT NULL LIMIT 1) line ON true
              LEFT JOIN seller_profile sp ON sp."channelId" = line."sellerChannelId"
             WHERE o."aggregateOrderId" = $1 AND line."sellerChannelId"::text = ANY($2::text[])
             ORDER BY o.id`, [shipment.aggregateOrderId, shipment.participants.map(item => String(item.channelId))]);
        return rows.map(row => ({
            ...row,
            handedOver: shipment.participants.some(item => item.channelId === row.channelId && item.handedOver),
            consolidates: row.channelId === String(shipment.consolidatorChannelId),
        }));
    }

    private documents(ctx: RequestContext, shipment: CommunityShipment) {
        return this.connection.getRepository(ctx, WarehouseDispatchDocument).find({ where: { channelId: Number(ctx.channelId), orderId: shipment.aggregateOrderId }, order: { id: 'ASC' } });
    }

    /** Sección «Envío comunitario» del almacén de turno: envíos que consolida, con cada taller y sus documentos. */
    async board(ctx: RequestContext) {
        await this.warehouse.assertDispatchActor(ctx);
        const shipments = await this.community.consolidating(ctx);
        return Promise.all(shipments.map(async shipment => {
            const orders = await this.orders(ctx, shipment);
            const plan = communityDispatchPlan(orders);
            const documents = await this.documents(ctx, shipment);
            const missing = shipment.status === 'PENDING' ? missingDispatchDocuments(documents.map(document => document.kind)) : null;
            return {
                id: String(shipment.id), orderCode: shipment.orderCode, createdAt: shipment.createdAt, status: shipment.status, trackingCode: shipment.trackingCode,
                carrierName: shipment.carrierName, carrierPhone: shipment.carrierPhone, destination: shipment.destination, totalWeightKg: shipment.totalWeightKg, cost: shipment.cost,
                orders: orders.map(row => ({ ...row, status: communityOrderStatus(row), own: row.channelId === String(ctx.channelId) })),
                documents, blocker: shipment.status === 'PENDING' ? (plan.blocker ?? missing) : null,
            };
        }));
    }

    /** El taller registra (o deshace) la entrega de sus pares al almacén de turno. */
    async handOver(ctx: RequestContext, orderId: ID, handedOver: boolean) {
        const order = await this.warehouse.lockedDispatchOrder(ctx, orderId);
        const shipment = await this.community.forSellerOrder(ctx, order.id);
        if (!shipment || shipment.status !== 'PENDING') throw new UserInputError('Este pedido no está en un envío comunitario pendiente.');
        if (handedOver) {
            const [row]: Array<{ pairs: number; scanned: number; invoice: boolean }> = await this.connection.getRepository(ctx, Order).query(`
                SELECT (SELECT coalesce(sum(l.quantity), 0) FROM order_line l WHERE l."orderId" = $1)::int AS pairs,
                       (SELECT count(*) FROM warehouse_pick_scan s WHERE s."orderId" = $1)::int AS scanned,
                       EXISTS (SELECT 1 FROM warehouse_dispatch_document d WHERE d."orderId" = $1 AND d."channelId" = $2 AND d.kind = 'FACTURA') AS invoice`,
                [Number(order.id), Number(ctx.channelId)]);
            const settled = order.payments.filter(payment => payment.state === 'Settled').reduce((sum, payment) => sum + payment.amount, 0) >= order.totalWithTax;
            const blocker = handoverBlocker({ state: settled ? order.state : 'ArrangingPayment', pairs: row?.pairs ?? 0, scanned: row?.scanned ?? 0, invoice: Boolean(row?.invoice) });
            if (blocker) throw new UserInputError(blocker);
        }
        await this.community.recordHandover(ctx, shipment.id, ctx.channelId, handedOver);
        const repo = this.connection.getRepository(ctx, WarehouseOrderOperation);
        const record = await repo.findOne({ where: { channelId: Number(ctx.channelId), orderId: Number(order.id) } }) || new WarehouseOrderOperation({ channelId: Number(ctx.channelId), orderId: Number(order.id), details: {} });
        const { handover: _previous, ...rest } = record.details ?? {};
        record.details = handedOver
            ? { ...rest, handover: { date: new Date().toISOString(), actor: String(ctx.activeUserId), shipmentId: String(shipment.id), consolidator: await this.community.consolidatorName(ctx, shipment) } }
            : rest;
        await repo.save(record);
        return true;
    }

    /** Guía de remisión, guía de envío o factura del almacén de turno para el envío: una de cada tipo, de hasta 1 MB. */
    async addDocument(ctx: RequestContext, input: { shipmentId: ID; kind: string; fileName: string; file: string }) {
        await this.warehouse.assertDispatchActor(ctx);
        const shipment = await this.community.lockConsolidated(ctx, input.shipmentId);
        if (shipment.status !== 'PENDING') throw new UserInputError('Este envío comunitario ya se despachó.');
        const checked = validateDispatchDocument(input);
        const repo = this.connection.getRepository(ctx, WarehouseDispatchDocument);
        const taken = `Ya adjuntaste la ${DISPATCH_DOCUMENT_LABELS[checked.kind].toLowerCase()} de este envío. Quítala para adjuntar otra.`;
        if (await repo.count({ where: { orderId: shipment.aggregateOrderId, kind: checked.kind } }) >= DISPATCH_DOCUMENT_LIMITS.perKind) throw new UserInputError(taken);
        let saved: WarehouseDispatchDocument;
        try {
            saved = await repo.save(new WarehouseDispatchDocument({ channelId: Number(ctx.channelId), orderId: shipment.aggregateOrderId, ...checked, uploadedBy: String(ctx.activeUserId), data: input.file }));
        } catch (error) {
            if ((error as { code?: string }).code === '23505') throw new UserInputError(taken);
            throw error;
        }
        return { id: saved.id, kind: saved.kind, fileName: saved.fileName, mimeType: saved.mimeType, size: saved.size, createdAt: saved.createdAt };
    }

    /**
     * El almacén de turno despacha el envío: con sus tres documentos y todos los pedidos pagados entregados, despacha a la
     * vez cada pedido de taller con el transportista y la guía del envío. Todo ocurre en una transacción: si un pedido no
     * se puede despachar, no se despacha ninguno.
     */
    async dispatch(ctx: RequestContext, shipmentId: ID, trackingCode: string, sendToCustomer: boolean) {
        await this.warehouse.assertDispatchActor(ctx);
        const shipment = await this.community.lockConsolidated(ctx, shipmentId);
        if (shipment.status !== 'PENDING') throw new UserInputError('Este envío comunitario ya no está pendiente.');
        const code = (trackingCode ?? '').trim();
        if (code.length < 3 || code.length > 80) throw new UserInputError('Escribe el número de guía del transportista.');
        const shipmentDocuments = await this.documents(ctx, shipment);
        const missing = missingDispatchDocuments(shipmentDocuments.map(document => document.kind));
        if (missing) throw new UserInputError(missing);
        const repo = this.connection.getRepository(ctx, Order);
        const ids: Array<{ id: number }> = await repo.query(`SELECT id FROM "order" WHERE "aggregateOrderId" = $1 ORDER BY id`, [shipment.aggregateOrderId]);
        for (const { id } of ids) await repo.query('SELECT pg_advisory_xact_lock($1, $2)', [ORDER_LOCK, id]);
        const plan = communityDispatchPlan(await this.orders(ctx, shipment));
        if (plan.blocker) throw new UserInputError(plan.blocker);
        const consolidator = await this.community.consolidatorName(ctx, shipment);
        const trackingUrl = shipment.trackingUrl ? shipment.trackingUrl.replace('{guia}', encodeURIComponent(code)) : '';
        const dispatched: Array<{ row: CommunityOrderRow; childCtx: RequestContext }> = [];
        for (const row of plan.included) {
            const channel = await this.channels.findOne(ctx, row.channelId);
            if (!channel) throw new UserInputError(`No se encontró el almacén de ${row.workshop}.`);
            // El pedido es de otro canal: el despacho se registra en el canal de su taller, dentro de esta transacción.
            const childCtx = ctx.copy(channel);
            const lines: Array<{ id: number; quantity: number }> = await repo.query(`SELECT id, quantity FROM order_line WHERE "orderId" = $1 AND quantity > 0 ORDER BY id`, [Number(row.orderId)]);
            const fulfillment = await this.orderService.createFulfillment(childCtx, { lines: lines.map(line => ({ orderLineId: line.id, quantity: line.quantity })), handler: { code: 'manual-fulfillment', arguments: [{ name: 'method', value: shipment.carrierName }, { name: 'trackingCode', value: code }] } });
            if (isGraphQlErrorResult(fulfillment)) throw new UserInputError(`${row.workshop}: ${fulfillment.message}`);
            const transition = await this.fulfillments.transitionToState(childCtx, fulfillment.id, 'Shipped');
            if (isGraphQlErrorResult(transition)) throw new UserInputError(`${row.workshop}: ${transition.message}`);
            const operations = this.connection.getRepository(ctx, WarehouseOrderOperation);
            const record = await operations.findOne({ where: { channelId: Number(row.channelId), orderId: Number(row.orderId) } }) || new WarehouseOrderOperation({ channelId: Number(row.channelId), orderId: Number(row.orderId), details: {} });
            record.details = { ...record.details, delivery: {
                carrier: shipment.carrierName, trackingCode: code, date: new Date().toISOString(), actor: String(ctx.activeUserId), fulfillmentId: String(fulfillment.id),
                code: `NE-${row.channelId}-${row.code}`, carrierId: null, trackingUrl, shippingCost: null, packageValue: null, weightKg: null,
                communityShipmentId: String(shipment.id), consolidator,
            } };
            await operations.save(record);
            dispatched.push({ row, childCtx });
        }
        await this.community.recordDispatched(ctx, shipment, code, dispatched.map(item => item.row.workshop));
        if (sendToCustomer) {
            const shared = await this.connection.getRepository(ctx, WarehouseDispatchDocument).createQueryBuilder('doc').addSelect('doc.data')
                .where('doc.orderId = :order AND doc.channelId = :channel', { order: shipment.aggregateOrderId, channel: ctx.channelId }).orderBy('doc.id', 'ASC').getMany();
            for (const { row, childCtx } of dispatched) {
                // Las dos guías y la factura del almacén de turno, más la factura del taller.
                const own = await this.connection.getRepository(ctx, WarehouseDispatchDocument).createQueryBuilder('doc').addSelect('doc.data')
                    .where('doc.orderId = :order AND doc.kind = :kind', { order: Number(row.orderId), kind: 'FACTURA' }).getMany();
                const files = [...shared, ...own];
                await this.events.publish(new DispatchDocumentsSentEvent(childCtx, row.orderId, {
                    carrier: shipment.carrierName, trackingCode: code, trackingUrl, shippingCost: null, weightKg: null, packageValue: null,
                }, files.map(document => ({ fileName: document.fileName, mimeType: document.mimeType, base64: document.data.slice(document.data.indexOf(',') + 1) }))));
                const operations = this.connection.getRepository(ctx, WarehouseOrderOperation);
                const record = await operations.findOne({ where: { channelId: Number(row.channelId), orderId: Number(row.orderId) } });
                if (record?.details?.delivery) {
                    record.details = { ...record.details, delivery: { ...record.details.delivery, sentToCustomerAt: new Date().toISOString(), sentDocuments: files.length } };
                    await operations.save(record);
                }
            }
        }
        return true;
    }
}
