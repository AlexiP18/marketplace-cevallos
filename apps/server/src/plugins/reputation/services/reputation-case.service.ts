import { Injectable } from '@nestjs/common';
import { ForbiddenError, ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import { WarehouseProductInfoService } from '../../warehouse/services/warehouse-product-info.service';
import { WarehouseService } from '../../warehouse/services/warehouse.service';
import { ReputationCase } from '../entities/reputation-case.entity';
import {
    CASE_DECISIONS, caseOrderAmounts, claimCategoryLabel, isCaseDecision, isClaimCategory, isStrikeCategory, sellerCategoryForClaim, strikeCategoryLabel,
    validateStrikeText, type CaseDecision, type CaseKind, type CaseLineRow, type CaseStatus,
} from '../reputation-rules';
import { ReputationService } from './reputation.service';

const UNIQUE_VIOLATION = '23505';
export const REPORT_OWNER_ONLY = 'Solo el administrador del taller puede reportar a un cliente ante el GAD Cevallos.';
/** Estados de un pedido que todavía es un carrito: no admite reclamo. */
const OPEN_CART_STATES = ['Created', 'Draft', 'AddingItems'];
/** Estados de un pedido con el pago confirmado, para el historial del cliente. */
const PAID_STATES = ['PaymentSettled', 'PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'];

type CaseRow = {
    id: number; createdAt: Date; kind: CaseKind; status: CaseStatus; sellerProfileId: number; customerId: number; orderCode: string;
    strikeId: number | null; category: string; description: string; requestStrike: boolean; evidence: Record<string, unknown>;
    hasProof: boolean; decision: CaseDecision | null; decisionNote: string | null; decidedAt: Date | null; suspended: boolean;
    sellerStrikeId: number | null; workshopName: string; customerName: string | null; customerEmail: string;
    strikeStatus: string | null; strikeCategory: string | null; strikeReason: string | null;
    customerActive: number; customerTotal: number; workshopActive: number; orderState: string | null; orderTotal: number | null; currencyCode: string | null;
};

const text = (value: string | null | undefined, what: string) => {
    const checked = validateStrikeText(value, what);
    if ('error' in checked) throw new UserInputError(checked.error);
    return checked.value;
};

const duplicate = (error: unknown) =>
    (error as { code?: string })?.code === UNIQUE_VIOLATION || (error as { driverError?: { code?: string } })?.driverError?.code === UNIQUE_VIOLATION;

/**
 * Casos de reputación que decide el GAD Cevallos (ECOMM-173).
 *
 * - Reporte: el taller rechaza el comprobante, libera la reserva y reporta al cliente. El strike se registra al momento
 *   (cuenta para el bloqueo con 3) y el caso guarda la evidencia del comprobante para el GAD Cevallos, que mantiene el
 *   strike, suspende la cuenta del cliente o anula el strike.
 * - Reclamo: el cliente reclama al taller por un pedido suyo (por ejemplo, un pago válido rechazado o un strike
 *   injusto) y puede pedir un strike para el taller. Solo el GAD Cevallos registra strikes a los talleres, así que lo
 *   decide al revisar: da la razón al cliente (strike al taller y, si corresponde, anula el strike del cliente) o
 *   desestima el reclamo.
 *
 * Consulta de reporte entre dominios (RNF-08): lee `seller_profile`, `customer` y `order` para mostrar el caso; la
 * evidencia sale de `WarehouseService` y los strikes pasan por `ReputationService`. ECOMM-246: `caseOrder` lee además
 * `order_line`, `shipping_line`, `history_entry`, `marketplace_reservation` y `warehouse_order_operation`, sin escribirlas.
 */
@Injectable()
export class ReputationCaseService {
    constructor(
        private connection: TransactionalConnection,
        private reputation: ReputationService,
        private warehouse: WarehouseService,
        private sellerProfiles: SellerProfileService,
        private productInfo: WarehouseProductInfoService,
    ) {}

    private repo(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ReputationCase);
    }

    // ---------- Reporte del taller ----------

    /**
     * El taller reporta al cliente del pedido al rechazar su comprobante: registra el strike y abre el caso con la
     * evidencia. Lo hace quien revisa los pagos del almacén (administrador o despachador).
     */
    async reportCustomer(ctx: RequestContext, input: { orderCode: string; category: string; reason: string }) {
        if (!isStrikeCategory('CUSTOMER', input.category)) throw new UserInputError('Elige el motivo del reporte.');
        const reason = text(input.reason, 'qué pasó con el pago');
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile) throw new ForbiddenError();
        // ECOMM-175 (B2): solo el administrador del taller reporta; ni el despachador ni el superadministrador.
        const [owner] = await this.connection.getRepository(ctx, ReputationCase).query(
            `SELECT a."userId" FROM seller_profile sp JOIN administrator a ON a.id = sp."administratorId" WHERE sp.id = $1 AND a."deletedAt" IS NULL`, [profile.id]);
        if (!owner || !ctx.activeUserId || String(owner.userId) !== String(ctx.activeUserId)) throw new UserInputError(REPORT_OWNER_ONLY);
        const order = await this.reputation.ownOrder(ctx, input.orderCode);
        // ECOMM-175 (B2) y ECOMM-176: un strike vigente por taller y cliente (también lo comprueba `createCustomerStrike`).
        await this.reputation.assertNoActiveStrikeFromWorkshop(ctx, Number(profile.id), order.customerId);
        // También comprueba que quien reporta administra o despacha el almacén del pedido.
        const evidence = await this.warehouse.proofEvidence(ctx, order.id);
        if (!evidence || evidence.details.status !== 'REJECTED') throw new UserInputError('Solo se reporta al cliente después de rechazar su comprobante.');
        const strikeId = await this.reputation.createCustomerStrike(ctx, Number(profile.id), order, input.category, reason);
        const [total] = await this.connection.rawConnection.query(`SELECT ("subTotalWithTax" + "shippingWithTax") AS "totalWithTax", "currencyCode" FROM "order" WHERE id = $1`, [order.id]);
        try {
            const saved = await this.repo(ctx).save(new ReputationCase({
                kind: 'REPORT', status: 'OPEN', sellerProfileId: Number(profile.id), customerId: order.customerId, orderId: order.id, orderCode: order.code,
                strikeId, category: input.category, description: reason, requestStrike: false,
                evidence: {
                    amount: evidence.details.amount ?? null, orderTotal: evidence.details.orderTotal ?? total?.totalWithTax ?? null, currencyCode: total?.currencyCode ?? null,
                    institution: evidence.details.institution ?? null, reference: evidence.details.reference ?? null,
                    rejectionReason: evidence.details.reason ?? null, uploadedAt: evidence.details.uploadedAt ?? null,
                    uploadedBy: evidence.details.uploadedBy ?? null, reviewedAt: evidence.details.reviewedAt ?? null,
                },
                proof: evidence.proof ?? '', reportedByUserId: ctx.activeUserId ? Number(ctx.activeUserId) : null,
            }));
            return this.caseById(ctx, Number(saved.id));
        } catch (error) {
            if (duplicate(error)) throw new UserInputError(`El pedido ${order.code} ya tiene un reporte abierto.`);
            throw error;
        }
    }

    // ---------- Reclamo del cliente ----------

    /** El cliente con sesión reclama al taller por uno de sus pedidos (el pedido del taller, no el principal). */
    async submitClaim(ctx: RequestContext, input: { orderCode: string; category: string; description: string; requestStrike?: boolean | null }) {
        const customerId = await this.reputation.currentCustomerId(ctx);
        if (!customerId) throw new ForbiddenError();
        if (!isClaimCategory(input.category)) throw new UserInputError('Elige el motivo del reclamo.');
        const description = text(input.description, 'qué pasó');
        const code = (input.orderCode ?? '').trim().toUpperCase();
        const [order] = await this.connection.rawConnection.query(
            `SELECT o.id, o.code, sp.id AS "sellerProfileId"
               FROM "order" o
               JOIN order_line l ON l."orderId" = o.id
               JOIN seller_profile sp ON sp."channelId" = l."sellerChannelId"
              WHERE upper(o.code) = $1 AND o."customerId" = $2 AND o.type <> 'Aggregate' AND NOT (o.state = ANY($3::text[]))
              LIMIT 1`,
            [code, customerId, OPEN_CART_STATES],
        );
        if (!order) throw new UserInputError(`No encontramos el pedido ${code} de un taller entre tus pedidos.`);
        const [strike] = await this.connection.rawConnection.query(
            `SELECT id FROM marketplace_reputation_strike WHERE target = 'CUSTOMER' AND "orderId" = $1 AND status = 'ACTIVE' LIMIT 1`, [order.id]);
        try {
            const saved = await this.repo(ctx).save(new ReputationCase({
                kind: 'CLAIM', status: 'OPEN', sellerProfileId: Number(order.sellerProfileId), customerId, orderId: Number(order.id), orderCode: order.code,
                strikeId: strike ? Number(strike.id) : null, category: input.category, description, requestStrike: Boolean(input.requestStrike),
                reportedByUserId: ctx.activeUserId ? Number(ctx.activeUserId) : null,
            }));
            return this.claimView(await this.row(ctx, Number(saved.id)));
        } catch (error) {
            if (duplicate(error)) throw new UserInputError(`Ya tienes un reclamo abierto por el pedido ${order.code}. El GAD Cevallos lo está revisando.`);
            throw error;
        }
    }

    /** Reclamos del cliente con sesión, para «Mi cuenta → Reputación». */
    async myClaims(ctx: RequestContext) {
        const customerId = await this.reputation.currentCustomerId(ctx);
        if (!customerId) return [];
        return (await this.rows(ctx, `k.kind = 'CLAIM' AND k."customerId" = $1`, [customerId])).map(row => this.claimView(row));
    }

    private claimView(row: CaseRow) {
        return {
            id: row.id, createdAt: row.createdAt, orderCode: row.orderCode, workshopName: row.workshopName, category: row.category,
            categoryLabel: claimCategoryLabel(row.category), description: row.description, requestStrike: row.requestStrike, status: row.status,
            decision: row.decision, decisionLabel: row.decision ? CASE_DECISIONS.CLAIM[row.decision] ?? row.decision : null,
            decisionNote: row.decisionNote, decidedAt: row.decidedAt,
        };
    }

    // ---------- Revisión del GAD Cevallos ----------

    async cases(ctx: RequestContext, status?: CaseStatus | null) {
        this.reputation.assertSuperadmin(ctx);
        const rows = status ? await this.rows(ctx, 'k.status = $1', [status]) : await this.rows(ctx, 'TRUE', []);
        return rows.map(row => this.view(row));
    }

    /** Casos abiertos que esperan la decisión del GAD Cevallos (aviso del dashboard, revisión del 2026-12-04). */
    async openCount(ctx: RequestContext): Promise<number> {
        this.reputation.assertSuperadmin(ctx);
        return this.repo(ctx).count({ where: { status: 'OPEN' } });
    }

    /**
     * Imagen o PDF del comprobante de un caso (data URL), solo para el GAD Cevallos. Un reporte guarda la copia del que se
     * rechazó; en un reclamo es el comprobante actual del pedido (ECOMM-246).
     */
    async caseProof(ctx: RequestContext, id: ID): Promise<string> {
        this.reputation.assertSuperadmin(ctx);
        const record = await this.repo(ctx).createQueryBuilder('k').addSelect('k.proof').where('k.id = :id', { id: Number(id) }).getOne();
        const proof = record?.proof || (record && (await this.currentProof(ctx, record))?.proof);
        if (!proof) throw new UserInputError('Este caso no tiene un comprobante adjunto.');
        return proof;
    }

    /** Comprobante actual del pedido del caso, en el canal del taller. */
    private async currentProof(ctx: RequestContext, record: ReputationCase) {
        if (!record.orderId) return null;
        const [seller] = await this.repo(ctx).query(`SELECT "channelId" FROM seller_profile WHERE id = $1`, [record.sellerProfileId]);
        return seller?.channelId ? this.warehouse.proofForCase(ctx, record.orderId, seller.channelId) : null;
    }

    /**
     * ECOMM-246: lo que el GAD Cevallos necesita del pedido para decidir: productos con las cantidades compradas (aunque
     * el pedido esté cancelado), importes, plazo de la reserva, datos del comprobante, historial del cliente y del taller
     * y el otro caso abierto o decidido por el mismo pedido. Solo lectura.
     */
    async caseOrder(ctx: RequestContext, id: ID) {
        this.reputation.assertSuperadmin(ctx);
        const record = await this.repo(ctx).createQueryBuilder('k').addSelect('k.proof').where('k.id = :id', { id: Number(id) }).getOne();
        if (!record) throw new UserInputError('No se encontró el caso.');
        const query = <T>(sql: string, params: unknown[]): Promise<T[]> => this.repo(ctx).query(sql, params);
        const [order] = await query<{ state: string; placedAt: Date; total: number; currencyCode: string; couponCodes: string; address: string; phone: string | null; expiresAt: Date | null; cancelledAt: Date | null; cancelReason: string | null }>(
            `SELECT o.state, COALESCE(o."orderPlacedAt", o."createdAt") AS "placedAt", (o."subTotalWithTax" + o."shippingWithTax") AS total, o."currencyCode", o."couponCodes",
                    o."shippingAddress" AS address, c."phoneNumber" AS phone, r."expiresAt", h."createdAt" AS "cancelledAt", h.data::jsonb ->> 'reason' AS "cancelReason"
               FROM "order" o
               LEFT JOIN customer c ON c.id = o."customerId"
               LEFT JOIN marketplace_reservation r ON r."orderId" = o.id
               LEFT JOIN LATERAL (SELECT "createdAt", data FROM history_entry WHERE "orderId" = o.id AND type = 'ORDER_CANCELLATION' ORDER BY id DESC LIMIT 1) h ON true
              WHERE o.id = $1`, [record.orderId]);
        const lines = await query<CaseLineRow & { id: number; variantId: number; adjustments: any; taxLines: any }>(
            `SELECT l.id, l."productVariantId" AS "variantId", (l.quantity + COALESCE(c.quantity, 0))::int AS quantity, l."listPrice", l."listPriceIncludesTax",
                    l."taxLines"::jsonb AS "taxLines", l.adjustments::jsonb AS adjustments
               FROM order_line l
               LEFT JOIN LATERAL (
                    SELECT sum((x ->> 'quantity')::int) AS quantity
                      FROM history_entry h, jsonb_array_elements(COALESCE(h.data::jsonb -> 'lines', '[]'::jsonb)) x
                     WHERE h."orderId" = l."orderId" AND h.type = 'ORDER_CANCELLATION' AND x ->> 'orderLineId' = l.id::text) c ON true
              WHERE l."orderId" = $1 AND (l.quantity + COALESCE(c.quantity, 0)) > 0
              ORDER BY l.id`, [record.orderId]);
        const shippingLines = await query<{ listPrice: number; listPriceIncludesTax: boolean; taxLines: any }>(
            `SELECT "listPrice", "listPriceIncludesTax", "taxLines"::jsonb AS "taxLines" FROM shipping_line WHERE "orderId" = $1`, [record.orderId]);
        const [history] = await query<{ customerPaidOrders: number; customerRejectedProofs: number; workshopReviewedProofs: number; workshopRejectedProofs: number; workshopUpheldClaims: number }>(
            `SELECT (SELECT count(*)::int FROM "order" o WHERE o."customerId" = $1 AND o.type <> 'Aggregate' AND o.state = ANY($3::text[])) AS "customerPaidOrders",
                    (SELECT count(*)::int FROM warehouse_order_operation op JOIN "order" o ON o.id = op."orderId" WHERE o."customerId" = $1 AND op.details ->> 'status' = 'REJECTED') AS "customerRejectedProofs",
                    (SELECT count(*)::int FROM warehouse_order_operation op JOIN seller_profile sp ON sp."channelId" = op."channelId" WHERE sp.id = $2 AND op.details ->> 'status' IN ('APPROVED', 'REJECTED')) AS "workshopReviewedProofs",
                    (SELECT count(*)::int FROM warehouse_order_operation op JOIN seller_profile sp ON sp."channelId" = op."channelId" WHERE sp.id = $2 AND op.details ->> 'status' = 'REJECTED') AS "workshopRejectedProofs",
                    (SELECT count(*)::int FROM marketplace_reputation_case k WHERE k.kind = 'CLAIM' AND k."sellerProfileId" = $2 AND k.decision = 'SELLER_STRIKE') AS "workshopUpheldClaims"`,
            [record.customerId, record.sellerProfileId, PAID_STATES]);
        const [related] = await query<{ kind: CaseKind; status: CaseStatus; description: string; decision: CaseDecision | null }>(
            `SELECT kind, status, description, decision FROM marketplace_reputation_case WHERE "orderCode" = $1 AND kind <> $2 ORDER BY id DESC LIMIT 1`, [record.orderCode, record.kind]);

        const current = record.proof ? null : await this.currentProof(ctx, record);
        const details = current?.details ?? {};
        // En un reporte manda la copia que se guardó al reportar.
        const evidence: Record<string, unknown> = Object.keys(record.evidence ?? {}).length ? record.evidence : {
            amount: details.amount ?? null, orderTotal: details.orderTotal ?? null, institution: details.institution ?? null, reference: details.reference ?? null,
            rejectionReason: details.status === 'REJECTED' ? details.reason ?? null : null, uploadedAt: details.uploadedAt ?? null, uploadedBy: details.uploadedBy ?? null,
            reviewedAt: details.reviewedAt ?? null, status: details.status ?? null,
        };
        const saved = typeof evidence.orderTotal === 'number' ? evidence.orderTotal : order && order.state !== 'Cancelled' ? Number(order.total) : null;
        const amounts = caseOrderAmounts(lines, shippingLines, saved);
        const products = await this.productInfo.forVariants(ctx, lines.map(line => line.variantId));
        let address: { city?: string; province?: string; phoneNumber?: string } = {};
        try { address = JSON.parse(order?.address || '{}') ?? {}; } catch { /* dirección ilegible: se omite */ }
        return {
            placedAt: order?.placedAt ?? null, currencyCode: order?.currencyCode ?? null, reservationExpiresAt: order?.expiresAt ?? null,
            cancelledAt: order?.cancelledAt ?? null, cancelReason: order?.cancelReason ?? null,
            couponCodes: (order?.couponCodes ?? '').split(',').filter(Boolean),
            customerPhone: order?.phone || address.phoneNumber || null, destination: [address.city, address.province].filter(Boolean).join(', ') || null,
            lines: lines.map((line, index) => ({ id: line.id, quantity: line.quantity, ...amounts.lines[index], product: products.get(String(line.variantId)) ?? null })),
            subtotal: amounts.subtotal, shipping: amounts.shipping, discount: amounts.discount, total: amounts.total,
            evidence, hasProof: Boolean(record.proof || current?.proof), ...history,
            related: related ? { kind: related.kind, status: related.status, description: related.description, decisionLabel: related.decision ? CASE_DECISIONS[related.kind][related.decision] ?? related.decision : null } : null,
        };
    }

    /**
     * Decisión final del GAD Cevallos, con una nota que ven el taller y el cliente.
     * - Reporte: mantener el strike; suspender la cuenta del cliente (queda bloqueado aunque tenga menos de 3 strikes,
     *   hasta «Restituir acceso»); o anular el strike.
     * - Reclamo: registrar un strike al taller (y, con `annulCustomerStrike`, anular el strike del cliente por ese
     *   pedido); o desestimarlo.
     */
    async decide(ctx: RequestContext, id: ID, decision: string, noteInput: string, annulCustomerStrike = false) {
        this.reputation.assertSuperadmin(ctx);
        const note = text(noteInput, 'la decisión del GAD Cevallos');
        const [locked] = await this.repo(ctx).query(`SELECT id FROM marketplace_reputation_case WHERE id = $1 FOR UPDATE`, [Number(id)]);
        const record = locked ? await this.repo(ctx).findOne({ where: { id: Number(id) } }) : null;
        if (!record) throw new UserInputError('No se encontró el caso.');
        if (record.status !== 'OPEN') throw new UserInputError('Este caso ya tiene una decisión.');
        if (!isCaseDecision(record.kind, decision)) throw new UserInputError('Elige una de las decisiones del caso.');

        if (decision === 'SUSPEND_ACCOUNT') {
            record.suspended = true;
            await this.reputation.revokeCustomerSessions(ctx, record.customerId);
        }
        if (decision === 'ANNUL_STRIKE' && record.strikeId) await this.annulIfActive(ctx, record.strikeId, note);
        if (decision === 'SELLER_STRIKE') {
            const strike = await this.reputation.issueSellerStrike(ctx, {
                sellerProfileId: record.sellerProfileId, category: sellerCategoryForClaim(record.category), orderCode: record.orderCode,
                reason: `Reclamo del cliente por el pedido ${record.orderCode}: ${note}`,
            });
            record.sellerStrikeId = Number(strike.id);
            if (annulCustomerStrike && record.strikeId) await this.annulIfActive(ctx, record.strikeId, note);
        }
        record.status = 'DECIDED';
        record.decision = decision;
        record.decisionNote = note;
        record.decidedAt = new Date();
        record.decidedByUserId = ctx.activeUserId ? Number(ctx.activeUserId) : null;
        await this.repo(ctx).save(record);
        return this.caseById(ctx, Number(record.id));
    }

    private async annulIfActive(ctx: RequestContext, strikeId: number, note: string) {
        // Con el cliente bloqueado por 3 strikes, anular uno lo desbloquea: el GAD Cevallos lo decide aquí mismo.
        await this.reputation.close(ctx, [strikeId], 'ANNULLED', note);
    }

    // ---------- Lectura ----------

    private async rows(ctx: RequestContext, where: string, params: unknown[]): Promise<CaseRow[]> {
        return this.repo(ctx).query(
            `SELECT k.id, k."createdAt", k.kind, k.status, k."sellerProfileId", k."customerId", k."orderCode", k."strikeId", k.category,
                    k.description, k."requestStrike", k.evidence, (k.proof <> '') AS "hasProof", k.decision, k."decisionNote", k."decidedAt",
                    k.suspended, k."sellerStrikeId", sp."businessName" AS "workshopName",
                    NULLIF(trim(concat_ws(' ', c."firstName", c."lastName")), '') AS "customerName", c."emailAddress" AS "customerEmail",
                    s.status AS "strikeStatus", s.category AS "strikeCategory", s.reason AS "strikeReason",
                    (SELECT count(*)::int FROM marketplace_reputation_strike x WHERE x.target = 'CUSTOMER' AND x."customerId" = k."customerId" AND x.status = 'ACTIVE') AS "customerActive",
                    (SELECT count(*)::int FROM marketplace_reputation_strike x WHERE x.target = 'CUSTOMER' AND x."customerId" = k."customerId") AS "customerTotal",
                    (SELECT count(*)::int FROM marketplace_reputation_strike x WHERE x.target = 'SELLER' AND x."sellerProfileId" = k."sellerProfileId" AND x.status = 'ACTIVE') AS "workshopActive",
                    o.state AS "orderState", (o."subTotalWithTax" + o."shippingWithTax") AS "orderTotal", o."currencyCode"
               FROM marketplace_reputation_case k
               JOIN seller_profile sp ON sp.id = k."sellerProfileId"
               JOIN customer c ON c.id = k."customerId"
               LEFT JOIN marketplace_reputation_strike s ON s.id = k."strikeId"
               LEFT JOIN "order" o ON o.id = k."orderId"
              WHERE ${where}
              ORDER BY (k.status = 'OPEN') DESC, k."createdAt" DESC, k.id DESC
              LIMIT 200`,
            params,
        );
    }

    private async row(ctx: RequestContext, id: number) {
        const [row] = await this.rows(ctx, 'k.id = $1', [id]);
        if (!row) throw new UserInputError('No se encontró el caso.');
        return row;
    }

    private async caseById(ctx: RequestContext, id: number) {
        return this.view(await this.row(ctx, id));
    }

    private view(row: CaseRow) {
        const decisions = CASE_DECISIONS[row.kind];
        return {
            id: row.id, createdAt: row.createdAt, kind: row.kind, status: row.status, orderCode: row.orderCode,
            // Un pedido cancelado tiene total 0: vale el total guardado en la evidencia al revisar el comprobante.
            orderState: row.orderState, orderTotal: typeof row.evidence?.orderTotal === 'number' ? row.evidence.orderTotal : row.orderTotal, currencyCode: row.currencyCode,
            workshopId: row.sellerProfileId, workshopName: row.workshopName, workshopActiveStrikes: Number(row.workshopActive),
            customerId: row.customerId, customerName: row.customerName ?? row.customerEmail, customerEmail: row.customerEmail,
            customerActiveStrikes: Number(row.customerActive), customerTotalStrikes: Number(row.customerTotal), customerSuspended: row.suspended,
            category: row.category,
            categoryLabel: row.kind === 'CLAIM' ? claimCategoryLabel(row.category) : strikeCategoryLabel('CUSTOMER', row.category),
            description: row.description, requestStrike: row.requestStrike, evidence: row.evidence ?? {}, hasProof: Boolean(row.hasProof),
            strikeId: row.strikeId, strikeStatus: row.strikeStatus,
            strikeLabel: row.strikeCategory ? `${strikeCategoryLabel('CUSTOMER', row.strikeCategory)}: ${row.strikeReason}` : null,
            decisions: Object.entries(decisions).map(([code, label]) => ({ code, label })),
            decision: row.decision, decisionLabel: row.decision ? decisions[row.decision] ?? row.decision : null,
            decisionNote: row.decisionNote, decidedAt: row.decidedAt, sellerStrikeId: row.sellerStrikeId,
        };
    }
}
