import { Injectable } from '@nestjs/common';
import {
    Channel, ChannelService, ForbiddenError, ID, isGraphQlErrorResult, LanguageCode, Order, Permission, Promotion, PromotionService, RequestContext,
    TransactionalConnection, UserInputError,
} from '@vendure/core';
import { SellerProfileService } from '../../multivendor/services/seller-profile.service';
import {
    CAMPAIGN_DISCOUNT_ACTION, CAMPAIGN_SHIPPING_ACTION, campaignStatus, ecuadorDay, parseChannelIds, validateCampaign, type CampaignInput,
} from '../campaign-rules';
import { SeasonCampaign } from '../entities/season-campaign.entity';
import { SeasonCampaignWorkshop } from '../entities/season-campaign-workshop.entity';
import { CAMPAIGN_SHIPPING_PRIORITY } from '../promotion-actions';

type Decision = { campaignId: number; channelId: number; joined: boolean; updatedAt: Date; workshop: string; slug: string };

const ALWAYS = { code: 'minimum_order_amount', arguments: [{ name: 'amount', value: '0' }, { name: 'taxInclusive', value: 'true' }] };

const money = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, '')}`;

/**
 * ECOMM-235: campañas de temporada del superadministrador, con talleres que se suman.
 *
 * - Cada campaña mantiene hasta dos promociones de Vendure: el descuento porcentual (acción
 *   `campaign_workshop_percentage_discount`) y el envío gratis desde un monto mínimo del carrito (condición nativa
 *   `minimum_order_amount` y acción `campaign_workshop_free_shipping`). Las dos llevan en `channelIds` los talleres que
 *   se sumaron, y las fechas y el estado de la campaña.
 * - El descuento está asignado al canal por defecto y al canal de cada taller que se sumó: el pedido de cada taller lo
 *   recalcula igual que el carrito. El envío gratis solo al canal por defecto; al reservar lo reparte la estrategia del
 *   marketplace (`freeShippingChannels`).
 *
 * Consulta entre dominios (RNF-08): lee `seller_profile` para listar talleres y escribe `promotion`,
 * `promotion_translation` y `promotion_channels_channel` de las promociones que la campaña creó con `PromotionService`.
 */
@Injectable()
export class CampaignService {
    constructor(
        private connection: TransactionalConnection,
        private promotions: PromotionService,
        private channels: ChannelService,
        private sellerProfiles: SellerProfileService,
    ) {}

    private repo(ctx: RequestContext) {
        return this.connection.getRepository(ctx, SeasonCampaign);
    }

    private isSuperadmin(ctx: RequestContext) {
        return ctx.userHasAllPermissions([Permission.SuperAdmin]);
    }

    private assertSuperadmin(ctx: RequestContext) {
        if (!this.isSuperadmin(ctx)) throw new ForbiddenError();
    }

    /** Taller del canal activo, que decide si se suma. */
    private async ownProfile(ctx: RequestContext) {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile) throw new UserInputError('Las campañas se aceptan desde el panel de un taller.');
        if (profile.status !== 'ACTIVE') throw new UserInputError('Tu taller debe estar activo para sumarse a una campaña.');
        return profile;
    }

    private async campaign(ctx: RequestContext, id: ID) {
        const campaign = await this.repo(ctx).findOne({ where: { id: Number(id) } });
        if (!campaign || campaign.deletedAt) throw new UserInputError('No se encontró la campaña.');
        return campaign;
    }

    private async decisions(ctx: RequestContext, campaignIds: number[]): Promise<Decision[]> {
        if (!campaignIds.length) return [];
        return this.repo(ctx).query(
            `SELECT w."campaignId", w."channelId", w.joined, w."updatedAt", sp."businessName" AS workshop, sp.slug
               FROM season_campaign_workshop w JOIN seller_profile sp ON sp.id = w."sellerProfileId"
              WHERE w."campaignId" = ANY($1::int[]) ORDER BY sp."businessName"`,
            [campaignIds],
        );
    }

    /** Talleres activos que se sumaron: solo ellos reciben el descuento. */
    private async joinedChannelIds(ctx: RequestContext, campaignId: number): Promise<string[]> {
        const rows: Array<{ channelId: number }> = await this.repo(ctx).query(
            `SELECT w."channelId" FROM season_campaign_workshop w JOIN seller_profile sp ON sp.id = w."sellerProfileId"
              WHERE w."campaignId" = $1 AND w.joined AND sp.status = 'ACTIVE' ORDER BY w."channelId"`,
            [campaignId],
        );
        return rows.map(row => String(row.channelId));
    }

    private async activeWorkshopCount(ctx: RequestContext): Promise<number> {
        const [row] = await this.repo(ctx).query(`SELECT count(*)::int AS count FROM seller_profile WHERE status = 'ACTIVE'`);
        return Number(row?.count ?? 0);
    }

    private view(campaign: SeasonCampaign, decisions: Decision[], activeWorkshops: number, own?: Decision | null) {
        const joined = decisions.filter(item => item.joined).length;
        return {
            id: campaign.id,
            name: campaign.name,
            percent: campaign.percent,
            freeShippingMinimum: campaign.freeShippingMinimum,
            startsAt: campaign.startsAt,
            endsAt: campaign.endsAt,
            startsOn: ecuadorDay(campaign.startsAt),
            // El día de fin es el último completo: la campaña termina al empezar el siguiente.
            endsOn: ecuadorDay(new Date(campaign.endsAt.getTime() - 1)),
            enabled: campaign.enabled,
            status: campaignStatus(campaign),
            joined: own ? own.joined : null,
            decidedAt: own ? own.updatedAt : null,
            joinedCount: joined,
            pendingCount: Math.max(0, activeWorkshops - decisions.length),
            workshops: decisions.map(item => ({ workshop: item.workshop, joined: item.joined, decidedAt: item.updatedAt })),
        };
    }

    /** El superadministrador ve todas; un taller, las que no terminaron, con su decisión. */
    async list(ctx: RequestContext) {
        const superadmin = this.isSuperadmin(ctx);
        const profile = superadmin ? null : await this.ownProfile(ctx);
        const query = this.repo(ctx).createQueryBuilder('c').where('c."deletedAt" IS NULL');
        if (!superadmin) query.andWhere('c."endsAt" > :now AND c.enabled', { now: new Date() });
        const campaigns = await query.orderBy('c."startsAt"', superadmin ? 'DESC' : 'ASC').addOrderBy('c.id', 'DESC').take(100).getMany();
        const decisions = await this.decisions(ctx, campaigns.map(item => Number(item.id)));
        const activeWorkshops = await this.activeWorkshopCount(ctx);
        return campaigns.map(campaign => {
            const own = decisions.filter(item => Number(item.campaignId) === Number(campaign.id));
            if (superadmin) return this.view(campaign, own, activeWorkshops);
            // Un taller no ve qué decidieron los demás.
            const mine = own.find(item => item.channelId === Number(profile!.channel.id)) ?? null;
            return { ...this.view(campaign, own, activeWorkshops, mine), workshops: [] };
        });
    }

    /** Campañas abiertas que el taller del canal activo todavía no decidió, para el aviso del dashboard. */
    async pending(ctx: RequestContext): Promise<string[]> {
        if (this.isSuperadmin(ctx)) return [];
        const profile = await this.sellerProfiles.findByChannel(ctx, ctx.channelId);
        if (!profile || profile.status !== 'ACTIVE') return [];
        const rows: Array<{ name: string }> = await this.repo(ctx).query(
            `SELECT c.name FROM season_campaign c
              WHERE c."deletedAt" IS NULL AND c.enabled AND c."endsAt" > now()
                AND NOT EXISTS (SELECT 1 FROM season_campaign_workshop w WHERE w."campaignId" = c.id AND w."sellerProfileId" = $1)
              ORDER BY c."startsAt" LIMIT 10`,
            [Number(profile.id)],
        );
        return rows.map(row => row.name);
    }

    private async one(ctx: RequestContext, campaign: SeasonCampaign) {
        const decisions = await this.decisions(ctx, [Number(campaign.id)]);
        return this.view(campaign, decisions, await this.activeWorkshopCount(ctx));
    }

    async create(ctx: RequestContext, input: CampaignInput) {
        this.assertSuperadmin(ctx);
        const checked = validateCampaign(input, new Date());
        if ('error' in checked) throw new UserInputError(checked.error);
        const campaign = await this.repo(ctx).save(new SeasonCampaign({ ...checked.value, enabled: true, promotionId: null, shippingPromotionId: null, deletedAt: null }));
        await this.ensurePromotions(ctx, campaign);
        return this.one(ctx, campaign);
    }

    /**
     * Con talleres sumados, el descuento, el monto mínimo y la fecha de inicio quedan fijos: es lo que aceptaron. Para
     * cambiarlos, otra campaña. El nombre y la fecha de fin se pueden cambiar.
     */
    async update(ctx: RequestContext, id: ID, input: CampaignInput) {
        this.assertSuperadmin(ctx);
        const campaign = await this.campaign(ctx, id);
        if (campaignStatus(campaign) === 'ENDED') throw new UserInputError('La campaña ya terminó: crea otra.');
        const checked = validateCampaign(input, new Date());
        if ('error' in checked) throw new UserInputError(checked.error);
        const next = checked.value;
        const joined = (await this.joinedChannelIds(ctx, Number(campaign.id))).length;
        const changesDeal = next.percent !== campaign.percent || next.freeShippingMinimum !== campaign.freeShippingMinimum || next.startsAt.getTime() !== campaign.startsAt.getTime();
        if (joined && changesDeal) {
            throw new UserInputError('Ya hay talleres sumados: el descuento, el monto mínimo y la fecha de inicio no cambian. Crea otra campaña para cambiarlos.');
        }
        Object.assign(campaign, next);
        await this.repo(ctx).save(campaign);
        await this.ensurePromotions(ctx, campaign);
        return this.one(ctx, campaign);
    }

    async setEnabled(ctx: RequestContext, id: ID, enabled: boolean) {
        this.assertSuperadmin(ctx);
        const campaign = await this.campaign(ctx, id);
        campaign.enabled = Boolean(enabled);
        await this.repo(ctx).save(campaign);
        await this.refreshPromotions(ctx, campaign);
        return this.one(ctx, campaign);
    }

    /** Borrado lógico: los pedidos que ya la usaron conservan el descuento. */
    async delete(ctx: RequestContext, id: ID) {
        this.assertSuperadmin(ctx);
        const campaign = await this.campaign(ctx, id);
        campaign.deletedAt = new Date();
        campaign.enabled = false;
        await this.repo(ctx).save(campaign);
        const ids = [campaign.promotionId, campaign.shippingPromotionId].filter((item): item is number => item != null);
        if (ids.length) await this.connection.getRepository(ctx, Promotion).update(ids, { deletedAt: new Date(), enabled: false });
        return true;
    }

    /** El taller del canal activo se suma o deja de participar. Puede cambiar de opinión mientras la campaña no termine. */
    async decide(ctx: RequestContext, id: ID, joined: boolean) {
        const profile = await this.ownProfile(ctx);
        const campaign = await this.campaign(ctx, id);
        if (!campaign.enabled || campaignStatus(campaign) === 'ENDED') throw new UserInputError('Esta campaña ya no recibe talleres.');
        const repo = this.connection.getRepository(ctx, SeasonCampaignWorkshop);
        const existing = await repo.findOne({ where: { campaignId: Number(campaign.id), sellerProfileId: Number(profile.id) } });
        const decidedById = ctx.activeUserId ? await this.administratorId(ctx) : null;
        if (existing) {
            existing.joined = Boolean(joined);
            existing.decidedById = decidedById;
            await repo.save(existing);
        } else {
            await repo.save(new SeasonCampaignWorkshop({ campaignId: Number(campaign.id), sellerProfileId: Number(profile.id), channelId: Number(profile.channel.id), joined: Boolean(joined), decidedById }));
        }
        await this.refreshPromotions(ctx, campaign);
        const decisions = await this.decisions(ctx, [Number(campaign.id)]);
        const mine = decisions.find(item => item.channelId === Number(profile.channel.id)) ?? null;
        return { ...this.view(campaign, decisions, await this.activeWorkshopCount(ctx), mine), workshops: [] };
    }

    private async administratorId(ctx: RequestContext): Promise<number | null> {
        const [row] = await this.repo(ctx).query(`SELECT id FROM administrator WHERE "userId" = $1 AND "deletedAt" IS NULL LIMIT 1`, [ctx.activeUserId]);
        return row ? Number(row.id) : null;
    }

    // ---------- Promociones ----------

    /** Contexto del canal por defecto: las promociones de la campaña se crean ahí. */
    private async defaultContext(ctx: RequestContext) {
        const channel = await this.channels.getDefaultChannel(ctx);
        const copy = ctx.copy();
        (copy as unknown as { _channel: Channel })._channel = channel;
        return copy;
    }

    private discountName(campaign: SeasonCampaign) {
        return `${campaign.name}: ${campaign.percent} % en talleres participantes`;
    }

    private shippingName(campaign: SeasonCampaign) {
        return `${campaign.name}: envío gratis desde ${money(campaign.freeShippingMinimum ?? 0)}`;
    }

    /** Crea o retira las promociones según la campaña tenga descuento o envío gratis, y las pone al día. */
    private async ensurePromotions(ctx: RequestContext, campaign: SeasonCampaign) {
        const defaultCtx = await this.defaultContext(ctx);
        const create = async (name: string, conditions: Array<{ code: string; arguments: Array<{ name: string; value: string }> }>, action: { code: string; arguments: Array<{ name: string; value: string }> }) => {
            const created = await this.promotions.createPromotion(defaultCtx, {
                enabled: false,
                startsAt: campaign.startsAt,
                endsAt: campaign.endsAt,
                conditions,
                actions: [action],
                translations: [{ languageCode: LanguageCode.es, name, description: 'Campaña de temporada (ECOMM-235).' }],
            });
            if (isGraphQlErrorResult(created)) throw new UserInputError(created.message);
            return Number(created.id);
        };
        const retire = async (promotionId: number) => {
            await this.connection.getRepository(ctx, Promotion).update(promotionId, { deletedAt: new Date(), enabled: false });
        };
        if (campaign.percent != null && campaign.promotionId == null) {
            // Vendure exige una condición en una promoción sin código: «monto mínimo 0» siempre se cumple.
            campaign.promotionId = await create(this.discountName(campaign), [ALWAYS], { code: CAMPAIGN_DISCOUNT_ACTION, arguments: [{ name: 'discount', value: String(campaign.percent) }, { name: 'channelIds', value: '[]' }] });
        } else if (campaign.percent == null && campaign.promotionId != null) {
            await retire(campaign.promotionId);
            campaign.promotionId = null;
        }
        if (campaign.freeShippingMinimum != null && campaign.shippingPromotionId == null) {
            campaign.shippingPromotionId = await create(
                this.shippingName(campaign),
                [{ code: 'minimum_order_amount', arguments: [{ name: 'amount', value: String(campaign.freeShippingMinimum) }, { name: 'taxInclusive', value: 'true' }] }],
                { code: CAMPAIGN_SHIPPING_ACTION, arguments: [{ name: 'channelIds', value: '[]' }] },
            );
        } else if (campaign.freeShippingMinimum == null && campaign.shippingPromotionId != null) {
            await retire(campaign.shippingPromotionId);
            campaign.shippingPromotionId = null;
        }
        await this.repo(ctx).save(campaign);
        await this.refreshPromotions(ctx, campaign);
    }

    /**
     * Pone las promociones al día con la campaña y los talleres sumados: estado, fechas, nombre, argumentos y canales.
     * Se escribe directo en las tablas porque un taller que decide no tiene la promoción en su canal todavía.
     */
    private async refreshPromotions(ctx: RequestContext, campaign: SeasonCampaign) {
        const channelIds = await this.joinedChannelIds(ctx, Number(campaign.id));
        const live = campaign.enabled && !campaign.deletedAt;
        // Sin talleres sumados, la promoción queda apagada: no aparece en el carrito con un descuento de cero.
        const enabled = live && channelIds.length > 0;
        const repo = this.connection.getRepository(ctx, Promotion);
        const defaultChannel = await this.channels.getDefaultChannel(ctx);
        const write = async (promotionId: number, name: string, actions: Promotion['actions'], conditions: Promotion['conditions'] | null, channels: string[], priorityScore = 0) => {
            // `priorityScore` se fija aquí porque Vendure solo lo calcula al crear o editar con `PromotionService`.
            await repo.update(promotionId, { enabled, startsAt: campaign.startsAt, endsAt: campaign.endsAt, actions, priorityScore, ...(conditions ? { conditions } : {}) });
            await repo.query(`UPDATE promotion_translation SET name = $1 WHERE "baseId" = $2`, [name, promotionId]);
            const wanted = [String(defaultChannel.id), ...channels];
            await repo.query(`DELETE FROM promotion_channels_channel WHERE "promotionId" = $1 AND NOT ("channelId" = ANY($2::int[]))`, [promotionId, wanted.map(Number)]);
            await repo.query(
                `INSERT INTO promotion_channels_channel ("promotionId", "channelId") SELECT $1, unnest($2::int[]) ON CONFLICT DO NOTHING`,
                [promotionId, wanted.map(Number)],
            );
        };
        const ids = JSON.stringify(channelIds);
        if (campaign.promotionId != null && campaign.percent != null) {
            await write(campaign.promotionId, this.discountName(campaign), [{ code: CAMPAIGN_DISCOUNT_ACTION, args: [{ name: 'discount', value: String(campaign.percent) }, { name: 'channelIds', value: ids }] }], null, channelIds);
        }
        if (campaign.shippingPromotionId != null && campaign.freeShippingMinimum != null) {
            await write(
                campaign.shippingPromotionId, this.shippingName(campaign),
                [{ code: CAMPAIGN_SHIPPING_ACTION, args: [{ name: 'channelIds', value: ids }] }],
                [{ code: 'minimum_order_amount', args: [{ name: 'amount', value: String(campaign.freeShippingMinimum) }, { name: 'taxInclusive', value: 'true' }] }],
                // El envío gratis se reparte al reservar: no se recalcula en el pedido de cada taller.
                [],
                CAMPAIGN_SHIPPING_PRIORITY,
            );
        }
    }

    // ---------- Tienda y reserva ----------

    /** Campañas vigentes con al menos un taller sumado, para la tienda. */
    async activeOffers(ctx: RequestContext) {
        const now = new Date();
        const campaigns = await this.repo(ctx).createQueryBuilder('c')
            .where('c."deletedAt" IS NULL AND c.enabled AND c."startsAt" <= :now AND c."endsAt" > :now', { now })
            .orderBy('c."endsAt"', 'ASC').take(10).getMany();
        const decisions = await this.decisions(ctx, campaigns.map(item => Number(item.id)));
        const active: Array<{ slug: string; channelId: number }> = await this.repo(ctx).query(`SELECT slug, "channelId" FROM seller_profile WHERE status = 'ACTIVE'`);
        const activeChannels = new Set(active.map(row => Number(row.channelId)));
        return campaigns.map(campaign => ({
            id: campaign.id, name: campaign.name, percent: campaign.percent, freeShippingMinimum: campaign.freeShippingMinimum, startsAt: campaign.startsAt, endsAt: campaign.endsAt,
            workshops: decisions.filter(item => Number(item.campaignId) === Number(campaign.id) && item.joined && activeChannels.has(Number(item.channelId))).map(item => ({ slug: item.slug, name: item.workshop })),
        })).filter(item => item.workshops.length > 0);
    }

    /**
     * Talleres (ids de canal) con el envío gratis de una campaña en el carrito: los que tiene la acción de la promoción
     * que descontó el envío. Vacío si ninguna campaña lo descontó.
     */
    async freeShippingChannels(ctx: RequestContext, order: Order): Promise<Set<string>> {
        const ids = new Set<number>();
        for (const line of order.shippingLines ?? []) {
            for (const adjustment of line.adjustments ?? []) {
                const match = /^PROMOTION:(\d+)$/.exec(adjustment.adjustmentSource ?? '');
                if (match && adjustment.amount < 0) ids.add(Number(match[1]));
            }
        }
        if (!ids.size) return new Set();
        const rows: Array<{ actions: string }> = await this.repo(ctx).query(`SELECT actions FROM promotion WHERE id = ANY($1::int[])`, [[...ids]]);
        const channels = new Set<string>();
        for (const row of rows) {
            const actions = JSON.parse(row.actions || '[]') as Array<{ code: string; args: Array<{ name: string; value: string }> }>;
            for (const action of actions.filter(item => item.code === CAMPAIGN_SHIPPING_ACTION)) {
                for (const id of parseChannelIds(action.args.find(arg => arg.name === 'channelIds')?.value)) channels.add(id);
            }
        }
        return channels;
    }
}
