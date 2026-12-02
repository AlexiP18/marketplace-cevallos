import { Injectable } from '@nestjs/common';
import {
    Channel, ChannelService, ForbiddenError, ID, isGraphQlErrorResult, LanguageCode, Order, OrderService, Permission, Promotion, PromotionService,
    RequestContext, TransactionalConnection, UserInputError,
} from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import { MarketplaceCoupon } from '../entities/marketplace-coupon.entity';
import { COUPON_ACTION, couponAction, couponErrorMessage, normalizeCouponCode, validateCoupon, type CouponInput } from '../coupon-rules';

type CouponRow = {
    id: number; promotionId: number; couponCode: string; enabled: boolean; endsAt: Date | null; usageLimit: number | null;
    perCustomerUsageLimit: number | null; actions: string; createdAt: Date; channelId: number; workshop: string;
};

/**
 * ECOMM-157: cupones de descuento de cada taller sobre sus productos.
 *
 * - El taller los crea, activa, desactiva o borra en el dashboard. Cada uno es una promoción de Vendure con la acción
 *   `products_percentage_discount` sobre sus variantes, asignada a su canal y al canal por defecto
 *   (`assignToCurrentChannel`), así vale en su pedido y en el pedido principal.
 * - El comprador lo aplica en el paso «Pago» al pedido de ese taller: se valida en el canal del taller y se recalculan
 *   los precios del pedido del taller y del principal, sin recalcular el envío (que ya se repartió). El importe a pagar
 *   sale del total del pedido, así el comprobante y PayPal usan el precio con el descuento.
 *
 * Consulta entre dominios (RNF-08): lee `promotion`, `product_variant` y `order` para listar y validar; los cambios de
 * pedidos y promociones pasan por `OrderService` y `PromotionService`.
 */
@Injectable()
export class CouponService {
    constructor(
        private connection: TransactionalConnection,
        private promotions: PromotionService,
        private orders: OrderService,
        private channels: ChannelService,
        private sellerProfiles: SellerProfileService,
    ) {}

    private repo(ctx: RequestContext) {
        return this.connection.getRepository(ctx, MarketplaceCoupon);
    }

    private isSuperadmin(ctx: RequestContext) {
        return ctx.userHasAllPermissions([Permission.SuperAdmin]);
    }

    /** Taller del canal activo, que administra sus cupones. */
    private async ownProfile(ctx: RequestContext) {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile) throw new UserInputError('Los cupones se crean desde el panel de un taller.');
        return profile;
    }

    private async rows(ctx: RequestContext, where: string, params: unknown[]): Promise<CouponRow[]> {
        return this.repo(ctx).query(
            `SELECT c.id, c."promotionId", c."channelId", p."couponCode", p.enabled, p."endsAt", p."usageLimit", p."perCustomerUsageLimit", p.actions, c."createdAt",
                    sp."businessName" AS workshop
               FROM marketplace_coupon c
               JOIN promotion p ON p.id = c."promotionId" AND p."deletedAt" IS NULL
               JOIN seller_profile sp ON sp.id = c."sellerProfileId"
              WHERE ${where}
              ORDER BY c.id DESC LIMIT 200`,
            params,
        );
    }

    /**
     * Usos de los cupones: pedidos de su taller ya reservados en los que se aplicó la promoción. ECOMM-176 (auditoría B6):
     * una sola consulta agrupada por la tabla de promociones del pedido (con índice), en lugar de recorrer los pedidos
     * con `LIKE` una vez por cupón.
     */
    private async usesByPromotion(ctx: RequestContext, promotionIds: number[]): Promise<Map<number, number>> {
        if (!promotionIds.length) return new Map();
        const rows: Array<{ promotionId: number; uses: number }> = await this.repo(ctx).query(
            `SELECT op."promotionId", count(DISTINCT o.id)::int AS uses
               FROM order_promotions_promotion op
               JOIN "order" o ON o.id = op."orderId"
              WHERE op."promotionId" = ANY($1::int[]) AND o.type = 'Seller' AND o."orderPlacedAt" IS NOT NULL AND o.state <> 'Cancelled'
              GROUP BY op."promotionId"`,
            [promotionIds],
        );
        return new Map(rows.map(row => [Number(row.promotionId), Number(row.uses)]));
    }

    private async view(ctx: RequestContext, row: CouponRow, uses?: Map<number, number>) {
        const action = couponAction(JSON.parse(row.actions || '[]'));
        const variantIds = (action?.variantIds ?? []).map(Number).filter(Number.isFinite);
        const products: Array<{ id: number; name: string }> = variantIds.length ? await this.repo(ctx).query(
            `SELECT DISTINCT p.id, coalesce(pt.name, '') AS name FROM product_variant v JOIN product p ON p.id = v."productId"
               LEFT JOIN LATERAL (SELECT t.name FROM product_translation t WHERE t."baseId" = p.id ORDER BY (t."languageCode" = 'es') DESC LIMIT 1) pt ON true
              WHERE v.id = ANY($1::int[]) ORDER BY p.id`, [variantIds]) : [];
        return {
            id: row.id, code: row.couponCode, percent: action?.percent ?? 0, enabled: row.enabled, endsAt: row.endsAt,
            // La promoción cuenta el pedido del taller y el principal: el límite real es la mitad (ver `create`).
            usageLimit: row.usageLimit ? Math.floor(row.usageLimit / 2) : null,
            perCustomerUsageLimit: row.perCustomerUsageLimit ? Math.floor(row.perCustomerUsageLimit / 2) : null,
            uses: (uses ?? await this.usesByPromotion(ctx, [Number(row.promotionId)])).get(Number(row.promotionId)) ?? 0, createdAt: row.createdAt, workshop: row.workshop,
            products: products.map(product => ({ id: String(product.id), name: product.name })),
        };
    }

    /** Cupones del taller del canal activo; el superadministrador ve todos. */
    async list(ctx: RequestContext) {
        const rows = this.isSuperadmin(ctx) ? await this.rows(ctx, 'TRUE', []) : await this.rows(ctx, 'c."sellerProfileId" = $1', [Number((await this.ownProfile(ctx)).id)]);
        const uses = await this.usesByPromotion(ctx, rows.map(row => Number(row.promotionId)));
        return Promise.all(rows.map(row => this.view(ctx, row, uses)));
    }

    /** Productos del taller para elegir en el cupón. */
    async products(ctx: RequestContext, search?: string | null) {
        await this.ownProfile(ctx);
        const term = (search ?? '').trim();
        const rows: Array<{ id: number; name: string }> = await this.repo(ctx).query(
            `SELECT p.id, coalesce(pt.name, '') AS name FROM product p
               JOIN product_channels_channel pc ON pc."productId" = p.id AND pc."channelId" = $1
               LEFT JOIN LATERAL (SELECT t.name FROM product_translation t WHERE t."baseId" = p.id ORDER BY (t."languageCode" = 'es') DESC LIMIT 1) pt ON true
              WHERE p."deletedAt" IS NULL ${term ? 'AND pt.name ILIKE $2' : ''}
              ORDER BY pt.name LIMIT 100`,
            term ? [ctx.channelId, `%${term}%`] : [ctx.channelId],
        );
        return rows.map(row => ({ id: String(row.id), name: row.name }));
    }

    async create(ctx: RequestContext, input: CouponInput) {
        const profile = await this.ownProfile(ctx);
        const checked = validateCoupon(input);
        if ('error' in checked) throw new UserInputError(checked.error);
        const coupon = checked.value;
        const [taken] = await this.repo(ctx).query(`SELECT 1 FROM promotion WHERE upper("couponCode") = $1 AND "deletedAt" IS NULL LIMIT 1`, [coupon.code]);
        if (taken) throw new UserInputError(`El código ${coupon.code} ya existe. Elige otro.`);
        // Solo variantes de productos del canal del taller: un cupón no descuenta productos de otro.
        const variants: Array<{ id: number }> = await this.repo(ctx).query(
            `SELECT v.id FROM product_variant v JOIN product p ON p.id = v."productId"
               JOIN product_channels_channel pc ON pc."productId" = p.id AND pc."channelId" = $2
              WHERE p.id = ANY($1::int[]) AND v."deletedAt" IS NULL AND p."deletedAt" IS NULL`,
            [coupon.productIds.map(Number), ctx.channelId],
        );
        if (!variants.length) throw new UserInputError('Los productos elegidos no son de tu taller.');
        const created = await this.promotions.createPromotion(ctx, {
            enabled: true,
            couponCode: coupon.code,
            endsAt: coupon.endsAt,
            // Vendure cuenta cada uso dos veces (el pedido del taller y el principal llevan el cupón).
            usageLimit: coupon.usageLimit ? coupon.usageLimit * 2 : undefined,
            perCustomerUsageLimit: coupon.perCustomerUsageLimit ? coupon.perCustomerUsageLimit * 2 : undefined,
            conditions: [],
            actions: [{ code: COUPON_ACTION, arguments: [{ name: 'discount', value: String(coupon.percent) }, { name: 'productVariantIds', value: JSON.stringify(variants.map(variant => String(variant.id))) }] }],
            translations: [{ languageCode: LanguageCode.es, name: `${profile.businessName}: ${coupon.code} (-${coupon.percent} %)`, description: 'Cupón del taller (ECOMM-157).' }],
        });
        if (isGraphQlErrorResult(created)) throw new UserInputError(created.message);
        const saved = await this.repo(ctx).save(new MarketplaceCoupon({ promotionId: Number(created.id), sellerProfileId: Number(profile.id), channelId: Number(ctx.channelId) }));
        const [row] = await this.rows(ctx, 'c.id = $1', [saved.id]);
        return this.view(ctx, row);
    }

    private async owned(ctx: RequestContext, id: ID) {
        const coupon = await this.repo(ctx).findOne({ where: { id: Number(id) } });
        if (!coupon) throw new UserInputError('No se encontró el cupón.');
        if (!this.isSuperadmin(ctx) && coupon.sellerProfileId !== Number((await this.ownProfile(ctx)).id)) throw new ForbiddenError();
        return coupon;
    }

    async setEnabled(ctx: RequestContext, id: ID, enabled: boolean) {
        const coupon = await this.owned(ctx, id);
        await this.connection.getRepository(ctx, Promotion).update(coupon.promotionId, { enabled: Boolean(enabled) });
        const [row] = await this.rows(ctx, 'c.id = $1', [coupon.id]);
        return this.view(ctx, row);
    }

    async delete(ctx: RequestContext, id: ID) {
        const coupon = await this.owned(ctx, id);
        // Borrado lógico, como Vendure: los pedidos que ya lo usaron conservan el descuento.
        await this.connection.getRepository(ctx, Promotion).update(coupon.promotionId, { deletedAt: new Date(), enabled: false });
        return true;
    }

    // ---------- Checkout ----------

    /** Contexto del canal del taller: la promoción se valida y aplica ahí, como al dividir el pedido. */
    private async sellerContext(ctx: RequestContext, channelId: number) {
        const channel = await this.channels.findOne(ctx, channelId);
        if (!channel) throw new UserInputError('No se encontró el taller.');
        const sellerCtx = ctx.copy();
        (sellerCtx as unknown as { _channel: Channel })._channel = channel;
        return sellerCtx;
    }

    private async sellerOrderId(ctx: RequestContext, aggregateId: ID, channelId: number): Promise<number> {
        const [row] = await this.repo(ctx).query(
            `SELECT o.id FROM "order" o WHERE o."aggregateOrderId" = $1 AND o.type = 'Seller'
                AND EXISTS (SELECT 1 FROM order_channels_channel oc WHERE oc."orderId" = o.id AND oc."channelId" = $2) LIMIT 1`,
            [Number(aggregateId), channelId],
        );
        if (!row) throw new UserInputError('Tu pedido no tiene productos de este taller.');
        return Number(row.id);
    }

    /** Cupón del taller con ese código. Un cupón de otro taller no se acepta aquí. */
    private async couponOf(ctx: RequestContext, channelId: number, code: string) {
        const [row] = await this.rows(ctx, 'upper(p."couponCode") = $1 AND c."channelId" = $2', [code, channelId]);
        return row ?? null;
    }

    /**
     * Aplica el cupón del taller a su pedido y al principal. Quien llama ya comprobó que el pedido es del comprador y
     * que esa parte sigue sin pagar ni con comprobante enviado.
     */
    async applyToOrder(ctx: RequestContext, input: { aggregateId: ID; channelId: number; workshop: string; code: string; customerId?: ID | null }) {
        const code = normalizeCouponCode(input.code);
        if (!code) throw new UserInputError('Escribe el código del cupón.');
        const row = await this.couponOf(ctx, input.channelId, code);
        // ECOMM-175 (auditoría B1): el mismo mensaje si no existe o no aplica, para no confirmar qué códigos existen.
        const invalid = () => new UserInputError(`El cupón ${code} no es válido para tu pedido con ${input.workshop}.`);
        if (!row) throw invalid();
        const sellerCtx = await this.sellerContext(ctx, input.channelId);
        const sellerOrder = await this.orders.findOne(sellerCtx, await this.sellerOrderId(ctx, input.aggregateId, input.channelId));
        if (!sellerOrder) throw new UserInputError('No se encontró el pedido del taller.');
        if (sellerOrder.state !== 'ArrangingPayment') throw new UserInputError('Este pedido ya no espera el pago: el cupón no se puede aplicar.');
        if (sellerOrder.couponCodes.some(item => item.toUpperCase() === code)) return { applied: true, code };
        const validation = await this.promotions.validateCouponCode(sellerCtx, row.couponCode, input.customerId ?? undefined);
        if (isGraphQlErrorResult(validation)) throw new UserInputError(couponErrorMessage(validation.errorCode));
        const variantIds = new Set(couponAction(JSON.parse(row.actions || '[]'))?.variantIds ?? []);
        if (!sellerOrder.lines.some(line => variantIds.has(String(line.productVariantId)))) {
            throw invalid();
        }
        sellerOrder.couponCodes = [...sellerOrder.couponCodes, row.couponCode];
        await this.orders.applyPriceAdjustments(sellerCtx, sellerOrder, undefined, undefined, { recalculateShipping: false });
        const aggregate = await this.orders.findOne(ctx, input.aggregateId);
        if (aggregate && !aggregate.couponCodes.some(item => item.toUpperCase() === code)) {
            aggregate.couponCodes = [...aggregate.couponCodes, row.couponCode];
            await this.orders.applyPriceAdjustments(ctx, aggregate, undefined, undefined, { recalculateShipping: false });
        }
        return { applied: true, code: row.couponCode };
    }

    /** Quita el cupón del pedido del taller y del principal, con las mismas condiciones que al aplicarlo. */
    async removeFromOrder(ctx: RequestContext, input: { aggregateId: ID; channelId: number; code: string }) {
        const code = normalizeCouponCode(input.code);
        const sellerCtx = await this.sellerContext(ctx, input.channelId);
        const sellerOrder = await this.orders.findOne(sellerCtx, await this.sellerOrderId(ctx, input.aggregateId, input.channelId));
        if (!sellerOrder || sellerOrder.state !== 'ArrangingPayment') throw new UserInputError('Este pedido ya no espera el pago.');
        const without = (codes: string[]) => codes.filter(item => item.toUpperCase() !== code);
        if (without(sellerOrder.couponCodes).length === sellerOrder.couponCodes.length) return { applied: false, code };
        sellerOrder.couponCodes = without(sellerOrder.couponCodes);
        await this.orders.applyPriceAdjustments(sellerCtx, sellerOrder, undefined, undefined, { recalculateShipping: false });
        const aggregate = await this.orders.findOne(ctx, input.aggregateId);
        if (aggregate) {
            aggregate.couponCodes = without(aggregate.couponCodes);
            await this.orders.applyPriceAdjustments(ctx, aggregate, undefined, undefined, { recalculateShipping: false });
        }
        return { applied: false, code };
    }
}
