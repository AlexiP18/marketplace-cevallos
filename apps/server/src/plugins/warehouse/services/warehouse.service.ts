import { validatePaymentProof } from './payment-proof';
import { pickAttributes } from './pick-attributes';
import { Injectable } from '@nestjs/common';
import {
    Allocation, Channel, ChannelService, EventBus, ForbiddenError, ID, Order, OrderLine, Permission,
    ProductVariant, RequestContext, StockLevel, StockLocation, StockLocationService,
    StockMovementService, TransactionalConnection, UserInputError, OrderService, FulfillmentService, isGraphQlErrorResult,
} from '@vendure/core';
import { IsNull, In } from 'typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { WarehouseUser } from '../../multivendor/entities/warehouse-user.entity';
import { WarehouseShelf } from '../entities/warehouse-shelf.entity';
import { WarehouseMovementNote } from '../entities/warehouse-movement-note.entity';
import { WarehousePickScan } from '../entities/warehouse-pick-scan.entity';
import { WarehouseOrderOperation } from '../entities/warehouse-order-operation.entity';
import { WarehouseReceptionArea, type HoldingAreaKind } from '../entities/warehouse-reception-area.entity';
import { WarehousePairService } from './warehouse-pair.service';
import { WarehouseProductInfoService } from './warehouse-product-info.service';
import { PAIR_STATES, type PairState } from '../entities/warehouse-pair.entity';
import { LABEL_WITHOUT_PAIR, isIsolated, pairStateAdvice, parseShelfScan, placementBlock } from '../pair-states';
import { comparePositions, normalizeShelfLayout, positionCode, positionFits, validatePosition, type ShelfLayout } from '../shelf-layout';
import { normalizeScannedCode } from '../../shared/scanned-code';
import { isBoxScan } from '../../shared/box-barcode';
import { isAdjustmentReason, minimumAdjustmentNote, type KardexReason } from '../adjustment-reasons';
import { LabelCodeService, NOT_A_BOX } from '../../labeling/services/label-code.service';
import { WarehouseReservation } from './warehouse-reservation';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import { PaymentProofSubmittedEvent } from '../events/payment-proof-submitted.event';
import { PaymentProofRetryEvent } from '../events/payment-proof-retry.event';
import { DispatchDocumentsSentEvent } from '../events/dispatch-documents-sent.event';
import { orderProgress, type WorkshopOrderRow } from './order-progress';
import { WarehouseDispatchDocument } from '../entities/warehouse-dispatch-document.entity';
import { DISPATCH_DOCUMENT_LABELS, DISPATCH_DOCUMENT_LIMITS, missingDispatchDocuments, validateDispatchDocument } from './dispatch-document';
import { MarketplaceShippingService } from '../../shipping/services/marketplace-shipping.service';
import { CommunityShipmentService } from '../../shipping/services/community-shipment.service';
import { isKardexArea, KARDEX_AREAS, kardexAreaSql, kardexKind, kardexRoute, placeName } from '../kardex-movements';

type ShelfInput = { code: string; description?: string; sourceLocationId?: ID; levels?: number | null; columnsPerLevel?: number[] | null };
type ShelfUpdateInput = { id: ID; description?: string | null; levels: number; columnsPerLevel?: number[] | null };
type PairFilter = { shelfId?: ID | null; level?: number | null; column?: number | null; state?: string | null; search?: string | null; skip?: number | null; take?: number | null };
type StockInput = { variantId: ID; shelfId: ID; quantity: number; reason?: string; reasonCode?: string };
/** ECOMM-200: sin `shelfId` el ingreso queda en recepción y se ubica después escaneando cada par. `requestKey` evita sumar dos veces un reintento. */
type ReceiveInput = { variantId: ID; quantity: number; reason?: string; requestKey?: string | null; orderKey?: string | null };
/** ECOMM-221: la clave de un guardado, convertida en el identificador de su orden dentro del almacén. */
export function receiptOrderId(channelId: ID, orderKey: string) {
    if (!/^[A-Za-z0-9_-]{8,60}$/.test(orderKey)) throw new UserInputError('La clave de la orden no es válida. Vuelve a intentarlo.');
    const hex = createHash('sha256').update(`${channelId}:${orderKey}`).digest('hex');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
type SerializeInput = { variantId: ID; shelfId: ID; quantity: number; requestKey?: string | null };
type PlacePairInput = { code: string; shelf: string; level?: number | null; column?: number | null };
type PlacementInput = { variantId: ID; sourceLocationId: ID; shelfId: ID; quantity: number };
type MoveInput = { variantId: ID; fromShelfId: ID; toShelfId: ID; quantity: number; reason: string };
type ScanInput = { orderLineId: ID; shelfId?: ID | null; code: string };
export type WarehouseScope = { channel: Channel; slug: string };
/** Destino de un traslado: una percha o, desde ECOMM-201, la ubicación de cuarentena (con su nombre como código). */
export type TransferTarget = { stockLocation: StockLocation; code: string };
/** ECOMM-141: datos opcionales del despacho. Importes en centavos. */
export type DispatchDetailsInput = { carrierId?: ID | null; shippingCost?: number | null; packageValue?: number | null; weightKg?: number | null; sendToCustomer?: boolean | null };

@Injectable()
export class WarehouseService {
    constructor(
        private connection: TransactionalConnection,
        private locations: StockLocationService,
        private movements: StockMovementService,
        private channels: ChannelService,
        private orderService: OrderService,
        private fulfillments: FulfillmentService,
        private labelCodes: LabelCodeService,
        private reservations: WarehouseReservation,
        private sellerProfiles: SellerProfileService,
        private events: EventBus,
        private shipping: MarketplaceShippingService,
        private community: CommunityShipmentService,
        private pairs: WarehousePairService,
        private productInfo: WarehouseProductInfoService,
    ) {}

    private async operationalOrder(ctx: RequestContext, orderId: ID, lock = false) {
        await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']);
        if (lock) {
            await this.connection.getRepository(ctx, Order).query('SELECT pg_advisory_xact_lock($1, $2)', [17917761, Number(orderId)]);
            await this.connection.getRepository(ctx, Order).query('SELECT o.id FROM "order" o WHERE o.id=$1 AND EXISTS(SELECT 1 FROM order_channels_channel c WHERE c."orderId"=o.id AND c."channelId"=$2) FOR UPDATE', [orderId,ctx.channelId]);
        }
        const order = await this.connection.findOneInChannel(ctx, Order, orderId, ctx.channelId, {
            relations: ['lines', 'lines.productVariant', 'customer', 'payments'],
        });
        if (!order || order.type === 'Aggregate' || order.lines.some(line => line.sellerChannelId && String(line.sellerChannelId) !== String(ctx.channelId))) throw new ForbiddenError();
        return order;
    }

    /** Para otros dominios: exige que el usuario administre o despache el almacén dueño del pedido (ECOMM-127). */
    async assertDispatchOrder(ctx: RequestContext, orderId: ID) {
        await this.operationalOrder(ctx, orderId);
    }

    /** ECOMM-190: pedido del almacén activo, bloqueado hasta el fin de la transacción, para la entrega al turno. */
    lockedDispatchOrder(ctx: RequestContext, orderId: ID) {
        return this.operationalOrder(ctx, orderId, true);
    }

    /** ECOMM-190: exige que el usuario administre o despache el almacén activo. */
    async assertDispatchActor(ctx: RequestContext) {
        await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']);
    }

    async dispatchOrders(ctx: RequestContext) {
        await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']);
        // ECOMM-246: con qué nombre se presenta el taller al escribir al comprador por su pago.
        const workshop = (await this.sellerProfiles.findByChannel(ctx, ctx.channelId))?.businessName ?? '';
        const query = () => this.connection.getRepository(ctx, Order).createQueryBuilder('o')
            .innerJoin('o.channels', 'channel', 'channel.id = :channelId', { channelId: ctx.channelId })
            .leftJoinAndSelect('o.lines', 'line').leftJoinAndSelect('line.productVariant', 'variant')
            .leftJoinAndSelect('variant.translations', 'variantTranslation')
            .leftJoinAndSelect('o.customer', 'customer')
            .where('o.type <> :aggregate AND o.state IN (:...states)', { aggregate: 'Aggregate', states: ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled', 'PartiallyFulfilled', 'Shipped', 'Delivered', 'Cancelled'] });
        const recent = await query().orderBy('o.updatedAt', 'DESC').take(100).getMany();
        // ECOMM-120 (revisión de la MR): los comprobantes pendientes siempre aparecen, aunque el pedido quede fuera de los
        // 100 más recientes; así la lista coincide con la alerta y el enlace del correo encuentra el pedido.
        const pending = (await this.pendingProofs(ctx).select('op.orderId', 'orderId').getRawMany<{ orderId: number }>()).map(row => Number(row.orderId));
        const missing = pending.filter(id => !recent.some(order => Number(order.id) === id));
        const orders = [...(missing.length ? await query().andWhere('o.id IN (:...missing)', { missing }).getMany() : []), ...recent];
        // Auditoría (P3): solo las operaciones de los pedidos listados, no todas las del canal.
        const records = orders.length ? await this.connection.getRepository(ctx, WarehouseOrderOperation).find({ where: { channelId: Number(ctx.channelId), orderId: In(orders.map(order => Number(order.id))) } }) : [];
        // ECOMM-146: pares escaneados y cuándo se terminó el alistamiento, para ordenar «Por despachar».
        // ECOMM-190: pedidos de un envío comunitario, con el almacén de turno y si ya se le entregaron los pares.
        const shipments = await this.community.forSellerOrders(ctx, orders.map(order => order.id));
        const consolidators = new Map(await Promise.all([...new Set(shipments.values())].map(async shipment => [String(shipment.id), await this.community.consolidatorName(ctx, shipment)] as const)));
        const scans: Array<{ orderId: number; scanned: number; lastAt: Date }> = orders.length ? await this.connection.getRepository(ctx, WarehousePickScan).query(
            `SELECT "orderId", count(*)::int AS scanned, max("createdAt") AS "lastAt" FROM warehouse_pick_scan WHERE "orderId" = ANY($1::int[]) GROUP BY "orderId"`, [orders.map(order => Number(order.id))]) : [];
        return orders.filter(order => !order.lines.some(line => line.sellerChannelId && String(line.sellerChannelId) !== String(ctx.channelId))).map(order => ({
            id: String(order.id), code: order.code, state: order.state, total: order.totalWithTax, currency: order.currencyCode,
            workshop,
            customer: order.customer ? `${order.customer.firstName} ${order.customer.lastName}` : '',
            email: order.customer?.emailAddress || '', address: order.shippingAddress,
            // ECOMM-141: para el visor del comprobante.
            phone: order.customer?.phoneNumber || order.shippingAddress?.phoneNumber || '', placedAt: order.orderPlacedAt ?? order.createdAt,
            lines: order.lines.map(line => ({ id: String(line.id), sku: line.productVariant.sku, name: line.productVariant.translations?.[0]?.name || line.productVariant.sku, quantity: line.quantity, total: line.proratedLinePriceWithTax })),
            operation: records.find(record => record.orderId === Number(order.id))?.details || {},
            community: (() => {
                const shipment = shipments.get(String(order.id));
                return shipment ? { shipmentId: String(shipment.id), status: shipment.status, consolidator: consolidators.get(String(shipment.id)) ?? '',
                    isConsolidator: String(shipment.consolidatorChannelId) === String(ctx.channelId),
                    handedOver: shipment.participants.some(item => item.channelId === String(ctx.channelId) && item.handedOver) } : null;
            })(),
            picking: (() => {
                const total = order.lines.reduce((sum, line) => sum + line.quantity, 0);
                const row = scans.find(scan => Number(scan.orderId) === Number(order.id));
                const scanned = Math.min(total, row?.scanned ?? 0);
                return { scanned, total, completedAt: total > 0 && scanned >= total && row ? new Date(row.lastAt).toISOString() : null };
            })(),
        }));
    }

    /**
     * ECOMM-158: trabajo pendiente del almacén activo para el aviso de entrada al dashboard, a partir de los pedidos y no
     * de los avisos sin leer. Un pago con PayPal se confirma al instante y su aviso de compra deja de estar activo; un aviso
     * leído tampoco quita el trabajo. Así, mientras haya pedidos pagados sin despachar, el aviso aparece en cada inicio de
     * sesión. Mismas pestañas que Pagos y despacho: «Por despachar» es PaymentSettled sin despacho registrado; se separan
     * los que faltan alistar de los ya alistados. Los comprobantes solo cuentan para quien puede revisarlos.
     */
    async pendingWork(ctx: RequestContext) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const toReview = await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']).then(() => this.pendingProofs(ctx).getCount(), () => 0);
        const [row]: Array<{ toPick: number; toDispatch: number }> = await this.connection.getRepository(ctx, Order).query(
            `WITH ready AS (
                SELECT o.id, sum(l.quantity)::int AS total
                  FROM "order" o
                  JOIN order_channels_channel oc ON oc."orderId" = o.id AND oc."channelId" = $1
                  JOIN order_line l ON l."orderId" = o.id
                  LEFT JOIN warehouse_order_operation op ON op."orderId" = o.id AND op."channelId" = $1
                 WHERE o.state = 'PaymentSettled' AND o.type <> 'Aggregate' AND (op.details -> 'delivery') IS NULL
                   -- ECOMM-190: un pedido entregado al almacén de turno ya no espera el despacho de este almacén.
                   AND (op.details -> 'handover') IS NULL
                   AND NOT EXISTS (SELECT 1 FROM order_line other WHERE other."orderId" = o.id AND other."sellerChannelId" IS NOT NULL AND other."sellerChannelId" <> $1)
                 GROUP BY o.id
             ), scans AS (
                SELECT "orderId", count(*)::int AS scanned FROM warehouse_pick_scan WHERE "orderId" IN (SELECT id FROM ready) GROUP BY "orderId"
             )
             SELECT count(*) FILTER (WHERE coalesce(s.scanned, 0) < r.total)::int AS "toPick",
                    count(*) FILTER (WHERE coalesce(s.scanned, 0) >= r.total)::int AS "toDispatch"
               FROM ready r LEFT JOIN scans s ON s."orderId" = r.id`,
            [Number(profile.channel.id)],
        );
        return { toReview, toPick: row?.toPick ?? 0, toDispatch: row?.toDispatch ?? 0 };
    }

    /** Comprobantes del taller activo que esperan revisión: alimenta la alerta del dashboard (ECOMM-120). */
    async pendingProofCount(ctx: RequestContext) {
        await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']);
        return this.pendingProofs(ctx).getCount();
    }

    /** Operaciones con comprobante pendiente de pedidos por pagar del canal activo (alerta y lista de despacho). */
    private pendingProofs(ctx: RequestContext) {
        return this.connection.getRepository(ctx, WarehouseOrderOperation).createQueryBuilder('op')
            .innerJoin(Order, 'o', 'o.id = op.orderId AND o.state = :state', { state: 'ArrangingPayment' })
            .where('op.channelId = :channel', { channel: ctx.channelId })
            .andWhere(`op.details ->> 'status' = 'PENDING'`);
    }

    async saveProof(ctx: RequestContext, input: { orderId: ID; reference: string; institution: string; amount: number; file: string }) {
        const order = await this.operationalOrder(ctx, input.orderId, true);
        if (order.state !== 'ArrangingPayment') throw new UserInputError('Solo puedes adjuntar comprobantes a pedidos pendientes de pago.');
        if ((order.payments || []).some(payment => ['Settled', 'Authorized'].includes(payment.state))) throw new UserInputError('Este pedido ya tiene un pago registrado. Revisa sus pagos antes de adjuntar otro comprobante.');
        const reference = input.reference.trim();
        const institution = input.institution.trim();
        if (reference.length < 3 || reference.length > 100 || institution.length < 3 || institution.length > 150) throw new UserInputError('Ingresa una referencia y entidad financiera válidas.');
        if (!Number.isSafeInteger(input.amount) || input.amount !== order.totalWithTax) throw new UserInputError('El importe del comprobante debe coincidir con el total del pedido.');
        validatePaymentProof(input, order.totalWithTax);
        const repo = this.connection.getRepository(ctx, WarehouseOrderOperation);
        const record = await repo.findOne({ where: { channelId: Number(ctx.channelId), orderId: Number(order.id) } }) || new WarehouseOrderOperation({ channelId: Number(ctx.channelId), orderId: Number(order.id) });
        record.details = { reference, institution, amount: input.amount, status: 'PENDING', uploadedBy: String(ctx.activeUserId), uploadedAt: new Date().toISOString() };
        record.proof = input.file;
        await repo.save(record);
        return true;
    }

    /** Pedido del comprador (su carrito, o el indicado por ECOMM-131), bloqueado, con sus pedidos hijo por taller (también bloqueados). */
    private async customerOrderWithChildren(tx: RequestContext, ctx: RequestContext, orderId?: ID) {
        const id = orderId ?? ctx.session?.activeOrderId;
        if (!id) throw new ForbiddenError();
        await this.connection.getRepository(tx, Order).query('SELECT id FROM "order" WHERE id=$1 FOR UPDATE', [id]);
        const order = await this.connection.findOneInChannel(tx, Order, id, tx.channelId, {relations: ['customer.user']});
        if (!order || order.state !== 'ArrangingPayment' || (order.customer?.user && String(order.customer.user.id) !== String(ctx.activeUserId))) throw new ForbiddenError();
        const ids = await this.connection.getRepository(tx, Order).query('SELECT id FROM "order" WHERE "aggregateOrderId"=$1 ORDER BY id', [order.id]);
        for (const child of ids) {
            await this.connection.getRepository(tx, Order).query('SELECT pg_advisory_xact_lock($1,$2)', [17917761, child.id]);
            await this.connection.getRepository(tx, Order).query('SELECT id FROM "order" WHERE id=$1 FOR UPDATE', [child.id]);
        }
        const children = await this.connection.getRepository(tx, Order).find({where: {aggregateOrderId: order.id}, relations: ['lines', 'payments'], order: {id: 'ASC'}});
        return {order, children};
    }

    private async childSeller(tx: RequestContext, child: Order) {
        const channelId = Number(child.lines[0]?.sellerChannelId);
        if (!channelId || child.lines.some(line => Number(line.sellerChannelId) !== channelId)) throw new ForbiddenError();
        const seller = await this.connection.getRepository(tx, SellerProfile).findOne({where: {channel: {id: channelId}}, relations: ['channel']});
        if (!seller) throw new ForbiddenError();
        return seller;
    }

    private static acceptsManualPayment(seller: SellerProfile) {
        return seller.status === 'ACTIVE' && (Boolean(seller.paymentModalities?.transferenciaBancaria) || (seller.digitalWallets ?? []).length > 0);
    }

    /**
     * Comprobante del comprador para la parte de un taller (`channelCode`). El importe debe ser el del
     * pedido de ese taller; solo se registra en su pedido hijo y queda pendiente de revisión en Bodega.
     */
    async saveCustomerProof(ctx: RequestContext, input: {channelCode: string; reference: string; institution: string; amount: number; file: string}, expiresAt: Date, orderId?: ID) {
        return this.connection.withTransaction(ctx, async tx => {
            const {children} = await this.customerOrderWithChildren(tx, ctx, orderId);
            if (expiresAt <= new Date()) throw new UserInputError('La reserva expiró.');
            if (!children.length) throw new UserInputError('El pedido todavía no está preparado para recibir comprobantes.');
            for (const child of children) {
                const seller = await this.childSeller(tx, child);
                if (seller.channel.code !== input.channelCode) continue;
                if (child.state !== 'ArrangingPayment' || child.payments.some(p => ['Settled', 'Authorized'].includes(p.state))) throw new UserInputError('La parte de este taller no admite comprobantes pendientes.');
                if (!WarehouseService.acceptsManualPayment(seller)) throw new UserInputError('Este taller no acepta transferencia ni billeteras digitales.');
                validatePaymentProof(input, child.totalWithTax);
                const repo = this.connection.getRepository(tx, WarehouseOrderOperation);
                const record = await repo.findOneBy({orderId: Number(child.id), channelId: Number(seller.channel.id)}) || new WarehouseOrderOperation({orderId: Number(child.id), channelId: Number(seller.channel.id)});
                if (record.details?.status === 'APPROVED') throw new UserInputError('El comprobante ya fue aprobado.');
                record.details = {...record.details, reference: input.reference.trim(), institution: input.institution.trim(), amount: child.totalWithTax, status: 'PENDING', uploadedBy: 'CUSTOMER', uploadedAt: new Date().toISOString()};
                record.proof = input.file;
                await repo.save(record);
                // Aviso al taller (ECOMM-87); se entrega cuando la transacción confirma.
                await this.events.publish(new PaymentProofSubmittedEvent(tx, {orderId: child.id, channelId: seller.channel.id, amount: child.totalWithTax, currencyCode: child.currencyCode, reference: record.details.reference, institution: record.details.institution, expiresAt}));
                return true;
            }
            throw new UserInputError('El taller indicado no forma parte de este pedido.');
        });
    }

    /**
     * ECOMM-131: cada parte vigente del pedido está pagada o tiene un comprobante enviado o aprobado. Las partes
     * canceladas (reserva vencida) no cuentan; sin partes vigentes no hay nada que esperar.
     */
    async allPartsSubmitted(ctx: RequestContext, orderId: ID) {
        return this.connection.withTransaction(ctx, async tx => {
            const live = (await this.customerOrderWithChildren(tx, ctx, orderId)).children.filter(child => child.state !== 'Cancelled');
            if (!live.length) return false;
            for (const child of live) {
                if (child.payments.some(payment => ['Settled', 'Authorized'].includes(payment.state))) continue;
                const seller = await this.childSeller(tx, child);
                const record = await this.connection.getRepository(tx, WarehouseOrderOperation).findOneBy({orderId: Number(child.id), channelId: Number(seller.channel.id)});
                if (!['PENDING', 'APPROVED'].includes(String(record?.details?.status))) return false;
            }
            return true;
        });
    }

    /**
     * Qué pagar a cada taller del pedido: importe exacto, QR, cuenta de transferencia y estado del comprobante. Sin
     * `orderId`, el carrito del comprador; con él, ese pedido suyo (ECOMM-131).
     */
    async paymentInstructions(ctx: RequestContext, orderId?: ID) {
        return this.connection.withTransaction(ctx, async tx => {
            const {children} = await this.customerOrderWithChildren(tx, ctx, orderId);
            const result = [];
            for (const child of children) {
                // ECOMM-127: la parte de un taller cuya reserva venció (pedido cancelado) ya no se paga.
                if (child.state === 'Cancelled') continue;
                const seller = await this.childSeller(tx, child);
                const record = await this.connection.getRepository(tx, WarehouseOrderOperation).findOneBy({orderId: Number(child.id), channelId: Number(seller.channel.id)});
                const transfer = Boolean(seller.paymentModalities?.transferenciaBancaria);
                const account = seller.primaryBankAccount;
                result.push({
                    channelId: Number(seller.channel.id),
                    channelCode: seller.channel.code,
                    workshop: seller.businessName,
                    amount: child.totalWithTax,
                    currencyCode: child.currencyCode,
                    acceptsManualPayment: WarehouseService.acceptsManualPayment(seller),
                    bankAccount: transfer && account ? {bankName: account.bankName, accountType: account.accountType, accountNumber: account.accountNumber, accountHolderName: account.accountHolderName ?? null, accountHolderId: account.accountHolderId ?? null} : null,
                    wallets: await this.sellerProfiles.walletsView(tx, seller),
                    whatsapp: this.sellerProfiles.paymentWhatsapp(seller),
                    proofStatus: record?.details?.status ?? null,
                    // ECOMM-164: motivo y fecha del rechazo, para pedir otro comprobante sin perder la reserva.
                    proofReason: record?.details?.status === 'REJECTED' ? (record.details.reason || null) : null,
                    proofReviewedAt: record?.details?.status === 'REJECTED' ? (record.details.reviewedAt ?? null) : null,
                    paid: child.payments.some(payment => ['Settled', 'Authorized'].includes(payment.state)),
                    // ECOMM-157: cupones del taller aplicados en el paso «Pago» y su descuento (ya incluido en `amount`).
                    couponCodes: child.couponCodes ?? [],
                    discount: (child.discounts ?? []).reduce((sum, discount) => sum + discount.amountWithTax, 0),
                });
            }
            return result;
        });
    }

    async paymentProof(ctx: RequestContext, orderId: ID) {
        await this.operationalOrder(ctx, orderId);
        const record = await this.connection.getRepository(ctx, WarehouseOrderOperation).createQueryBuilder('op').addSelect('op.proof')
            .where('op.channelId = :channel AND op.orderId = :order', { channel: ctx.channelId, order: orderId }).getOne();
        if (!record?.proof) throw new UserInputError('No hay un comprobante adjunto.');
        return record.proof;
    }

    /**
     * ECOMM-173: evidencia del comprobante de un pedido del almacén activo (datos y archivo), para que el taller reporte
     * al cliente ante el GAD Cevallos. Exige administrar o despachar el almacén. `null` si el pedido no tiene comprobante.
     */
    async proofEvidence(ctx: RequestContext, orderId: ID): Promise<{ details: Record<string, unknown>; proof: string } | null> {
        await this.operationalOrder(ctx, orderId);
        return this.proofOf(ctx, orderId, ctx.channelId);
    }

    /**
     * ECOMM-246: comprobante actual del pedido de un taller para que el GAD Cevallos decida un reclamo. Solo el
     * superadministrador, desde cualquier canal. `null` si el pedido no tiene comprobante.
     */
    async proofForCase(ctx: RequestContext, orderId: ID, channelId: ID): Promise<{ details: Record<string, unknown>; proof: string } | null> {
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        return this.proofOf(ctx, orderId, channelId);
    }

    private async proofOf(ctx: RequestContext, orderId: ID, channelId: ID) {
        const record = await this.connection.getRepository(ctx, WarehouseOrderOperation).createQueryBuilder('op').addSelect('op.proof')
            .where('op.channelId = :channel AND op.orderId = :order', { channel: channelId, order: orderId }).getOne();
        return record ? { details: record.details ?? {}, proof: record.proof ?? '' } : null;
    }

    /**
     * Revisión del comprobante de un pedido del taller. Aprobar registra el pago; rechazar cancela el pedido y libera los
     * pares, salvo con `keepReservation` (ECOMM-164), que solo rechaza el comprobante y deja la reserva vigente.
     */
    async reviewPayment(ctx: RequestContext, orderId: ID, approve: boolean, reason = '', keepReservation = false) {
        const order = await this.operationalOrder(ctx, orderId, true);
        const repo = this.connection.getRepository(ctx, WarehouseOrderOperation);
        const record = await repo.findOne({ where: { channelId: Number(ctx.channelId), orderId: Number(order.id) } });
        if (!record || record.details.status !== 'PENDING' || order.state !== 'ArrangingPayment') throw new UserInputError('El pedido no tiene un comprobante pendiente de revisión.');
        if ((order.payments || []).some(payment => ['Settled', 'Authorized'].includes(payment.state))) throw new UserInputError('El pedido ya tiene un pago registrado. Revisa sus pagos antes de continuar.');
        if (approve && record.details.amount !== order.totalWithTax) throw new UserInputError('El total del pedido cambió. Adjunta un comprobante actualizado.');
        const totalAtReview = order.totalWithTax;
        if (!approve && (reason.trim().length < 5 || reason.length > 500)) throw new UserInputError('Indica un motivo de rechazo de entre 5 y 500 caracteres.');
        if (!approve && keepReservation) {
            // ECOMM-164: «Rechazar y retener reserva». El pedido sigue esperando el pago con sus pares reservados y el mismo
            // plazo; el comprador ve el motivo y envía otro comprobante (saveCustomerProof acepta uno nuevo tras un rechazo).
            record.details = { ...record.details, status: 'REJECTED', reason: reason.trim(), retained: true, reviewedBy: String(ctx.activeUserId), reviewedAt: new Date().toISOString() };
            await repo.save(record);
            const [reservation] = await this.connection.getRepository(ctx, Order).query(`SELECT "expiresAt" FROM marketplace_reservation WHERE "orderId" = $1 AND status = 'PENDING'`, [Number(order.id)]);
            await this.events.publish(new PaymentProofRetryEvent(ctx, { orderId: order.id, channelId: ctx.channelId, reason: reason.trim(), expiresAt: reservation?.expiresAt ? new Date(reservation.expiresAt) : null }));
            return true;
        }
        if (!approve) await this.reservations.release(ctx,Number(orderId));
        const result = approve
            ? await this.orderService.addManualPaymentToOrder(ctx, { orderId, method: 'transferencia-validada', transactionId: record.details.reference, metadata: { institution: record.details.institution } })
            : await this.orderService.cancelOrder(ctx, { orderId, reason: reason.trim(), cancelShipping: true });
        if (isGraphQlErrorResult(result)) throw new UserInputError(result.message);
        // ECOMM-175: el total del pedido al revisarlo; al liberar la reserva el pedido queda cancelado y su total en 0
        // (lo usa la evidencia del reporte ante el GAD Cevallos).
        record.details = { ...record.details, status: approve ? 'APPROVED' : 'REJECTED', reason: reason.trim(), orderTotal: totalAtReview, reviewedBy: String(ctx.activeUserId), reviewedAt: new Date().toISOString() };
        await repo.save(record);
        return true;
    }

    /**
     * ECOMM-141: despacho del pedido de un taller. Además del transportista y la guía, guarda el costo del envío, el peso
     * y el valor del paquete; si se pide, envía al comprador los documentos adjuntos.
     */
    async dispatch(ctx: RequestContext, orderId: ID, carrier: string, trackingCode: string, details: DispatchDetailsInput = {}) {
        const order = await this.operationalOrder(ctx, orderId, true);
        if (order.state !== 'PaymentSettled' || order.payments.filter(payment => payment.state === 'Settled').reduce((sum, payment) => sum + payment.amount, 0) < order.totalWithTax) throw new UserInputError('El pago debe estar confirmado por el total antes de despachar.');
        if (carrier.trim().length < 3 || carrier.length > 150 || trackingCode.trim().length < 3 || trackingCode.length > 100) throw new UserInputError('Ingresa el transportista y número de guía válidos.');
        const money = (value: number | null | undefined, label: string) => {
            if (value == null) return null;
            if (!Number.isSafeInteger(value) || value < 0 || value > 10_000_000) throw new UserInputError(`Revisa ${label}.`);
            return value;
        };
        const shippingCost = money(details.shippingCost, 'el costo del envío');
        const packageValue = money(details.packageValue, 'el valor del paquete');
        if (details.weightKg != null && (!Number.isFinite(details.weightKg) || details.weightKg <= 0 || details.weightKg > 200)) throw new UserInputError('El peso del paquete debe estar entre 0 y 200 kg.');
        for (const line of order.lines) {
            const scanned = await this.connection.getRepository(ctx, WarehousePickScan).count({ where: { orderLineId: Number(line.id) } });
            if (scanned < line.quantity) throw new UserInputError('Faltan pares por validar en el alistamiento.');
        }
        // ECOMM-190: el pedido de un envío comunitario pendiente lo despacha el almacén de turno con los de los demás talleres.
        if ((await this.community.forSellerOrder(ctx, order.id))?.status === 'PENDING') throw new UserInputError('Este pedido va en el envío comunitario: entrégalo al almacén de turno con tu factura electrónica.');
        // ECOMM-180: guía de remisión, guía de envío y factura electrónica son obligatorias.
        const documents = await this.connection.getRepository(ctx, WarehouseDispatchDocument).find({ select: { kind: true }, where: { channelId: Number(ctx.channelId), orderId: Number(order.id) } });
        const missingDocuments = missingDispatchDocuments(documents.map(document => document.kind));
        if (missingDocuments) throw new UserInputError(missingDocuments);
        const carriers = await this.shipping.offeredCarriers(ctx).catch(() => []);
        const chosen = details.carrierId ? carriers.find(item => item.id === String(details.carrierId)) : undefined;
        if (details.carrierId && !chosen) throw new UserInputError('El transportista elegido no está en la lista de tu almacén.');
        const fulfillment = await this.orderService.createFulfillment(ctx, { lines: order.lines.map(line => ({ orderLineId: line.id, quantity: line.quantity })), handler: { code: 'manual-fulfillment', arguments: [{ name: 'method', value: carrier.trim() }, { name: 'trackingCode', value: trackingCode.trim() }] } });
        if (isGraphQlErrorResult(fulfillment)) throw new UserInputError(fulfillment.message);
        const transition = await this.fulfillments.transitionToState(ctx, fulfillment.id, 'Shipped');
        if (isGraphQlErrorResult(transition)) throw new UserInputError(transition.message);
        const repo = this.connection.getRepository(ctx, WarehouseOrderOperation);
        const record = await repo.findOne({ where: { channelId: Number(ctx.channelId), orderId: Number(orderId) } }) || new WarehouseOrderOperation({ channelId: Number(ctx.channelId), orderId: Number(orderId), details: {} });
        record.details = { ...record.details, delivery: {
            carrier: carrier.trim(), trackingCode: trackingCode.trim(), date: new Date().toISOString(), actor: String(ctx.activeUserId), fulfillmentId: String(fulfillment.id), code: `NE-${ctx.channelId}-${order.code}`,
            carrierId: chosen?.id ?? null, trackingUrl: chosen?.trackingUrl ? chosen.trackingUrl.replace('{guia}', encodeURIComponent(trackingCode.trim())) : '',
            shippingCost, packageValue, weightKg: details.weightKg ?? null,
        } };
        await repo.save(record);
        if (details.sendToCustomer) await this.sendDispatchDocuments(ctx, orderId);
        return true;
    }

    /**
     * ECOMM-143: avance del pedido de un comprador por taller (pago, alistamiento y despacho). `order` ya viene autorizado
     * por la Shop API (`orderByCode` o el carrito); con un pedido principal se leen sus pedidos de taller.
     */
    async customerProgress(ctx: RequestContext, order: Pick<Order, 'id' | 'type'>) {
        const rows: WorkshopOrderRow[] = await this.connection.getRepository(ctx, Order).query(`
            SELECT o.code, o.state, sp."businessName" AS workshop, line."sellerChannelId" AS "channelId",
                   (SELECT coalesce(sum(l.quantity), 0) FROM order_line l WHERE l."orderId" = o.id)::int AS pairs,
                   (SELECT count(*) FROM warehouse_pick_scan s WHERE s."orderId" = o.id)::int AS scanned,
                   op.details ->> 'status' AS proof, op.details ->> 'reason' AS reason, op.details ->> 'reviewedAt' AS "reviewedAt",
                   logo.id AS "logoId", logo.preview AS "logoPreview"
              FROM "order" o
              LEFT JOIN LATERAL (SELECT details FROM warehouse_order_operation w WHERE w."orderId" = o.id LIMIT 1) op ON true
              LEFT JOIN LATERAL (SELECT l."sellerChannelId" FROM order_line l WHERE l."orderId" = o.id LIMIT 1) line ON true
              LEFT JOIN seller_profile sp ON sp."channelId" = line."sellerChannelId"
              LEFT JOIN asset logo ON logo.id = sp."logoId"
             WHERE ${order.type === 'Aggregate' ? 'o."aggregateOrderId" = $1' : 'o.id = $1'}
             ORDER BY o.id`, [Number(order.id)]);
        const progress = orderProgress(rows);
        // ECOMM-147: para «Volver a comprar», los pares del taller rechazado. Al cancelarse, su pedido queda con cantidad 0;
        // el pedido del comprador (Aggregate) conserva las líneas originales.
        const rejected = progress.workshops.filter(item => item.rejection?.sellerChannelId != null);
        if (rejected.length && order.type === 'Aggregate') {
            const lines: Array<{ productVariantId: number; quantity: number; sellerChannelId: number }> = await this.connection.getRepository(ctx, Order).query(
                `SELECT "productVariantId", quantity, "sellerChannelId" FROM order_line WHERE "orderId" = $1 AND quantity > 0 AND "sellerChannelId" = ANY($2::int[]) ORDER BY id`,
                [Number(order.id), rejected.map(item => item.rejection!.sellerChannelId)]);
            for (const item of rejected) item.rejection!.rebuy = lines.filter(line => line.sellerChannelId === item.rejection!.sellerChannelId)
                .map(line => ({ productVariantId: String(line.productVariantId), quantity: line.quantity }));
        }
        return progress;
    }

    /** ECOMM-141: datos para el formulario de despacho: lo que eligió el comprador, el peso y los documentos. */
    async dispatchDetails(ctx: RequestContext, orderId: ID) {
        const order = await this.operationalOrder(ctx, orderId);
        const shipping = await this.shipping.sellerOrderShipping(ctx, order).catch(() => null);
        // ECOMM-190: en un envío comunitario, el taller entrega al almacén de turno en lugar de despachar.
        const shipment = await this.community.forSellerOrder(ctx, order.id);
        return {
            community: shipment && {
                shipmentId: String(shipment.id), status: shipment.status, consolidator: await this.community.consolidatorName(ctx, shipment),
                isConsolidator: String(shipment.consolidatorChannelId) === String(ctx.channelId),
                handedOver: shipment.participants.some(item => item.channelId === String(ctx.channelId) && item.handedOver),
            },
            shipping, packageValue: order.subTotalWithTax,
            carriers: await this.shipping.offeredCarriers(ctx).catch(() => []),
            documents: await this.dispatchDocuments(ctx, order.id),
        };
    }

    private dispatchDocuments(ctx: RequestContext, orderId: ID) {
        return this.connection.getRepository(ctx, WarehouseDispatchDocument).find({ where: { channelId: Number(ctx.channelId), orderId: Number(orderId) }, order: { id: 'ASC' } });
    }

    /** Guía de remisión, guía de envío (ECOMM-146) o factura electrónica del pedido: una de cada tipo (ECOMM-148), de hasta 1 MB. */
    async addDispatchDocument(ctx: RequestContext, input: { orderId: ID; kind: string; fileName: string; file: string }) {
        const order = await this.operationalOrder(ctx, input.orderId, true);
        if (!['PaymentSettled', 'PartiallyFulfilled', 'Shipped', 'PartiallyShipped', 'Delivered'].includes(order.state)) throw new UserInputError('Los documentos del despacho se adjuntan con el pago confirmado.');
        const checked = validateDispatchDocument(input);
        const repo = this.connection.getRepository(ctx, WarehouseDispatchDocument);
        // ECOMM-148: uno de cada tipo. Para cambiarlo, primero se quita el anterior. El índice único lo asegura ante dos
        // subidas a la vez.
        const taken = `Ya adjuntaste la ${DISPATCH_DOCUMENT_LABELS[checked.kind].toLowerCase()} de este pedido. Quítala para adjuntar otra.`;
        if (await repo.count({ where: { channelId: Number(ctx.channelId), orderId: Number(order.id), kind: checked.kind } }) >= DISPATCH_DOCUMENT_LIMITS.perKind) throw new UserInputError(taken);
        let saved: WarehouseDispatchDocument;
        try {
            saved = await repo.save(new WarehouseDispatchDocument({ channelId: Number(ctx.channelId), orderId: Number(order.id), ...checked, uploadedBy: String(ctx.activeUserId), data: input.file }));
        } catch (error) {
            if ((error as { code?: string }).code === '23505') throw new UserInputError(taken);
            throw error;
        }
        return { id: saved.id, kind: saved.kind, fileName: saved.fileName, mimeType: saved.mimeType, size: saved.size, createdAt: saved.createdAt };
    }

    private async ownDocument(ctx: RequestContext, id: ID, withData = false) {
        await this.actor(ctx, ['ADMINISTRADOR', 'DESPACHADOR']);
        const query = this.connection.getRepository(ctx, WarehouseDispatchDocument).createQueryBuilder('doc').where('doc.id = :id AND doc.channelId = :channel', { id: Number(id), channel: ctx.channelId });
        if (withData) query.addSelect('doc.data');
        const document = await query.getOne();
        if (!document) throw new ForbiddenError();
        return document;
    }

    async removeDispatchDocument(ctx: RequestContext, id: ID) {
        const document = await this.ownDocument(ctx, id);
        // ECOMM-190: con los pares entregados al almacén de turno, la factura va con el envío comunitario.
        if (document.kind === 'FACTURA') {
            const shipment = await this.community.forSellerOrder(ctx, document.orderId);
            if (shipment?.status === 'PENDING' && shipment.participants.some(item => item.channelId === String(ctx.channelId) && item.handedOver)) {
                throw new UserInputError('Ya entregaste los pares al almacén de turno. Deshaz la entrega para cambiar la factura.');
            }
        }
        await this.connection.getRepository(ctx, WarehouseDispatchDocument).delete({ id: document.id });
        return true;
    }

    async dispatchDocument(ctx: RequestContext, id: ID) {
        return (await this.ownDocument(ctx, id, true)).data;
    }

    /** ECOMM-141: envía al comprador los documentos del despacho por correo (también se puede repetir después). */
    async sendDispatchDocuments(ctx: RequestContext, orderId: ID) {
        const order = await this.operationalOrder(ctx, orderId);
        const record = await this.connection.getRepository(ctx, WarehouseOrderOperation).findOne({ where: { channelId: Number(ctx.channelId), orderId: Number(order.id) } });
        const delivery = record?.details?.delivery;
        if (!delivery) throw new UserInputError('Primero confirma el despacho.');
        if (!order.customer?.emailAddress) throw new UserInputError('El pedido no tiene el correo del comprador.');
        const documents = await this.connection.getRepository(ctx, WarehouseDispatchDocument).createQueryBuilder('doc').addSelect('doc.data')
            .where('doc.channelId = :channel AND doc.orderId = :order', { channel: ctx.channelId, order: order.id }).orderBy('doc.id', 'ASC').getMany();
        await this.events.publish(new DispatchDocumentsSentEvent(ctx, order.id, {
            carrier: delivery.carrier, trackingCode: delivery.trackingCode, trackingUrl: delivery.trackingUrl ?? '',
            shippingCost: delivery.shippingCost ?? null, weightKg: delivery.weightKg ?? null, packageValue: delivery.packageValue ?? null,
        }, documents.map(document => ({ fileName: document.fileName, mimeType: document.mimeType, base64: document.data.slice(document.data.indexOf(',') + 1) }))));
        record!.details = { ...record!.details, delivery: { ...delivery, sentToCustomerAt: new Date().toISOString(), sentDocuments: documents.length } };
        await this.connection.getRepository(ctx, WarehouseOrderOperation).save(record!);
        return true;
    }

    /** Rol y canal del usuario. Público solo para `WarehouseControlService` (ECOMM-201), del mismo dominio. */
    async actor(ctx: RequestContext, allowed: Array<'ADMINISTRADOR' | 'BODEGUERO' | 'DESPACHADOR'>): Promise<WarehouseScope> {
        if (!ctx.activeUserId) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({
            where: { channel: { id: ctx.channelId } }, relations: ['administrator', 'administrator.user'],
        });
        if (!profile) {
            const defaultChannel = await this.channels.getDefaultChannel(ctx);
            if (String(defaultChannel.id) === String(ctx.channelId) && ctx.userHasAllPermissions([Permission.SuperAdmin])) {
                return { channel: defaultChannel, slug: 'central' };
            }
            throw new UserInputError('Selecciona el canal de un almacén.');
        }
        // Auditoría S1: un taller pendiente, rechazado o suspendido no opera su almacén (solo el superadministrador).
        if (profile.status !== 'ACTIVE' && !ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        const owner = String(profile.administrator?.user?.id) === String(ctx.activeUserId);
        if (ctx.userHasAllPermissions([Permission.SuperAdmin]) || (owner && allowed.includes('ADMINISTRADOR'))) {
            return { channel: profile.channel, slug: profile.slug };
        }
        const staff = await this.connection.getRepository(ctx, WarehouseUser).findOne({
            where: { sellerProfile: { id: profile.id }, administrator: { user: { id: ctx.activeUserId }, deletedAt: IsNull() } },
            relations: ['administrator', 'administrator.user'],
        });
        if (!staff || !allowed.includes(staff.role)) throw new ForbiddenError();
        return { channel: profile.channel, slug: profile.slug };
    }

    async shelf(ctx: RequestContext, scope: WarehouseScope, id: ID, active = true) {
        const shelf = await this.connection.getRepository(ctx, WarehouseShelf).findOne({
            where: { id, channel: { id: scope.channel.id } }, relations: ['stockLocation'],
        });
        if (!shelf || (active && !shelf.active)) throw new UserInputError('La percha no pertenece a este almacén o está inactiva.');
        return shelf;
    }

    /** Percha por lo leído en su etiqueta (`SBS1:`) o, tecleado, por su código visible. */
    async shelfByScan(ctx: RequestContext, scope: WarehouseScope, value: string, active = true) {
        if (!value || value.length > 100) throw new UserInputError('Lee el código de una percha.');
        const shelf = await this.connection.getRepository(ctx, WarehouseShelf).findOne({
            where: { ...parseShelfScan(value), channel: { id: scope.channel.id } }, relations: ['stockLocation'],
        });
        if (!shelf || (active && !shelf.active)) throw new UserInputError('No hay una percha activa con ese código en este almacén.');
        return shelf;
    }

    /**
     * Ubicación que no es percha: la de recepción (pares recién recibidos que esperan percha) o, desde ECOMM-201, la de
     * cuarentena (pares en cuarentena, dañados o impares). Se crea la primera vez; el bloqueo evita crearla dos veces.
     */
    async holdingLocation(ctx: RequestContext, scope: WarehouseScope, kind: HoldingAreaKind = 'RECEPCION') {
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [17917763, Number(scope.channel.id)]);
        const areas = this.connection.getRepository(ctx, WarehouseReceptionArea);
        const area = await areas.findOne({ where: { channelId: Number(scope.channel.id), kind } });
        if (area) return this.connection.getRepository(ctx, StockLocation).findOneByOrFail({ id: area.stockLocationId });
        const location = await this.locations.create(ctx, {
            name: `${scope.slug} / ${kind}`,
            description: kind === 'RECEPCION' ? 'Pares recibidos que esperan su percha' : 'Pares en cuarentena, dañados o impares: no se venden',
        });
        await areas.save(new WarehouseReceptionArea({ channelId: Number(scope.channel.id), stockLocationId: Number(location.id), kind }));
        return location;
    }

    /** Bloqueos de stock en el orden de siempre: primero cada variante (de menor a mayor) y luego cada ubicación. */
    async lockStock(ctx: RequestContext, entries: Array<[ID, ID]>) {
        const query = (a: number, b: number) => this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [a, b]);
        for (const variantId of [...new Set(entries.map(([variantId]) => Number(variantId)))].sort((a, b) => a - b)) await query(variantId, 0);
        const pairs = entries.map(([variantId, locationId]) => [Number(variantId), Number(locationId)] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        for (const [variantId, locationId] of pairs) await query(variantId, locationId);
    }

    async variant(ctx: RequestContext, id: ID) {
        const variant = await this.connection.findOneInChannel(ctx, ProductVariant, id, ctx.channelId, { relations: ['product'] });
        if (!variant || variant.deletedAt) throw new UserInputError('La variante no pertenece a este almacén.');
        return variant;
    }

    async shelves(ctx: RequestContext) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const shelves = await this.connection.getRepository(ctx, WarehouseShelf).find({
            where: { channel: { id: profile.channel.id } }, relations: ['stockLocation'], order: { code: 'ASC' },
        });
        const levels = shelves.length ? await this.connection.getRepository(ctx, StockLevel)
            .createQueryBuilder('level').where('level.stockLocationId IN (:...ids)', { ids: shelves.map(s => s.stockLocation.id) }).getMany() : [];
        return shelves.map(s => ({
            id: s.id, code: s.code, description: s.description, active: s.active, scanCode: s.scanCode,
            stockLocationId: s.stockLocation.id, levels: s.levels, columnsPerLevel: s.columnsPerLevel ?? [],
            pairs: levels.filter(l => String(l.stockLocationId) === String(s.stockLocation.id)).reduce((n, l) => n + l.stockOnHand, 0),
        }));
    }

    /**
     * ECOMM-205: mapa de perchas: la forma de cada una y cuántos pares con QR hay en cada posición (en percha o
     * alistados); `level` vacío agrupa los que están en la percha sin posición.
     */
    async shelfMap(ctx: RequestContext) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const shelves = await this.shelves(ctx);
        const cells: Array<Record<string, unknown>> = await this.connection.getRepository(ctx, WarehouseShelf).query(
            `SELECT s.id AS "shelfId", p."shelfLevel" AS level, p."shelfColumn" AS "column", count(*)::int AS pairs,
                    count(*) FILTER (WHERE p.state = 'ALISTADO')::int AS picked, count(p."relocationPendingAt")::int AS relocation
               FROM warehouse_pair p JOIN warehouse_shelf s ON s."stockLocationId" = p."stockLocationId"
              WHERE p."channelId" = $1 AND s."channelId" = $1 AND p.state IN ('EN_PERCHA', 'ALISTADO')
              GROUP BY 1, 2, 3`, [Number(profile.channel.id)]);
        return {
            shelves,
            cells: cells.map(row => ({ shelfId: String(row.shelfId), level: row.level == null ? null : Number(row.level), column: row.column == null ? null : Number(row.column), pairs: Number(row.pairs), picked: Number(row.picked), relocation: Number(row.relocation) })),
        };
    }

    /**
     * ECOMM-205: pares con QR del almacén, filtrados por percha, nivel (0 = sin posición), columna, estado y texto (SKU,
     * QR o nombre). Sin estado, los que siguen dentro del almacén. Paginado de a 100 como máximo.
     */
    async pairList(ctx: RequestContext, filter: PairFilter = {}) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const params: unknown[] = [Number(profile.channel.id), ctx.languageCode];
        const where = ['p."channelId" = $1'];
        const add = (sql: string, value: unknown) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };
        if (filter.shelfId) add('p."stockLocationId" = ?', Number((await this.shelf(ctx, profile, filter.shelfId, false)).stockLocation.id));
        if (filter.level === 0) where.push('p."shelfLevel" IS NULL');
        else if (filter.level != null) add('p."shelfLevel" = ?', Number(filter.level));
        if (filter.column != null) add('p."shelfColumn" = ?', Number(filter.column));
        if (filter.state) {
            if (!(PAIR_STATES as readonly string[]).includes(filter.state)) throw new UserInputError('El estado del par no es válido.');
            add('p.state = ?', filter.state as PairState);
        } else where.push(`p.state IN ('EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'CUARENTENA', 'DANADO', 'IMPAR')`);
        const search = (filter.search ?? '').trim();
        if (search.length > 100) throw new UserInputError('La búsqueda es demasiado larga.');
        if (search) add('(v.sku ILIKE ? OR c.code ILIKE $' + (params.length + 1) + ' OR vn.value ILIKE $' + (params.length + 1) + ')', `%${search.replace(/[\\%_]/g, char => `\\${char}`)}%`);
        const take = Math.min(100, Math.max(1, Number(filter.take) || 50));
        const skip = Math.max(0, Number(filter.skip) || 0);
        params.push(take, skip);
        const rows: Array<Record<string, unknown>> = await this.connection.getRepository(ctx, WarehouseShelf).query(
            `SELECT c.code, v.sku, vn.value AS "variantName", p.state, COALESCE(s.code, a.kind) AS location, p."shelfLevel" AS level, p."shelfColumn" AS "column",
                    p."relocationPendingAt" IS NOT NULL AS relocation, p."updatedAt", count(*) OVER()::int AS total
               FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" JOIN product_variant v ON v.id = p."productVariantId"
               CROSS JOIN LATERAL (SELECT COALESCE((SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1), v.sku) AS value) vn
               LEFT JOIN warehouse_shelf s ON s."stockLocationId" = p."stockLocationId"
               LEFT JOIN warehouse_reception_area a ON a."stockLocationId" = p."stockLocationId"
              WHERE ${where.join(' AND ')}
              ORDER BY s.code NULLS LAST, p."shelfLevel" NULLS LAST, p."shelfColumn" NULLS LAST, v.sku, c.code
              LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
        return {
            totalItems: Number(rows[0]?.total ?? 0),
            items: rows.map(row => ({
                code: String(row.code), sku: String(row.sku), variantName: String(row.variantName), state: String(row.state), location: row.location == null ? null : String(row.location),
                position: positionCode({ level: row.level == null ? null : Number(row.level), column: row.column == null ? null : Number(row.column) }),
                relocationPending: Boolean(row.relocation), updatedAt: row.updatedAt,
            })),
        };
    }

    /**
     * ECOMM-209: productos de una percha: cajas con QR por variante y posición (en percha o alistadas), de arriba hacia
     * abajo. Solo lectura, para el detalle de la percha.
     */
    async shelfProducts(ctx: RequestContext, shelfId: ID) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const shelf = await this.shelf(ctx, profile, shelfId, false);
        const rows: Array<Record<string, unknown>> = await this.connection.getRepository(ctx, WarehouseShelf).query(
            `SELECT v.id AS "variantId", v.sku, vn.value AS "variantName", p."shelfLevel" AS level, p."shelfColumn" AS "column",
                    count(*)::int AS pairs, count(*) FILTER (WHERE p.state = 'ALISTADO')::int AS picked, count(p."relocationPendingAt")::int AS relocation
               FROM warehouse_pair p JOIN product_variant v ON v.id = p."productVariantId"
               CROSS JOIN LATERAL (SELECT COALESCE((SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $3) DESC LIMIT 1), v.sku) AS value) vn
              WHERE p."channelId" = $1 AND p."stockLocationId" = $2 AND p.state IN ('EN_PERCHA', 'ALISTADO')
              GROUP BY 1, 2, 3, 4, 5
              ORDER BY p."shelfLevel" DESC NULLS LAST, p."shelfColumn" NULLS LAST, v.sku`, [Number(profile.channel.id), Number(shelf.stockLocation.id), ctx.languageCode]);
        return this.productInfo.attach(ctx, rows.map(row => ({
            variantId: String(row.variantId), sku: String(row.sku), variantName: String(row.variantName),
            level: row.level == null ? null : Number(row.level), column: row.column == null ? null : Number(row.column),
            pairs: Number(row.pairs), picked: Number(row.picked), relocation: Number(row.relocation),
        })));
    }

    /** ECOMM-205: pares por reubicar (liberados de un pedido cancelado). */
    async relocationTasks(ctx: RequestContext) {
        await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        return this.pairs.relocationTasks(ctx);
    }

    /** ECOMM-205: posición elegida dentro de una percha, validada con su forma. */
    position(shelf: ShelfLayout, level: unknown, column: unknown) {
        try { return validatePosition(shelf, level, column); } catch (error) { throw new UserInputError((error as Error).message); }
    }

    /** ECOMM-205: forma de la percha validada, con el mensaje para el usuario. */
    private layout(levels: unknown, columnsPerLevel: unknown): ShelfLayout {
        try { return normalizeShelfLayout(levels, columnsPerLevel); } catch (error) { throw new UserInputError((error as Error).message); }
    }

    /**
     * ECOMM-205: cambia la descripción, los niveles o las columnas de una percha. Rechaza quitar una posición que tiene
     * pares: primero hay que moverlos. Solo el Administrador.
     */
    async updateShelf(ctx: RequestContext, input: ShelfUpdateInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR']);
        const shelf = await this.shelf(ctx, profile, input.id, false);
        const layout = this.layout(input.levels, input.columnsPerLevel);
        const description = input.description == null ? shelf.description : input.description.trim();
        if (description.length > 255) throw new UserInputError('La descripción es demasiado larga.');
        const placed: Array<{ level: number; column: number | null; count: number }> = await this.connection.getRepository(ctx, WarehouseShelf).query(
            `SELECT "shelfLevel" AS level, "shelfColumn" AS "column", count(*)::int AS count FROM warehouse_pair
              WHERE "stockLocationId" = $1 AND "shelfLevel" IS NOT NULL AND state IN ('EN_PERCHA', 'ALISTADO') GROUP BY 1, 2`, [Number(shelf.stockLocation.id)]);
        const orphan = placed.filter(row => !positionFits(layout, { level: Number(row.level), column: row.column == null ? null : Number(row.column) }));
        if (orphan.length) {
            const pairs = orphan.reduce((sum, row) => sum + Number(row.count), 0);
            throw new UserInputError(`${pairs === 1 ? 'Hay 1 par' : `Hay ${pairs} pares`} en ${orphan.map(row => positionCode({ level: Number(row.level), column: row.column == null ? null : Number(row.column) })).join(', ')}, que ya no existiría${orphan.length === 1 ? '' : 'n'}. Muévelos a otra posición antes de cambiar la percha.`);
        }
        shelf.description = description;
        shelf.levels = layout.levels;
        shelf.columnsPerLevel = layout.columnsPerLevel;
        await this.connection.getRepository(ctx, WarehouseShelf).save(shelf);
        return (await this.shelves(ctx)).find(row => String(row.id) === String(shelf.id))!;
    }

    async createShelf(ctx: RequestContext, input: ShelfInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR']);
        const code = input.code.trim().toUpperCase();
        const description = (input.description || '').trim();
        const layout = this.layout(input.levels, input.columnsPerLevel);
        if (!/^[A-Z0-9][A-Z0-9._/-]{1,59}$/.test(code)) throw new UserInputError('Usa un código de percha de 2 a 60 caracteres: letras, números, punto, guion o barra.');
        if (description.length > 255) throw new UserInputError('La descripción es demasiado larga.');
        const repo = this.connection.getRepository(ctx, WarehouseShelf);
        if (await repo.findOne({ where: { channel: { id: profile.channel.id }, code } })) throw new UserInputError('Ya existe esa percha en este almacén.');
        let location: StockLocation;
        if (input.sourceLocationId) {
            const previous = await this.connection.getRepository(ctx, StockLocation).findOne({ where: { id: input.sourceLocationId }, relations: ['channels'] });
            const defaultChannel = await this.channels.getDefaultChannel(ctx);
            const permitted = new Set([String(profile.channel.id), String(defaultChannel.id)]);
            if (!previous || !previous.channels.length || previous.channels.some(channel => !permitted.has(String(channel.id)))) throw new UserInputError('La ubicación anterior no es exclusiva de este almacén.');
            if (await repo.findOne({ where: { stockLocation: { id: previous.id } } })) throw new UserInputError('La ubicación ya tiene una percha asignada.');
            const foreignStock = await this.connection.getRepository(ctx, StockLevel).query(`SELECT 1 FROM stock_level level
                WHERE level."stockLocationId" = $1 AND (level."stockOnHand" <> 0 OR level."stockAllocated" <> 0)
                AND NOT EXISTS (SELECT 1 FROM product_variant_channels_channel vc WHERE vc."productVariantId" = level."productVariantId" AND vc."channelId" = $2) LIMIT 1`, [previous.id, profile.channel.id]);
            if (foreignStock.length) throw new UserInputError('La ubicación contiene existencias de otro almacén y no se puede vincular a esta percha.');
            if (!previous.channels.some(channel => String(channel.id) === String(profile.channel.id))) await this.locations.assignStockLocationsToChannel(ctx, { stockLocationIds: [previous.id], channelId: profile.channel.id });
            location = await this.locations.update(ctx, { id: previous.id, name: `${profile.slug} / ${code}`, description });
        } else {
            location = await this.locations.create(ctx, { name: `${profile.slug} / ${code}`, description });
        }
        const shelf = await repo.save(new WarehouseShelf({ channel: profile.channel, stockLocation: location, code, description, levels: layout.levels, columnsPerLevel: layout.columnsPerLevel }));
        return { id: shelf.id, code, description, active: true, scanCode: shelf.scanCode, stockLocationId: location.id, pairs: 0, levels: layout.levels, columnsPerLevel: layout.columnsPerLevel };
    }

    /**
     * Traduce lo leído con la cámara o un lector a una variante del almacén activo: el QR individual `SBX1:`
     * (solo lectura, no lo marca como usado), el código de barras de la caja (`SBC`, ECOMM-207) o el código de barras con el
     * SKU. Sin escrituras.
     */
    async scanLookup(ctx: RequestContext, value: string) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        // ECOMM-202: corrige la lectura de un lector USB con el teclado latinoamericano.
        const raw = normalizeScannedCode(value || '');
        if (!raw || raw.length > 200) throw new UserInputError('Lee un código QR o de barras válido.');
        // ECOMM-207: la caja se identifica por su QR o por su código de barras corto.
        const isLabel = isBoxScan(raw);
        const variantId = isLabel ? (await this.labelCodes.find(ctx, raw)).productVariantId : undefined;
        const variant = await this.connection.getRepository(ctx, ProductVariant).createQueryBuilder('variant')
            .innerJoin('variant.channels', 'channel', 'channel.id = :channelId', { channelId: profile.channel.id })
            .leftJoinAndSelect('variant.translations', 'translation')
            .where('variant.deletedAt IS NULL')
            .andWhere(isLabel ? 'variant.id = :variantId' : 'UPPER(variant.sku) = :sku', isLabel ? { variantId } : { sku: raw.toUpperCase() })
            .getOne();
        if (!variant) throw new UserInputError(isLabel ? 'La etiqueta no pertenece a una variante de este almacén.' : `No hay una variante con el código ${raw} en este almacén.`);
        const name = variant.translations.find(t => t.languageCode === ctx.languageCode)?.name ?? variant.translations[0]?.name ?? variant.sku;
        // ECOMM-200: el estado y la ubicación del par se consultan aquí, no se leen del QR.
        const label = isLabel ? await this.labelCodes.find(ctx, raw) : null;
        const pair = label ? await this.pairs.find(ctx, label.id) : null;
        const shelf = pair?.stockLocationId ? await this.connection.getRepository(ctx, WarehouseShelf).findOne({ where: { stockLocation: { id: pair.stockLocationId } } }) : null;
        // ECOMM-214: la ficha, la posición y si la caja se puede llevar a una percha, para mostrarla antes de guardar.
        const product = (await this.productInfo.forVariants(ctx, [variant.id])).get(String(variant.id)) ?? null;
        const admin = pair ? await this.actor(ctx, ['ADMINISTRADOR']).then(() => true, () => false) : false;
        const placementError = !label ? NOT_A_BOX : !pair ? LABEL_WITHOUT_PAIR : placementBlock(pair.state, admin) || null;
        return { variantId: variant.id, sku: variant.sku, variantName: name, source: isLabel ? 'LABEL_QR' : 'BARCODE', product, placementError,
            pairPosition: pair ? positionCode({ level: pair.shelfLevel, column: pair.shelfColumn }) : null, relocationPending: Boolean(pair?.relocationPendingAt),
            pairState: pair?.state ?? null, pairShelfCode: pair ? (shelf?.code ?? (pair.state === 'EN_RECEPCION' ? 'RECEPCION' : isIsolated(pair.state) ? 'CUARENTENA' : null)) : null, pairCode: label?.code ?? null };
    }

    async inventory(ctx: RequestContext, search = '') {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const term = search.trim().toLowerCase();
        const qb = this.connection.getRepository(ctx, StockLevel).createQueryBuilder('level')
            .innerJoin(WarehouseShelf, 'shelf', 'shelf.stockLocationId = level.stockLocationId AND shelf.channelId = :channelId', { channelId: profile.channel.id })
            .innerJoinAndSelect('level.productVariant', 'variant')
            .innerJoinAndSelect('variant.product', 'product')
            .leftJoinAndSelect('variant.translations', 'translation')
            .select(['level', 'variant.id', 'variant.sku', 'product.id', 'translation.name'])
            .addSelect(['shelf.id', 'shelf.code'])
            .where('level.stockOnHand <> 0 OR level.stockAllocated <> 0')
            .orderBy('shelf.code', 'ASC').addOrderBy('variant.sku', 'ASC');
        if (term) qb.andWhere('(LOWER(variant.sku) LIKE :term OR LOWER(translation.name) LIKE :term)', { term: `%${term}%` });
        const levels = await qb.getMany();
        const shelfIds = [...new Set(levels.map(l => String(l.stockLocationId)))];
        const shelves = shelfIds.length ? await this.connection.getRepository(ctx, WarehouseShelf).find({
            where: { channel: { id: profile.channel.id } }, relations: ['stockLocation'],
        }) : [];
        return levels.map(level => ({
            variantId: level.productVariantId, sku: level.productVariant.sku,
            variantName: level.productVariant.translations?.[0]?.name || level.productVariant.sku,
            shelfId: shelves.find(s => String(s.stockLocation.id) === String(level.stockLocationId))?.id,
            shelfCode: shelves.find(s => String(s.stockLocation.id) === String(level.stockLocationId))?.code || '',
            onHand: level.stockOnHand, allocated: level.stockAllocated, available: level.stockOnHand - level.stockAllocated,
        }));
    }

    async unlocated(ctx: RequestContext) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const defaultChannel = await this.channels.getDefaultChannel(ctx);
        const rows = await this.connection.getRepository(ctx, StockLevel).query(`
            SELECT level."productVariantId" AS "variantId", level."stockLocationId" AS "sourceLocationId",
                variant."sku", location."name" AS "sourceName", level."stockOnHand" AS "onHand",
                level."stockAllocated" AS "allocated"
            FROM "stock_level" level
            JOIN "product_variant" variant ON variant."id" = level."productVariantId"
            JOIN "product_variant_channels_channel" vc ON vc."productVariantId" = variant."id" AND vc."channelId" = $1
            JOIN "stock_location" location ON location."id" = level."stockLocationId"
            LEFT JOIN "warehouse_shelf" shelf ON shelf."stockLocationId" = location."id"
            WHERE shelf."id" IS NULL AND level."stockOnHand" > 0 AND variant."deletedAt" IS NULL
                AND NOT EXISTS (SELECT 1 FROM "warehouse_reception_area" reception WHERE reception."stockLocationId" = location."id")
                AND EXISTS (SELECT 1 FROM "stock_location_channels_channel" own WHERE own."stockLocationId" = location."id" AND own."channelId" IN ($1, $2))
                AND NOT EXISTS (SELECT 1 FROM "stock_location_channels_channel" other WHERE other."stockLocationId" = location."id" AND other."channelId" NOT IN ($1, $2))
            ORDER BY variant."sku", location."name"
        `, [profile.channel.id, defaultChannel.id]);
        return rows.map((row: Record<string, unknown>) => ({ ...row, variantId: String(row.variantId), sourceLocationId: String(row.sourceLocationId), onHand: Number(row.onHand), allocated: Number(row.allocated) }));
    }

    async place(ctx: RequestContext, input: PlacementInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR']);
        const shelf = await this.shelf(ctx, profile, input.shelfId);
        const variant = await this.variant(ctx, input.variantId);
        if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 100000) throw new UserInputError('Indica una cantidad válida de pares.');
        const source = await this.legacyLocation(ctx, input.sourceLocationId);
        const { incomingMovementId: _movement, ...result } = await this.transfer(ctx, variant.id, source, shelf, input.quantity, `Ubicación de stock anterior desde ${source.name}`);
        return result;
    }

    /** Ubicación anterior sin percha del canal activo (o del canal por defecto). Pública solo para el dominio de Bodega. */
    async legacyLocation(ctx: RequestContext, locationId: ID) {
        const source = await this.connection.getRepository(ctx, StockLocation).findOne({ where: { id: locationId }, relations: ['channels'] });
        const defaultChannel = await this.channels.getDefaultChannel(ctx);
        if (!source || !source.channels.length || source.channels.some(channel => ![String(ctx.channelId), String(defaultChannel.id)].includes(String(channel.id))) ||
            await this.connection.getRepository(ctx, WarehouseShelf).findOne({ where: { stockLocation: { id: source.id } } })) {
            throw new UserInputError('El origen debe ser una ubicación anterior sin percha.');
        }
        return source;
    }

    async move(ctx: RequestContext, input: MoveInput) {
        const scope = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const fromShelf = await this.shelf(ctx, scope, input.fromShelfId, false);
        const toShelf = await this.shelf(ctx, scope, input.toShelfId);
        const variant = await this.variant(ctx, input.variantId);
        const reason = input.reason.trim();
        if (String(fromShelf.id) === String(toShelf.id)) throw new UserInputError('Elige una percha de destino diferente.');
        if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 100000) throw new UserInputError('Indica una cantidad válida de pares.');
        if (reason.length < 4 || reason.length > 400) throw new UserInputError('Indica el motivo del traslado (máximo 400 caracteres).');
        const { incomingMovementId: _movement, ...result } = await this.transfer(ctx, variant.id, fromShelf.stockLocation, toShelf, input.quantity, reason);
        return result;
    }

    /**
     * Traslada pares libres entre dos ubicaciones con dos asientos de suma cero. ECOMM-200: los pares con QR de la percha
     * de origen no se mueven por cantidad (no se sabría cuáles son); se trasladan escaneándolos. `movesPair` es para ese
     * traslado, que mueve justo el par escaneado.
     */
    async transfer(ctx: RequestContext, variantId: ID, source: StockLocation, shelf: TransferTarget, quantity: number, reason: string, movesPair = false) {
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variantId), 0]);
        for (const locationId of [source.id, shelf.stockLocation.id].map(Number).sort((a, b) => a - b)) {
            await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variantId), locationId]);
        }
        const levels = await this.connection.getRepository(ctx, StockLevel).find({ where: [
            { productVariantId: variantId, stockLocationId: source.id }, { productVariantId: variantId, stockLocationId: shelf.stockLocation.id },
        ] });
        const from = levels.find(level => String(level.stockLocationId) === String(source.id));
        const to = levels.find(level => String(level.stockLocationId) === String(shelf.stockLocation.id));
        if (!from || from.stockOnHand - from.stockAllocated < quantity) throw new UserInputError('Solo se pueden trasladar pares libres; hay reservas o falta stock en el origen.');
        if (!movesPair && quantity > from.stockOnHand - await this.pairs.activeCount(ctx, variantId, source.id)) throw new UserInputError('Hay pares con QR en esta percha: trasládalos escaneando cada par y la percha de destino.');
        const out = await this.adjustStock(ctx, variantId, source.id, from.stockOnHand - quantity);
        const incoming = await this.adjustStock(ctx, variantId, shelf.stockLocation.id, (to?.stockOnHand || 0) + quantity);
        for (const movement of out) await this.record(ctx, movement.id, 'TRASLADO_SALIDA', `${reason} → ${shelf.code}`);
        for (const movement of incoming) await this.record(ctx, movement.id, 'TRASLADO_ENTRADA', `${reason} ← ${source.name}`);
        return { variantId, shelfCode: shelf.code, onHand: (to?.stockOnHand || 0) + quantity, incomingMovementId: incoming[0]?.id ?? null };
    }

    /** Nota del kardex de un movimiento. ECOMM-202: se escribe una sola vez (un trigger rechaza cambiarla después). */
    async record(ctx: RequestContext, movementId: ID, operation: string, reason: string, reasonCode: KardexReason | null = null) {
        await this.connection.getRepository(ctx, WarehouseMovementNote).upsert({
            stockMovementId: Number(movementId), actorUserId: Number(ctx.activeUserId || 0), operation, reason, reasonCode,
        }, ['stockMovementId']);
    }

    async adjustStock(ctx: RequestContext, variantId: ID, stockLocationId: ID, stockOnHand: number) {
        const scopedCtx = ctx as RequestContext & { warehouseStockWrite?: boolean };
        scopedCtx.warehouseStockWrite = true;
        try {
            return await this.movements.adjustProductVariantStock(ctx, variantId, [{ stockLocationId, stockOnHand }]);
        } finally {
            delete scopedCtx.warehouseStockWrite;
        }
    }

    /**
     * Ingreso de pares del taller (ECOMM-200). Suma el stock en la ubicación de recepción (no vendible) y crea un par con
     * su QR por cada unidad. Con la misma `requestKey` devuelve el ingreso ya registrado sin volver a sumar: un doble clic
     * o un reintento tras un corte no duplica stock.
     * ECOMM-214: un ingreso nunca entra directo a una percha: saldría a la venta sin etiqueta y sin posición. Los pares
     * llegan a la suya con `placePair`, caja por caja, y ahí se elige cuál es (ECOMM-216).
     */
    async receive(ctx: RequestContext, input: ReceiveInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const variant = await this.variant(ctx, input.variantId);
        if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 100000) throw new UserInputError('La cantidad debe ser un número entero entre 1 y 100000.');
        const reason = (input.reason || 'Recepción física del taller').trim();
        if (!reason || reason.length > 500) throw new UserInputError('Indica una referencia de recepción válida.');
        const orderId = input.orderKey == null ? undefined : receiptOrderId(ctx.channelId, input.orderKey);
        const key = await this.lockRequest(ctx, input.requestKey);
        const previous = await this.pairs.findReceipt(ctx, key);
        if (previous) return this.repeatedReceipt(ctx, previous, variant.id, input.quantity, 'INGRESO');
        const location = await this.holdingLocation(ctx, profile);
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), 0]);
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), Number(location.id)]);
        const level = await this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variant.id, stockLocationId: location.id } });
        const after = (level?.stockOnHand || 0) + input.quantity;
        const movements = await this.adjustStock(ctx, variant.id, location.id, after);
        for (const movement of movements) await this.record(ctx, movement.id, 'RECEPCION', `${reason} (en recepción)`);
        const receipt = await this.pairs.createReceipt(ctx, {
            variantId: variant.id, quantity: input.quantity, key, kind: 'INGRESO', locationId: location.id, state: 'EN_RECEPCION',
            actorUserId: Number(ctx.activeUserId), reason, stockMovementId: movements[0]?.id ?? null, orderId,
        });
        return { variantId: variant.id, shelfCode: 'RECEPCION', onHand: after, receiptId: receipt.id, orderId: receipt.groupId, labelBatchId: receipt.labelBatchId, pairs: receipt.quantity, repeated: false };
    }

    /** Clave de una solicitud que cambia stock, bloqueada hasta el fin de la transacción: dos envíos iguales se atienden uno tras otro. */
    async lockRequest(ctx: RequestContext, requestKey?: string | null) {
        const key = (requestKey || randomUUID()).trim();
        if (!/^[A-Za-z0-9:_-]{8,100}$/.test(key)) throw new UserInputError('La clave de la solicitud no es válida. Vuelve a intentarlo.');
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [17917762, `${ctx.channelId}:${key}`]);
        return key;
    }

    private async repeatedReceipt(ctx: RequestContext, receipt: { id: ID; kind: string; productVariantId: number; quantity: number; stockLocationId: number; labelBatchId: string; groupId: string | null }, variantId: ID, quantity: number, kind: string) {
        if (receipt.kind !== kind || String(receipt.productVariantId) !== String(variantId) || receipt.quantity !== quantity) throw new UserInputError('Esta solicitud ya se registró con otros datos. Recarga la página y vuelve a intentarlo.');
        const level = await this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variantId, stockLocationId: receipt.stockLocationId } });
        const shelf = await this.connection.getRepository(ctx, WarehouseShelf).findOne({ where: { stockLocation: { id: receipt.stockLocationId } } });
        return { variantId, shelfCode: shelf?.code ?? 'RECEPCION', onHand: level?.stockOnHand ?? 0, receiptId: receipt.id, orderId: receipt.groupId, labelBatchId: receipt.labelBatchId, pairs: receipt.quantity, repeated: true };
    }

    /**
     * ECOMM-200: da un QR a pares que ya estaban en una percha antes de la serialización, sin mover stock. Solo admite
     * tantos como existencias sin par tenga la percha para esa variante.
     */
    async serialize(ctx: RequestContext, input: SerializeInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const shelf = await this.shelf(ctx, profile, input.shelfId, false);
        const variant = await this.variant(ctx, input.variantId);
        if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 5000) throw new UserInputError('Serializa de 1 a 5000 pares por vez.');
        const key = await this.lockRequest(ctx, input.requestKey);
        const previous = await this.pairs.findReceipt(ctx, key);
        if (previous) return this.repeatedReceipt(ctx, previous, variant.id, input.quantity, 'SERIALIZACION');
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), 0]);
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), Number(shelf.stockLocation.id)]);
        const level = await this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variant.id, stockLocationId: shelf.stockLocation.id } });
        const pending = (level?.stockOnHand ?? 0) - await this.pairs.activeCount(ctx, variant.id, shelf.stockLocation.id);
        if (input.quantity > pending) throw new UserInputError(pending > 0 ? `En ${shelf.code} solo hay ${pending} pares de esta variante sin QR.` : `En ${shelf.code} no quedan pares de esta variante sin QR.`);
        const receipt = await this.pairs.createReceipt(ctx, {
            variantId: variant.id, quantity: input.quantity, key, kind: 'SERIALIZACION', locationId: shelf.stockLocation.id, state: 'EN_PERCHA',
            actorUserId: Number(ctx.activeUserId), reason: `Serialización del stock de ${shelf.code}`,
        });
        return { variantId: variant.id, shelfCode: shelf.code, onHand: level?.stockOnHand ?? 0, receiptId: receipt.id, labelBatchId: receipt.labelBatchId, pairs: receipt.quantity, repeated: false };
    }

    /**
     * ECOMM-200: ubica un par escaneando su QR y luego la percha. Desde recepción el par pasa a la percha y se vuelve
     * vendible; desde otra percha es un traslado. En ambos casos hay dos asientos de suma cero: el stock total no cambia.
     * Escanear de nuevo un par que ya está en esa percha no hace nada.
     * ECOMM-201: el Administrador devuelve así a una percha un par aislado (desde cuarentena) o recupera uno perdido (+1).
     */
    async placePair(ctx: RequestContext, input: PlacePairInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const shelf = await this.shelfByScan(ctx, profile, input.shelf);
        // ECOMM-205: nivel y columna elegidos en pantalla; la percha tiene un solo QR.
        const position = this.position(shelf, input.level, input.column);
        const label = await this.labelCodes.resolve(ctx, input.code);
        const pair = await this.pairs.lock(ctx, label.id);
        if (!pair) throw new UserInputError(LABEL_WITHOUT_PAIR);
        const variant = await this.variant(ctx, pair.productVariantId);
        // ECOMM-212: la ficha del calzado acompaña cada lectura.
        const product = (await this.productInfo.forVariants(ctx, [variant.id])).get(String(variant.id)) ?? null;
        const result = (alreadyThere: boolean) => ({ code: label.code, variantId: variant.id, sku: variant.sku, shelfCode: shelf.code, position: positionCode(position), state: pair.state, alreadyThere, product });
        if (pair.state === 'EN_PERCHA' && pair.stockLocationId === Number(shelf.stockLocation.id)) {
            const samePosition = pair.shelfLevel === position.level && pair.shelfColumn === position.column;
            if (samePosition && !pair.relocationPendingAt) return result(true);
            // Misma percha: cambia la posición (o se confirma un par por reubicar) sin mover stock.
            const before = positionCode({ level: pair.shelfLevel, column: pair.shelfColumn });
            await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', position, relocationPending: false }, {
                type: pair.relocationPendingAt ? 'REUBICADO' : 'POSICION', actorUserId: Number(ctx.activeUserId), note: `${shelf.code} ${before || 'sin posición'} → ${positionCode(position)}`,
            });
            return result(false);
        }
        const from = pair.state;
        const restoring = isIsolated(from) || from === 'PERDIDO';
        const admin = restoring && await this.actor(ctx, ['ADMINISTRADOR']).then(() => true, () => false);
        const blocked = placementBlock(from, admin);
        if (blocked) throw new UserInputError(blocked);
        const actorUserId = Number(ctx.activeUserId);
        if (from === 'PERDIDO') {
            // El par apareció: vuelve a sumar en la percha donde se encontró.
            await this.lockStock(ctx, [[variant.id, shelf.stockLocation.id]]);
            const level = await this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variant.id, stockLocationId: shelf.stockLocation.id } });
            const movements = await this.adjustStock(ctx, variant.id, shelf.stockLocation.id, (level?.stockOnHand || 0) + 1);
            for (const movement of movements) await this.record(ctx, movement.id, 'PAR_ENCONTRADO', `Par ${label.code} encontrado en ${shelf.code}`);
            await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: Number(shelf.stockLocation.id), position }, {
                type: 'ENCONTRADO', actorUserId, note: `Encontrado en ${shelf.code} ${positionCode(position)}`, stockMovementId: movements[0] ? Number(movements[0].id) : null,
            });
            return result(false);
        }
        if (pair.stockLocationId == null) throw new UserInputError('El par no tiene ubicación registrada.');
        const source = await this.connection.getRepository(ctx, StockLocation).findOneByOrFail({ id: pair.stockLocationId });
        const reason = from === 'EN_RECEPCION' ? 'Ubicación del par desde recepción' : restoring ? 'Par devuelto a percha desde cuarentena' : 'Traslado del par escaneado';
        const moved = await this.transfer(ctx, variant.id, source, shelf, 1, reason, true);
        await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: Number(shelf.stockLocation.id), position, relocationPending: false }, {
            type: from === 'EN_RECEPCION' ? 'UBICADO' : restoring ? 'REUBICADO' : 'TRASLADADO', actorUserId, note: `${source.name} → ${shelf.code} ${positionCode(position)}`, stockMovementId: moved.incomingMovementId == null ? null : Number(moved.incomingMovementId),
        });
        return result(false);
    }

    /** ECOMM-222: variantes de un producto que ya tuvieron un ingreso en este almacén, para «Ingreso del taller». */
    async receivedVariants(ctx: RequestContext, productId: ID) {
        await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        return this.pairs.receivedVariants(ctx, productId);
    }

    async pendingSerialization(ctx: RequestContext) {
        await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        // ECOMM-243: con la ficha del producto, la tabla filtra por producto y las etiquetas se agrupan por producto.
        return this.productInfo.attach(ctx, await this.pairs.pendingSerialization(ctx));
    }

    /** ECOMM-221: `take` órdenes de ingreso, de la más reciente a la más antigua. */
    async receipts(ctx: RequestContext, take = 30) {
        await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        if (!Number.isInteger(take) || take < 1 || take > 1000) throw new UserInputError('Pide entre 1 y 1000 órdenes de ingreso.');
        return { receipts: await this.productInfo.attach(ctx, await this.pairs.receipts(ctx, take)), inReception: await this.pairs.inReception(ctx) };
    }

    async adjust(ctx: RequestContext, input: StockInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR']);
        const shelf = await this.shelf(ctx, profile, input.shelfId);
        const variant = await this.variant(ctx, input.variantId);
        // ECOMM-202: el ajuste lleva un código de motivo además de la nota.
        if (!isAdjustmentReason(input.reasonCode)) throw new UserInputError('Elige el motivo del ajuste.');
        const reasonCode = input.reasonCode;
        const reason = (input.reason || '').trim();
        const minimum = minimumAdjustmentNote(reasonCode);
        if (reason.length < minimum || reason.length > 500) throw new UserInputError(`Explica el ajuste con al menos ${minimum} caracteres${reasonCode === 'OTRO' ? ', porque el motivo es «Otro»' : ''}.`);
        // ECOMM-222: un ajuste no suma. Un par que entra por cantidad quedaría a la venta sin QR, etiqueta ni orden de ingreso.
        if (!Number.isInteger(input.quantity) || input.quantity >= 0 || input.quantity < -100000) throw new UserInputError('Aquí solo se dan de baja pares sin QR. Los pares nuevos o encontrados entran por «Ingreso del taller», con su QR y su etiqueta.');
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), 0]);
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(variant.id), Number(shelf.stockLocation.id)]);
        const level = await this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variant.id, stockLocationId: shelf.stockLocation.id } });
        const after = (level?.stockOnHand || 0) + input.quantity;
        if (after < (level?.stockAllocated || 0)) throw new UserInputError('El ajuste dejaría menos pares físicos que los reservados.');
        // ECOMM-200: un par con QR no desaparece por cantidad; se da de baja por par en «Control de pares» (ECOMM-201).
        const withCode = await this.pairs.activeCount(ctx, variant.id, shelf.stockLocation.id);
        if (after < withCode) throw new UserInputError(`En ${shelf.code} hay ${withCode} pares con QR de esta variante; el ajuste solo puede bajar los pares sin QR (${Math.max(0, (level?.stockOnHand || 0) - withCode)}). Los pares con QR se dan de baja en «Control de pares».`);
        const movements = await this.adjustStock(ctx, variant.id, shelf.stockLocation.id, after);
        for (const movement of movements) await this.record(ctx, movement.id, 'AJUSTE', reason, reasonCode);
        return { variantId: variant.id, shelfCode: shelf.code, onHand: after };
    }

    async orders(ctx: RequestContext) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const orders = await this.connection.getRepository(ctx, Order).createQueryBuilder('ord')
            .innerJoin('ord.channels', 'channel', 'channel.id = :channelId', { channelId: profile.channel.id })
            .leftJoinAndSelect('ord.lines', 'line').leftJoinAndSelect('line.productVariant', 'variant')
            // ECOMM-145: nombres y código del producto para el buscador de líneas.
            .leftJoinAndSelect('variant.translations', 'variantTranslation').leftJoinAndSelect('variant.product', 'product').leftJoinAndSelect('product.translations', 'productTranslation')
            // ECOMM-169: foto del calzado para las tarjetas, la tabla y el modal de escaneo.
            .leftJoinAndSelect('variant.featuredAsset', 'variantAsset').leftJoinAndSelect('product.featuredAsset', 'productAsset')
            // ECOMM-180: talla, color, capellada y suela, de las opciones de la variante.
            .leftJoinAndSelect('variant.options', 'option').leftJoinAndSelect('option.group', 'optionGroup').leftJoinAndSelect('option.translations', 'optionTranslation')
            // ECOMM-149: cliente y fecha en las tarjetas y en el modal de escaneo.
            .leftJoinAndSelect('ord.customer', 'customer')
            .where('ord.state IN (:...states)', { states: ['PaymentSettled', 'PartiallyFulfilled'] })
            .orderBy('ord.createdAt', 'DESC').take(40).getMany();
        const allocations = await this.connection.getRepository(ctx, Allocation).createQueryBuilder('movement')
            .leftJoinAndSelect('movement.orderLine', 'line')
            .where('line.id IN (:...ids)', { ids: orders.flatMap(o => o.lines.map(l => l.id)).length ? orders.flatMap(o => o.lines.map(l => l.id)) : [-1] })
            .getMany();
        const shelfRows = await this.connection.getRepository(ctx, WarehouseShelf).find({ where: { channel: { id: profile.channel.id }, active: true }, relations: ['stockLocation'] });
        const scanRows = await this.connection.getRepository(ctx, WarehousePickScan).find({ where: orders.length ? orders.map(o => ({ orderId: Number(o.id) })) : [{ orderId: -1 }] });
        // ECOMM-205: nivel y columna de los pares en percha de cada variante, y cuántos esperan reubicarse.
        const variantIds = [...new Set(orders.flatMap(o => o.lines.map(l => Number(l.productVariantId))))];
        const placed: Array<{ variantId: number; locationId: number; level: number | null; column: number | null; pairs: number; pending: number }> = variantIds.length ? (await this.connection.getRepository(ctx, WarehouseShelf).query(
            `SELECT "productVariantId" AS "variantId", "stockLocationId" AS "locationId", "shelfLevel" AS level, "shelfColumn" AS "column",
                    count(*)::int AS pairs, count("relocationPendingAt")::int AS pending
               FROM warehouse_pair WHERE "channelId" = $1 AND state = 'EN_PERCHA' AND "productVariantId" = ANY($2::int[]) GROUP BY 1, 2, 3, 4`,
            [Number(profile.channel.id), variantIds])).map((row: Record<string, unknown>) => ({
            variantId: Number(row.variantId), locationId: Number(row.locationId), level: row.level == null ? null : Number(row.level), column: row.column == null ? null : Number(row.column), pairs: Number(row.pairs), pending: Number(row.pending),
        })) : [];
        const positionsOf = (variantId: ID, locationId: ID) => placed.filter(row => row.variantId === Number(variantId) && row.locationId === Number(locationId)).sort(comparePositions)
            .map(row => ({ code: positionCode(row), level: row.level, column: row.column, pairs: row.pairs, relocation: row.pending }));
        return orders.map(order => ({
            id: order.id, code: order.code, state: order.state,
            // ECOMM-149: quién compró y cuándo, para reconocer el pedido sin su código. Solo nombre, ciudad y teléfono.
            placedAt: order.orderPlacedAt ?? order.createdAt,
            customer: {
                name: [order.customer?.firstName, order.customer?.lastName].filter(Boolean).join(' ') || order.shippingAddress?.fullName || '',
                city: [order.shippingAddress?.city, order.shippingAddress?.province].filter(Boolean).join(', '),
                phone: order.shippingAddress?.phoneNumber || order.customer?.phoneNumber || '',
            },
            lines: order.lines.filter(line => !line.sellerChannelId || String(line.sellerChannelId) === String(profile.channel.id)).map(line => {
                const shelves = shelfRows.map(shelf => ({
                    shelfId: shelf.id, code: shelf.code,
                    quantity: allocations.filter(a => String(a.orderLine.id) === String(line.id) && String(a.stockLocationId) === String(shelf.stockLocation.id)).reduce((n, a) => n + a.quantity, 0),
                    scanned: scanRows.filter(s => s.orderLineId === Number(line.id) && s.stockLocationId === Number(shelf.stockLocation.id)).length,
                    positions: positionsOf(line.productVariantId, shelf.stockLocation.id),
                })).filter(shelf => shelf.quantity > 0).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }) || comparePositions(a.positions[0] ?? { level: null, column: null }, b.positions[0] ?? { level: null, column: null }));
                const translated = <T extends { languageCode: string; name: string }>(items?: T[]) => items?.find(item => item.languageCode === ctx.languageCode)?.name ?? items?.[0]?.name ?? '';
                const product = line.productVariant.product as (typeof line.productVariant.product & { customFields?: { codigo?: string | null } }) | undefined;
                return { id: line.id, variantId: line.productVariantId, sku: line.productVariant.sku, quantity: line.quantity,
                    productName: translated(product?.translations), productCode: product?.customFields?.codigo ?? '', variantName: translated(line.productVariant.translations) || line.productVariant.sku,
                    scanned: scanRows.filter(s => s.orderLineId === Number(line.id)).length, shelves,
                    featuredAsset: line.productVariant.featuredAsset ?? product?.featuredAsset ?? null,
                    attributes: pickAttributes((line.productVariant.options ?? []).map(option => ({ groupCode: option.group?.code ?? '', name: translated(option.translations) || option.code }))),
                    unlocated: Math.max(0, line.quantity - shelves.reduce((sum, shelf) => sum + shelf.quantity, 0)),
                    relocationPending: placed.filter(row => row.variantId === Number(line.productVariantId)).reduce((sum, row) => sum + row.pending, 0),
                    positions: shelves.flatMap(shelf => shelf.positions.map(position => ({ shelfId: shelf.shelfId, shelfCode: shelf.code, ...position }))),
                };
            // ECOMM-200: recorrido de alistamiento: las líneas en el orden de sus perchas; las que no tienen percha, al final.
            // ECOMM-205: dentro de una percha, por nivel y columna.
            }).sort((a, b) => (a.shelves[0]?.code ?? '\uffff').localeCompare(b.shelves[0]?.code ?? '\uffff', 'es', { numeric: true })
                || comparePositions(a.shelves[0]?.positions[0] ?? { level: null, column: null }, b.shelves[0]?.positions[0] ?? { level: null, column: null }) || a.sku.localeCompare(b.sku)),
        })).filter(order => order.lines.length > 0);
    }

    /**
     * Valida un par de una línea de pedido. ECOMM-200: si el QR tiene par, el par debe estar en percha y se toma la percha
     * donde está registrado (la elegida en pantalla se ignora); queda ALISTADO para esa línea. Un QR sin par (stock
     * anterior a la serialización) sigue la regla previa con la percha elegida. Repetir el mismo escaneo devuelve el mismo
     * resultado sin registrar nada: un doble escaneo o un reintento tras un corte no falla ni duplica.
     */
    async scan(ctx: RequestContext, input: ScanInput) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const line = await this.connection.getRepository(ctx, OrderLine).findOne({
            where: { id: input.orderLineId }, relations: ['order', 'order.channels', 'productVariant'],
        });
        if (!line || !line.order.channels.some(channel => String(channel.id) === String(profile.channel.id)) ||
            (line.sellerChannelId && String(line.sellerChannelId) !== String(profile.channel.id))) throw new ForbiddenError();
        if (!['PaymentSettled', 'PartiallyFulfilled'].includes(line.order.state)) throw new UserInputError('El pedido aún no está habilitado para alistamiento.');
        const label = await this.labelCodes.resolve(ctx, input.code);
        if (label.productVariantId !== Number(line.productVariantId)) throw new UserInputError('La etiqueta no corresponde a la variante de este pedido.');
        const pair = await this.pairs.lock(ctx, label.id);
        let shelf: WarehouseShelf;
        if (pair?.stockLocationId != null && pair.state !== 'DESPACHADO') {
            const found = await this.connection.getRepository(ctx, WarehouseShelf).findOne({ where: { stockLocation: { id: pair.stockLocationId }, channel: { id: profile.channel.id } }, relations: ['stockLocation'] });
            if (!found) throw new UserInputError(`No se puede alistar este par. ${pairStateAdvice(pair.state) || 'No está en una percha de este almacén.'}`);
            shelf = found;
        } else if (input.shelfId) {
            shelf = await this.shelf(ctx, profile, input.shelfId);
        } else {
            throw new UserInputError('Elige la percha de la que sacaste el par.');
        }
        await this.connection.getRepository(ctx, StockLevel).query('SELECT pg_advisory_xact_lock($1, $2)', [Number(line.id), Number(shelf.stockLocation.id)]);
        const allocated = await this.connection.getRepository(ctx, Allocation).find({ where: { orderLine: { id: line.id }, stockLocationId: shelf.stockLocation.id } });
        const expected = allocated.reduce((n, movement) => n + movement.quantity, 0);
        const scanned = await this.connection.getRepository(ctx, WarehousePickScan).count({ where: { orderLineId: Number(line.id), stockLocationId: Number(shelf.stockLocation.id) } });
        const previous = await this.connection.getRepository(ctx, WarehousePickScan).findOne({ where: { scanCode: label.code } });
        if (previous) {
            if (previous.orderLineId === Number(line.id)) return { id: previous.id, scanned, expected, shelfCode: shelf.code, repeated: true };
            throw new UserInputError('Esta etiqueta ya fue utilizada para validar un par de otro pedido.');
        }
        if (pair && pair.state !== 'EN_PERCHA') throw new UserInputError(`No se puede alistar este par. ${pairStateAdvice(pair.state)}`);
        if (!expected) throw new UserInputError(`Este par está en ${shelf.code}, pero el pedido no tiene pares reservados en esa percha. Toma uno de las perchas indicadas.`);
        if (scanned >= expected || scanned >= line.quantity) throw new UserInputError(`${shelf.code} ya tiene completos los pares asignados al pedido.`);
        const saved = await this.connection.getRepository(ctx, WarehousePickScan).save(new WarehousePickScan({
            scanCode: label.code,
            labelCodeId: Number(label.id),
            orderId: Number(line.order.id), orderLineId: Number(line.id), productVariantId: Number(line.productVariantId),
            stockLocationId: Number(shelf.stockLocation.id), actorUserId: Number(ctx.activeUserId),
        }));
        if (pair) await this.pairs.transition(ctx, pair, { state: 'ALISTADO', orderLineId: Number(line.id) }, { type: 'ALISTADO', actorUserId: Number(ctx.activeUserId), note: `Pedido ${line.order.code}` });
        return { id: saved.id, scanned: scanned + 1, expected, shelfCode: shelf.code, repeated: false };
    }

    /**
     * ECOMM-226: cada movimiento lleva su número dentro del almacén (`sequence`, por fecha y id), su tipo y su área
     * (`kardex-movements.ts`), y de dónde a dónde va. `areaCounts` cuenta por área con los demás filtros, para las
     * pestañas. Origen y destino se buscan solo para las filas de la página.
     */
    async kardex(ctx: RequestContext, filter: { from?: string; to?: string; type?: string; kind?: string; area?: string; sku?: string; userId?: ID; skip?: number; take?: number }) {
        const profile = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const skip = Math.min(1000000, Math.max(0, Number(filter.skip) || 0));
        const take = Math.min(100, Math.max(1, Number(filter.take) || 30));
        const params: unknown[] = [profile.channel.id];
        const predicates: string[] = [];
        const key = `COALESCE(note."operation", m."type")`;
        if (filter.from) { params.push(filter.from); predicates.push(`m."createdAt" >= $${params.length}::timestamptz`); }
        if (filter.to) { params.push(filter.to); predicates.push(`m."createdAt" < ($${params.length}::date + interval '1 day')`); }
        if (filter.type) { params.push(filter.type); predicates.push(`m."type" = $${params.length}`); }
        if (filter.kind) { params.push(filter.kind); predicates.push(`${key} = $${params.length}`); }
        if (filter.sku) { params.push(`%${filter.sku.trim()}%`); predicates.push(`(v."sku" ILIKE $${params.length} OR product."customFieldsCodigo" ILIKE $${params.length})`); }
        if (filter.userId) { params.push(Number(filter.userId)); predicates.push(`note."actorUserId" = $${params.length}`); }
        let inArea = 'TRUE';
        if (isKardexArea(filter.area)) { params.push(filter.area); inArea = `base."area" = $${params.length}`; }
        params.push(take, skip);
        const rows = await this.connection.getRepository(ctx, WarehouseMovementNote).query(`
            -- ECOMM-188: Vendure guarda las ventas en negativo; -ABS() las resta del saldo físico y del reservado.
            WITH history AS (
                SELECT movement.*, COALESCE(SUM(CASE movement."type" WHEN 'ADJUSTMENT' THEN movement."quantity" WHEN 'SALE' THEN -ABS(movement."quantity") WHEN 'CANCELLATION' THEN movement."quantity" ELSE 0 END)
                    OVER (PARTITION BY movement."productVariantId", movement."stockLocationId" ORDER BY movement."createdAt" DESC, movement."id" DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS later_physical,
                    COALESCE(SUM(CASE movement."type" WHEN 'ALLOCATION' THEN movement."quantity" WHEN 'RELEASE' THEN -movement."quantity" WHEN 'SALE' THEN -ABS(movement."quantity") ELSE 0 END)
                    OVER (PARTITION BY movement."productVariantId", movement."stockLocationId" ORDER BY movement."createdAt" DESC, movement."id" DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS later_allocated,
                    -- ECOMM-226: número del movimiento en este almacén. Los movimientos no se borran, así que no cambia.
                    ROW_NUMBER() OVER (ORDER BY movement."createdAt", movement."id") AS sequence
                FROM "stock_movement" movement
                -- Auditoría P1: solo las ubicaciones del almacén, antes de las ventanas. Las ventanas van por variante y
                -- ubicación, así que filtrar aquí no cambia los saldos y evita recorrer los movimientos de todos los talleres.
                WHERE movement."stockLocationId" IN (SELECT "stockLocationId" FROM "stock_location_channels_channel" WHERE "channelId" = $1)
            ), base AS MATERIALIZED (
                SELECT m."id", m."createdAt", m."type", m."quantity", m.sequence, ${key} AS "kind", ${kardexAreaSql(key)} AS "area",
                    v."sku", product."customFieldsCodigo" AS "modelCode", m."productVariantId" AS "variantId", m."orderLineId", m."stockLocationId",
                    -- ECOMM-226: sin percha, el nombre corto de la ubicación («RECEPCION», no «taller / RECEPCION»).
                    COALESCE(shelf."code", regexp_replace(location."name", '^.*/ *', '')) AS "locationCode",
                    note."actorUserId", COALESCE(NULLIF(TRIM(CONCAT_WS(' ', admin."firstName", admin."lastName")), ''), actor."identifier", 'Sistema') AS "actorName",
                    note."operation", note."reason", note."reasonCode",
                    COALESCE(level."stockOnHand", 0) - m.later_physical AS "onHandAfter",
                    COALESCE(level."stockAllocated", 0) - m.later_allocated AS "allocatedAfter"
                FROM history m
                JOIN "stock_location" location ON location."id" = m."stockLocationId"
                JOIN "stock_location_channels_channel" lc ON lc."stockLocationId" = location."id" AND lc."channelId" = $1
                JOIN "product_variant" v ON v."id" = m."productVariantId"
                JOIN "product" product ON product."id" = v."productId"
                LEFT JOIN "stock_level" level ON level."stockLocationId" = m."stockLocationId" AND level."productVariantId" = m."productVariantId"
                LEFT JOIN "warehouse_shelf" shelf ON shelf."stockLocationId" = location."id" AND shelf."channelId" = $1
                LEFT JOIN "warehouse_movement_note" note ON note."stockMovementId" = m."id"
                LEFT JOIN "administrator" admin ON admin."userId" = note."actorUserId"
                LEFT JOIN "user" actor ON actor."id" = note."actorUserId"
                ${predicates.length ? `WHERE ${predicates.join(' AND ')}` : ''}
            ), page AS (
                SELECT * FROM base WHERE ${inArea} ORDER BY "createdAt" DESC, "id" DESC LIMIT $${params.length - 1} OFFSET $${params.length}
            )
            SELECT (SELECT count(*) FROM base WHERE ${inArea})::int AS "totalItems",
                (SELECT COALESCE(jsonb_object_agg(c."area", c.n), '{}'::jsonb) FROM (SELECT "area", count(*)::int AS n FROM base GROUP BY "area") c) AS "areaCounts",
                page.*, ord."code" AS "orderCode", counterpart."code" AS "counterpartCode", receipt."name" AS "receiptName"
            FROM (SELECT 1) one
            LEFT JOIN page ON TRUE
            LEFT JOIN "order_line" line ON line."id" = page."orderLineId"
            LEFT JOIN "order" ord ON ord."id" = line."orderId"
            -- Un traslado guarda la salida y la entrada en la misma transacción: misma variante y misma fecha.
            LEFT JOIN LATERAL (
                SELECT COALESCE(other_shelf."code", regexp_replace(other_location."name", '^.*/ *', '')) AS "code"
                FROM "stock_movement" other
                JOIN "warehouse_movement_note" other_note ON other_note."stockMovementId" = other."id"
                    AND other_note."operation" = CASE page."kind" WHEN 'TRASLADO_SALIDA' THEN 'TRASLADO_ENTRADA' ELSE 'TRASLADO_SALIDA' END
                JOIN "stock_location" other_location ON other_location."id" = other."stockLocationId"
                LEFT JOIN "warehouse_shelf" other_shelf ON other_shelf."stockLocationId" = other_location."id" AND other_shelf."channelId" = $1
                WHERE page."kind" IN ('TRASLADO_SALIDA', 'TRASLADO_ENTRADA') AND other."productVariantId" = page."variantId"
                    AND other."createdAt" = page."createdAt" AND other."id" <> page."id"
                ORDER BY ABS(other."id" - page."id") LIMIT 1
            ) counterpart ON TRUE
            -- La orden de ingreso de una recepción: por el par que entró con ella o, sin evento, por el ingreso de esa transacción.
            LEFT JOIN LATERAL (
                SELECT COALESCE(r."groupName", 'Orden n.º ' || COALESCE((SELECT min(o."id") FROM "warehouse_receipt" o WHERE o."channelId" = r."channelId" AND o."groupId" = r."groupId"), r."id")) AS "name"
                FROM "warehouse_receipt" r
                WHERE page."kind" = 'RECEPCION' AND r."channelId" = $1 AND r."id" = COALESCE(
                    (SELECT p."receiptId" FROM "warehouse_pair_event" e JOIN "warehouse_pair" p ON p."id" = e."pairId" WHERE e."stockMovementId" = page."id" LIMIT 1),
                    (SELECT r2."id" FROM "warehouse_receipt" r2 WHERE r2."channelId" = $1 AND r2."productVariantId" = page."variantId" AND r2."createdAt" = page."createdAt" LIMIT 1))
                LIMIT 1
            ) receipt ON TRUE
            ORDER BY page."createdAt" DESC, page."id" DESC
        `, params);
        const head = rows[0] ?? { totalItems: 0, areaCounts: {} };
        const counts = (head.areaCounts ?? {}) as Record<string, number>;
        return {
            totalItems: Number(head.totalItems) || 0,
            areaCounts: KARDEX_AREAS.map(({ area }) => ({ area, count: Number(counts[area]) || 0 })),
            items: rows.filter((row: Record<string, unknown>) => row.id != null).map((row: Record<string, unknown>) => {
                const quantity = Number(row.quantity);
                const kind = String(row.kind);
                return {
                    ...row, id: String(row.id), variantId: String(row.variantId), orderLineId: row.orderLineId && String(row.orderLineId),
                    quantity, actorUserId: row.actorUserId && String(row.actorUserId), sequence: Number(row.sequence), kind, area: kardexKind(kind).area,
                    locationCode: placeName(String(row.locationCode)),
                    ...kardexRoute({ kind, quantity, locationCode: placeName(String(row.locationCode)), counterpartCode: row.counterpartCode ? placeName(String(row.counterpartCode)) : null, orderCode: row.orderCode as string | null, receiptName: row.receiptName as string | null }),
                    onHandAfter: Number(row.onHandAfter), allocatedAfter: Number(row.allocatedAfter), totalItems: undefined, areaCounts: undefined,
                };
            }),
        };
    }

    async kardexActors(ctx: RequestContext) {
        const scope = await this.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const rows = await this.connection.getRepository(ctx, WarehouseMovementNote).query(`
            SELECT DISTINCT note."actorUserId" AS "id",
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', admin."firstName", admin."lastName")), ''), actor."identifier", 'Usuario ' || note."actorUserId") AS "name"
            FROM "warehouse_movement_note" note
            JOIN "stock_movement" movement ON movement."id" = note."stockMovementId"
            JOIN "stock_location_channels_channel" lc ON lc."stockLocationId" = movement."stockLocationId" AND lc."channelId" = $1
            LEFT JOIN "administrator" admin ON admin."userId" = note."actorUserId"
            LEFT JOIN "user" actor ON actor."id" = note."actorUserId"
            WHERE note."actorUserId" > 0 ORDER BY "name"
        `, [scope.channel.id]);
        return rows.map((row: { id: number; name: string }) => ({ id: String(row.id), name: row.name }));
    }
}
