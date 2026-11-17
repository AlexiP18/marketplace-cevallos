import { Injectable } from '@nestjs/common';
import { CustomerService, ForbiddenError, ID, Permission, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import { Review } from '../entities/review.entity';
import {
    authorDisplayName,
    cleanReviewText,
    PURCHASED_ORDER_STATES,
    REVIEW_LIMITS,
    summarizeRatings,
    validateReviewInput,
    type ReviewInput,
    type ReviewKind,
    type ReviewStatus,
} from '../review-rules';

/** A quién se refiere la reseña: un producto (de un taller) o el taller. */
type Target = { kind: 'PRODUCT'; productId: number; sellerProfileId: number; channelId: number } | { kind: 'WORKSHOP'; sellerProfileId: number; channelId: number };

type ReviewRow = {
    id: number; kind: ReviewKind; rating: number; title: string; body: string; status: ReviewStatus; hiddenReason: string | null;
    response: string | null; respondedAt: Date | null; createdAt: Date; updatedAt: Date; firstName: string; lastName: string;
    productId: number | null; productName: string | null; productSlug: string | null; workshopName: string; workshopSlug: string;
};

export type EligibilityReason = 'LOGIN_REQUIRED' | 'NOT_PURCHASED' | 'UNAVAILABLE';

/**
 * Reseñas de productos y talleres (ECOMM-78). Solo opinan clientes con una compra pagada, enviada o entregada de ese
 * producto o en ese taller. El taller responde y modera las suyas; el superadministrador modera todas.
 */
@Injectable()
export class ReviewService {
    constructor(private connection: TransactionalConnection, private customers: CustomerService, private sellerProfiles: SellerProfileService) {}

    // ---------- Destino ----------

    /** Producto con un único taller activo, el mismo criterio del catálogo público; null si no admite reseñas. */
    private async productTarget(ctx: RequestContext, productId: ID): Promise<Target | null> {
        if (!/^\d{1,10}$/.test(String(productId))) return null;
        const owner = await this.sellerProfiles.findActiveOwnerOfProduct(ctx, productId);
        return owner ? { kind: 'PRODUCT', productId: Number(productId), sellerProfileId: Number(owner.id), channelId: Number(owner.channel.id) } : null;
    }

    private async workshopTarget(ctx: RequestContext, slug: string): Promise<Target | null> {
        const profile = await this.sellerProfiles.findActiveBySlug(ctx, slug);
        return profile ? { kind: 'WORKSHOP', sellerProfileId: Number(profile.id), channelId: Number(profile.channel.id) } : null;
    }

    private async target(ctx: RequestContext, kind: ReviewKind, key: ID | string) {
        return kind === 'PRODUCT' ? this.productTarget(ctx, key as ID) : this.workshopTarget(ctx, String(key));
    }

    // ---------- Cliente y compra ----------

    private async currentCustomerId(ctx: RequestContext): Promise<number | null> {
        if (!ctx.activeUserId) return null;
        const customer = await this.customers.findOneByUserId(ctx, ctx.activeUserId);
        return customer ? Number(customer.id) : null;
    }

    /**
     * Compra acreditada: un pedido de taller (o normal) del cliente en un estado pagado, enviado o entregado, con una
     * línea del producto o del taller. El pedido agregado del marketplace no cuenta: su pago se liquida por taller.
     */
    private async hasPurchased(ctx: RequestContext, customerId: number, target: Target): Promise<boolean> {
        const params: unknown[] = [customerId, [...PURCHASED_ORDER_STATES]];
        const condition = target.kind === 'PRODUCT'
            ? (params.push(target.productId), `v."productId" = $3`)
            : (params.push(target.channelId), `l."sellerChannelId" = $3`);
        const rows = await this.connection.getRepository(ctx, Review).query(
            `SELECT 1 FROM "order" o
               JOIN order_line l ON l."orderId" = o.id
               JOIN product_variant v ON v.id = l."productVariantId"
              WHERE o."customerId" = $1 AND o.type <> 'Aggregate' AND o.state = ANY($2::text[]) AND ${condition}
              LIMIT 1`,
            params,
        );
        return rows.length > 0;
    }

    private findOwn(ctx: RequestContext, customerId: number, target: Target) {
        return this.connection.getRepository(ctx, Review).findOne({
            where: target.kind === 'PRODUCT'
                ? { kind: 'PRODUCT', customerId, productId: target.productId }
                : { kind: 'WORKSHOP', customerId, sellerProfileId: target.sellerProfileId },
        });
    }

    async eligibility(ctx: RequestContext, kind: ReviewKind, key: ID | string): Promise<{ canReview: boolean; reason: EligibilityReason | null; myReview: Review | null }> {
        const target = await this.target(ctx, kind, key);
        if (!target) return { canReview: false, reason: 'UNAVAILABLE', myReview: null };
        const customerId = await this.currentCustomerId(ctx);
        if (!customerId) return { canReview: false, reason: 'LOGIN_REQUIRED', myReview: null };
        const myReview = await this.findOwn(ctx, customerId, target);
        if (myReview) return { canReview: true, reason: null, myReview };
        const purchased = await this.hasPurchased(ctx, customerId, target);
        return { canReview: purchased, reason: purchased ? null : 'NOT_PURCHASED', myReview: null };
    }

    // ---------- Escritura del cliente ----------

    async submit(ctx: RequestContext, kind: ReviewKind, key: ID | string, input: ReviewInput): Promise<Review> {
        const checked = validateReviewInput(input, kind);
        if ('error' in checked) throw new UserInputError(checked.error);
        const target = await this.target(ctx, kind, key);
        if (!target) throw new UserInputError(kind === 'PRODUCT' ? 'Este producto no admite reseñas.' : 'Este taller no admite reseñas.');
        const customerId = await this.currentCustomerId(ctx);
        if (!customerId) throw new ForbiddenError();
        const repo = this.connection.getRepository(ctx, Review);
        const existing = await this.findOwn(ctx, customerId, target);
        if (!existing && !(await this.hasPurchased(ctx, customerId, target))) {
            throw new UserInputError(kind === 'PRODUCT' ? 'Solo quienes compraron este producto pueden calificarlo.' : 'Solo quienes compraron en este taller pueden calificarlo.');
        }
        // Editar no cambia el estado: una reseña ocultada por moderación sigue oculta.
        return repo.save(repo.create({
            ...(existing ?? { status: 'PUBLISHED' as const, hiddenReason: null, response: null, respondedAt: null }),
            kind,
            productId: target.kind === 'PRODUCT' ? target.productId : null,
            sellerProfileId: target.sellerProfileId,
            customerId,
            ...checked.value,
        }));
    }

    async deleteOwn(ctx: RequestContext, id: ID): Promise<boolean> {
        const customerId = await this.currentCustomerId(ctx);
        if (!customerId) throw new ForbiddenError();
        const repo = this.connection.getRepository(ctx, Review);
        const review = await repo.findOne({ where: { id: Number(id) } });
        if (!review || review.customerId !== customerId) throw new ForbiddenError();
        await repo.remove(review);
        return true;
    }

    // ---------- Lectura pública ----------

    private async rows(ctx: RequestContext, where: string, params: unknown[], skip: number, take: number) {
        const base = params.length;
        const rows: ReviewRow[] = await this.connection.getRepository(ctx, Review).query(
            `SELECT r.id, r.kind, r.rating, r.title, r.body, r.status, r."hiddenReason", r.response, r."respondedAt", r."createdAt", r."updatedAt",
                    c."firstName", c."lastName", r."productId", sp."businessName" AS "workshopName", sp.slug AS "workshopSlug",
                    (SELECT pt.name FROM product_translation pt WHERE pt."baseId" = r."productId" ORDER BY (pt."languageCode" = $${base + 1}) DESC LIMIT 1) AS "productName",
                    (SELECT pt.slug FROM product_translation pt WHERE pt."baseId" = r."productId" ORDER BY (pt."languageCode" = $${base + 1}) DESC LIMIT 1) AS "productSlug"
               FROM marketplace_review r
               JOIN customer c ON c.id = r."customerId"
               JOIN seller_profile sp ON sp.id = r."sellerProfileId"
              WHERE ${where}
              ORDER BY r."createdAt" DESC, r.id DESC
              LIMIT $${base + 2} OFFSET $${base + 3}`,
            [...params, ctx.languageCode, take, skip],
        );
        const [{ total }] = await this.connection.getRepository(ctx, Review).query(`SELECT count(*)::int AS total FROM marketplace_review r WHERE ${where}`, params);
        return { items: rows.map(row => this.view(row)), totalItems: total as number };
    }

    private view(row: ReviewRow) {
        return {
            id: String(row.id), kind: row.kind, rating: Number(row.rating), title: row.title, body: row.body, status: row.status,
            hiddenReason: row.hiddenReason, response: row.response, respondedAt: row.respondedAt, createdAt: row.createdAt, updatedAt: row.updatedAt,
            authorName: authorDisplayName(row.firstName, row.lastName), productId: row.productId ? String(row.productId) : null,
            productName: row.productName, productSlug: row.productSlug, workshopName: row.workshopName, workshopSlug: row.workshopSlug,
        };
    }

    private page(options?: { skip?: number | null; take?: number | null }) {
        const take = Math.min(REVIEW_LIMITS.pageMax, Math.max(1, Math.floor(Number(options?.take) || 10)));
        const skip = Math.min(10_000, Math.max(0, Math.floor(Number(options?.skip) || 0)));
        return { skip, take };
    }

    private targetWhere(target: Target): [string, unknown[]] {
        return target.kind === 'PRODUCT'
            ? [`r.kind = 'PRODUCT' AND r."productId" = $1 AND r.status = 'PUBLISHED'`, [target.productId]]
            : [`r.kind = 'WORKSHOP' AND r."sellerProfileId" = $1 AND r.status = 'PUBLISHED'`, [target.sellerProfileId]];
    }

    async publicList(ctx: RequestContext, kind: ReviewKind, key: ID | string, options?: { skip?: number | null; take?: number | null }) {
        const target = await this.target(ctx, kind, key);
        if (!target) return { items: [], totalItems: 0 };
        const { skip, take } = this.page(options);
        const [where, params] = this.targetWhere(target);
        return this.rows(ctx, where, params, skip, take);
    }

    async summary(ctx: RequestContext, kind: ReviewKind, key: ID | string) {
        const target = await this.target(ctx, kind, key);
        if (!target) return summarizeRatings([]);
        const [where, params] = this.targetWhere(target);
        const rows = await this.connection.getRepository(ctx, Review).query(`SELECT r.rating, count(*)::int AS count FROM marketplace_review r WHERE ${where} GROUP BY r.rating`, params);
        return summarizeRatings(rows);
    }

    // ---------- Dashboard ----------

    private isSuperadmin(ctx: RequestContext) {
        return ctx.userHasAllPermissions([Permission.SuperAdmin]);
    }

    /** Perfil del almacén del canal activo (UpdateSeller); el superadministrador no tiene uno. */
    private async ownProfileId(ctx: RequestContext): Promise<number | null> {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        return profile ? Number(profile.id) : null;
    }

    async adminList(ctx: RequestContext, options?: { kind?: ReviewKind | null; status?: ReviewStatus | null; skip?: number | null; take?: number | null }) {
        const { skip, take } = this.page(options);
        const conditions: string[] = [];
        const params: unknown[] = [];
        if (!this.isSuperadmin(ctx)) {
            const profileId = await this.ownProfileId(ctx);
            if (!profileId) return { items: [], totalItems: 0 };
            params.push(profileId);
            conditions.push(`r."sellerProfileId" = $${params.length}`);
        }
        if (options?.kind) { params.push(options.kind); conditions.push(`r.kind = $${params.length}`); }
        if (options?.status) { params.push(options.status); conditions.push(`r.status = $${params.length}`); }
        return this.rows(ctx, conditions.length ? conditions.join(' AND ') : 'TRUE', params, skip, take);
    }

    /** Reseña que el usuario puede moderar: la de su almacén o, para el superadministrador, cualquiera. */
    private async manageable(ctx: RequestContext, id: ID, allowSuperadmin: boolean) {
        const review = await this.connection.getRepository(ctx, Review).findOne({ where: { id: Number(id) } });
        if (!review) throw new UserInputError('La reseña no existe.');
        if (allowSuperadmin && this.isSuperadmin(ctx)) return review;
        const profileId = await this.ownProfileId(ctx);
        if (!profileId || review.sellerProfileId !== profileId) throw new ForbiddenError();
        return review;
    }

    private async adminView(ctx: RequestContext, id: number) {
        return (await this.rows(ctx, 'r.id = $1', [id], 0, 1)).items[0];
    }

    /** Respuesta pública del taller; vacía la quita. El superadministrador no responde en nombre del taller. */
    async respond(ctx: RequestContext, id: ID, response: string) {
        if (this.isSuperadmin(ctx) && !(await this.ownProfileId(ctx))) throw new UserInputError('Solo el taller puede responder sus reseñas.');
        const review = await this.manageable(ctx, id, false);
        const text = cleanReviewText(response, true);
        if (text.length > REVIEW_LIMITS.responseMax) throw new UserInputError(`La respuesta admite hasta ${REVIEW_LIMITS.responseMax} caracteres.`);
        review.response = text || null;
        review.respondedAt = text ? new Date() : null;
        await this.connection.getRepository(ctx, Review).save(review);
        return this.adminView(ctx, Number(review.id));
    }

    async setStatus(ctx: RequestContext, id: ID, status: ReviewStatus, reason?: string | null) {
        if (status !== 'PUBLISHED' && status !== 'HIDDEN') throw new UserInputError('Estado de reseña inválido.');
        const review = await this.manageable(ctx, id, true);
        const text = cleanReviewText(reason ?? '', false);
        if (status === 'HIDDEN' && !text) throw new UserInputError('Indica por qué se oculta la reseña.');
        if (text.length > REVIEW_LIMITS.reasonMax) throw new UserInputError(`El motivo admite hasta ${REVIEW_LIMITS.reasonMax} caracteres.`);
        review.status = status;
        review.hiddenReason = status === 'HIDDEN' ? text : null;
        await this.connection.getRepository(ctx, Review).save(review);
        return this.adminView(ctx, Number(review.id));
    }
}
