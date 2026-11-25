import { Injectable } from '@nestjs/common';
import { ActiveOrderService, ForbiddenError, ID, isGraphQlErrorResult, Order, OrderService, Permission, RequestContext, ShippingMethod, TransactionalConnection, UserInputError } from '@vendure/core';
import { IsNull } from 'typeorm';
import { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { ShippingCarrier } from '../entities/shipping-carrier.entity';
import { WarehouseShippingSettings } from '../entities/warehouse-shipping-settings.entity';
import { CommunityShipmentService } from './community-shipment.service';
import { apportionByWeight, linesWeight, shippingCost, shippingZone, usesCommunityShipping, validRates, ZONE_LABELS, type CarrierRate, type ShippingZone } from '../shipping-rules';

export const MARKETPLACE_SHIPPING_CODE = 'envio-por-taller';

/**
 * Elecciones guardadas en el pedido (`Order.customFields.marketplaceShipping`, interno). Al reservar se congela el
 * costo (`locked`): después, ni un cambio de tarifas o de envío comunitario de un taller ni un recálculo de Vendure
 * cambian lo que ya se repartió entre los pedidos de cada taller.
 */
export type LockedShipping = { total: number; shares: Record<string, number>; consolidatorChannelId: string | null; community: boolean; carriers: Record<string, string> };
export type ShippingChoices = { community: boolean; choices: Array<{ channelId: string; carrierId: string }>; locked?: LockedShipping | null };

export type CarrierInput = {
    id?: ID | null; name: string; service?: string | null; phone?: string | null; email?: string | null; website?: string | null;
    trackingUrl?: string | null; notes?: string | null; active?: boolean | null; rates: unknown;
};
export type SettingsInput = { originProvince: string; originCanton: string; defaultPairWeightKg: number; communityShipping: boolean };

type Workshop = { channelId: string; name: string; slug: string; communityShipping: boolean };
type Option = { carrierId: string; name: string; service: string; days: string; price: number; consolidatorChannelId: string; consolidator: string };
export type ShippingQuote = {
    mode: 'PER_WORKSHOP' | 'COMMUNITY';
    destination: { province: string; city: string } | null;
    groups: Array<{ channelId: string; workshop: string; communityShipping: boolean; weightKg: number; zone: ShippingZone | null; zoneLabel: string; options: Option[] }>;
    community: { weightKg: number; options: Option[] } | null;
    selected: ShippingChoices | null;
};
export type ShippingBreakdown = { total: number; shares: Map<string, number>; consolidatorChannelId: string | null; community: boolean; carriers: Map<string, string> };

const DEFAULT_SETTINGS = { originProvince: 'Tungurahua', originCanton: 'Cevallos', defaultPairWeightKg: 1 };
const text = (value: string | null | undefined, max: number) => (value ?? '').trim().slice(0, max);

/**
 * ECOMM-118: envíos por almacén. Transportistas y tarifas de cada almacén (o de la lista base), cotización del carrito
 * por taller o comunitaria, y el reparto del costo entre los pedidos de cada taller. Es la autoridad del costo: el
 * método «Envío por taller» y la división del pedido usan `breakdown`.
 */
@Injectable()
export class MarketplaceShippingService {
    constructor(private connection: TransactionalConnection, private orders: OrderService, private activeOrders: ActiveOrderService, private community: CommunityShipmentService) {}

    // ----- Administración (dashboard) -----

    /** Almacén del canal activo, o `null` si es el canal del marketplace (lista base, solo superadministrador). */
    private async scope(ctx: RequestContext, write: boolean): Promise<{ channelId: number | null; profile: SellerProfile | null }> {
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } } });
        if (profile) return { channelId: Number(ctx.channelId), profile };
        if (ctx.channel.code !== '__default_channel__') throw new ForbiddenError();
        if (write && !ctx.userHasPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        return { channelId: null, profile: null };
    }

    async settingsFor(ctx: RequestContext, channelId: ID) {
        const row = await this.connection.getRepository(ctx, WarehouseShippingSettings).findOne({ where: { channelId: Number(channelId) } });
        return row ? { originProvince: row.originProvince, originCanton: row.originCanton, defaultPairWeightKg: row.defaultPairWeightKg } : DEFAULT_SETTINGS;
    }

    private baseCarriers(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ShippingCarrier).find({ where: { channelId: IsNull() }, order: { position: 'ASC', id: 'ASC' } });
    }

    async overview(ctx: RequestContext) {
        const { channelId, profile } = await this.scope(ctx, false);
        const base = await this.baseCarriers(ctx);
        if (channelId == null) return { isBase: true, settings: null, carriers: base, baseCarriers: base };
        const carriers = await this.connection.getRepository(ctx, ShippingCarrier).find({ where: { channelId }, order: { position: 'ASC', id: 'ASC' } });
        return { isBase: false, settings: { ...(await this.settingsFor(ctx, channelId)), communityShipping: profile!.allowsCombinedShipping }, carriers, baseCarriers: base };
    }

    async saveSettings(ctx: RequestContext, input: SettingsInput) {
        const { channelId, profile } = await this.scope(ctx, true);
        if (channelId == null || !profile) throw new UserInputError('Los ajustes de envío son de cada almacén.');
        const province = text(input.originProvince, 60), canton = text(input.originCanton, 60);
        if (!province || !canton) throw new UserInputError('Indica la provincia y el cantón desde donde envías.');
        if (!Number.isFinite(input.defaultPairWeightKg) || input.defaultPairWeightKg <= 0 || input.defaultPairWeightKg > 20) throw new UserInputError('El peso por par debe estar entre 0 y 20 kg.');
        const repo = this.connection.getRepository(ctx, WarehouseShippingSettings);
        const row = (await repo.findOne({ where: { channelId } })) ?? new WarehouseShippingSettings({ channelId });
        Object.assign(row, { originProvince: province, originCanton: canton, defaultPairWeightKg: input.defaultPairWeightKg });
        await repo.save(row);
        profile.allowsCombinedShipping = input.communityShipping;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        return this.overview(ctx);
    }

    async saveCarrier(ctx: RequestContext, input: CarrierInput) {
        const { channelId } = await this.scope(ctx, true);
        const name = text(input.name, 100);
        if (!name) throw new UserInputError('Escribe el nombre del transportista.');
        let rates: CarrierRate[];
        try { rates = validRates(input.rates); } catch (error) { throw new UserInputError((error as Error).message); }
        if (!rates.length) throw new UserInputError('Agrega la tarifa de al menos una zona.');
        const website = text(input.website, 255), trackingUrl = text(input.trackingUrl, 255);
        for (const url of [website, trackingUrl]) if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new UserInputError('Los enlaces deben empezar con https://.');
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const carrier = input.id ? await repo.findOne({ where: { id: Number(input.id) } }) : new ShippingCarrier({ channelId, position: await repo.count({ where: { channelId: channelId ?? IsNull() } }) });
        if (!carrier || carrier.channelId !== channelId) throw new ForbiddenError();
        Object.assign(carrier, {
            name, service: text(input.service, 120), phone: text(input.phone, 30), email: text(input.email, 120), website, trackingUrl,
            notes: text(input.notes, 2000), active: input.active ?? true, rates,
        });
        return repo.save(carrier);
    }

    async deleteCarrier(ctx: RequestContext, id: ID) {
        const { channelId } = await this.scope(ctx, true);
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const carrier = await repo.findOne({ where: { id: Number(id) } });
        if (!carrier || carrier.channelId !== channelId) throw new ForbiddenError();
        await repo.remove(carrier);
        return true;
    }

    /** Copia un transportista de la lista base al almacén, para ajustar sus datos y precios. */
    async importBaseCarrier(ctx: RequestContext, baseCarrierId: ID) {
        const { channelId } = await this.scope(ctx, true);
        if (channelId == null) throw new UserInputError('La lista base ya contiene este transportista.');
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const base = await repo.findOne({ where: { id: Number(baseCarrierId), channelId: IsNull() } });
        if (!base) throw new UserInputError('El transportista no está en la lista base.');
        if (await repo.count({ where: { channelId, baseCarrierId: Number(base.id) } })) throw new UserInputError(`${base.name} ya está en tu lista.`);
        return repo.save(new ShippingCarrier({
            channelId, baseCarrierId: Number(base.id), name: base.name, service: base.service, website: base.website, notes: base.notes,
            rates: base.rates, active: true, position: await repo.count({ where: { channelId } }),
        }));
    }

    // ----- Checkout -----

    private async carriersFor(ctx: RequestContext, channelId: string, base: ShippingCarrier[]) {
        const own = await this.connection.getRepository(ctx, ShippingCarrier).find({ where: { channelId: Number(channelId), active: true }, order: { position: 'ASC', id: 'ASC' } });
        // Un almacén sin transportistas propios envía con la lista base.
        return own.length ? own : base.filter(carrier => carrier.active);
    }

    private async workshops(ctx: RequestContext, channelIds: string[]): Promise<Map<string, Workshop>> {
        if (!channelIds.length) return new Map();
        const rows: Array<{ channelId: number; name: string; slug: string; community: boolean }> = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT "channelId", "businessName" AS name, slug, "allowsCombinedShipping" AS community FROM seller_profile WHERE "channelId" = ANY($1::int[])`, [channelIds.map(Number)]);
        return new Map(rows.map(row => [String(row.channelId), { channelId: String(row.channelId), name: row.name, slug: row.slug, communityShipping: row.community }]));
    }

    /**
     * Pares de cada taller del pedido, con el peso por par de su producto. Usa las líneas en memoria: Vendure recalcula
     * el envío antes de guardar algunos cambios de cantidad. De la base solo se lee el peso de cada producto.
     */
    private async groups(ctx: RequestContext, order: Order) {
        const source = order.lines ? order : await this.orders.findOne(ctx, order.id, ['lines']);
        const lines = (source?.lines ?? []).filter(line => line.quantity > 0);
        const variantIds = [...new Set(lines.map(line => Number(line.productVariantId)))];
        const weights: Array<{ id: number; weight: number | null }> = variantIds.length ? await this.connection.getRepository(ctx, Order).query(
            `SELECT v.id, p."customFieldsPesoparkg" AS weight FROM product_variant v JOIN product p ON p.id = v."productId" WHERE v.id = ANY($1::int[])`, [variantIds]) : [];
        const weightOf = new Map(weights.map(row => [row.id, row.weight]));
        const groups = new Map<string, Array<{ quantity: number; pairWeightKg: number | null }>>();
        for (const line of lines) {
            if (line.sellerChannelId == null) throw new UserInputError('El carrito contiene calzado sin almacén.');
            const key = String(line.sellerChannelId);
            groups.set(key, [...(groups.get(key) ?? []), { quantity: line.quantity, pairWeightKg: weightOf.get(Number(line.productVariantId)) ?? null }]);
        }
        return groups;
    }

    async quote(ctx: RequestContext, order: Order): Promise<ShippingQuote> {
        const lineGroups = await this.groups(ctx, order);
        const workshops = await this.workshops(ctx, [...lineGroups.keys()]);
        const base = await this.baseCarriers(ctx);
        const address = order.shippingAddress;
        const destination = address?.province || address?.city ? { province: address.province ?? '', city: address.city ?? '' } : null;
        const groups: ShippingQuote['groups'] = [];
        const communityOptions: Option[] = [];
        let totalWeight = 0;
        const community = usesCommunityShipping([...workshops.values()]) && workshops.size === lineGroups.size;
        for (const [channelId, lines] of lineGroups) {
            const workshop = workshops.get(channelId);
            const settings = await this.settingsFor(ctx, channelId);
            const weightKg = linesWeight(lines, settings.defaultPairWeightKg);
            totalWeight += weightKg;
            const zone = destination ? shippingZone({ province: settings.originProvince, canton: settings.originCanton }, destination) : null;
            const carriers = await this.carriersFor(ctx, channelId, base);
            const options = (zone ? carriers : []).flatMap(carrier => {
                const price = shippingCost(carrier.rates, zone!, weightKg);
                const days = carrier.rates.find(rate => rate.zone === zone)?.days ?? '';
                return price == null ? [] : [{ carrierId: String(carrier.id), name: carrier.name, service: carrier.service, days, price, consolidatorChannelId: channelId, consolidator: workshop?.name ?? '' }];
            });
            groups.push({ channelId, workshop: workshop?.name ?? '', communityShipping: Boolean(workshop?.communityShipping), weightKg, zone, zoneLabel: zone ? ZONE_LABELS[zone] : '', options });
        }
        if (community && destination) {
            // Un solo envío con el peso total: lo consolida el taller dueño del transportista elegido.
            totalWeight = Math.round(totalWeight * 1000) / 1000;
            // Un mismo transportista (por ejemplo, de la lista base) se ofrece una vez: lo consolida el taller con más peso.
            for (const group of [...groups].sort((a, b) => b.weightKg - a.weightKg)) {
                const settings = await this.settingsFor(ctx, group.channelId);
                const zone = shippingZone({ province: settings.originProvince, canton: settings.originCanton }, destination);
                for (const carrier of await this.carriersFor(ctx, group.channelId, base)) {
                    const price = shippingCost(carrier.rates, zone, totalWeight);
                    if (price == null || communityOptions.some(option => option.carrierId === String(carrier.id))) continue;
                    communityOptions.push({ carrierId: String(carrier.id), name: carrier.name, service: carrier.service, days: carrier.rates.find(rate => rate.zone === zone)?.days ?? '', price, consolidatorChannelId: group.channelId, consolidator: group.workshop });
                }
            }
        }
        return {
            mode: community ? 'COMMUNITY' : 'PER_WORKSHOP', destination, groups,
            community: community ? { weightKg: totalWeight, options: communityOptions } : null,
            selected: this.readChoices(order),
        };
    }

    readChoices(order: Order): ShippingChoices | null {
        const raw = (order.customFields as { marketplaceShipping?: string | null } | undefined)?.marketplaceShipping;
        if (!raw) return null;
        try {
            const value = JSON.parse(raw) as ShippingChoices;
            return value && Array.isArray(value.choices) ? {
                community: Boolean(value.community),
                choices: value.choices.map(choice => ({ channelId: String(choice.channelId), carrierId: String(choice.carrierId) })),
                locked: value.locked && typeof value.locked.total === 'number' ? value.locked : null,
            } : null;
        } catch { return null; }
    }

    /**
     * Costo total del envío y la parte de cada taller, según las elecciones. Lanza un error si faltan o ya no valen
     * (cambió el carrito, la dirección o las tarifas).
     */
    async breakdown(ctx: RequestContext, order: Order, choices = this.readChoices(order)): Promise<ShippingBreakdown> {
        if (!choices) throw new UserInputError('Elige el envío de tu pedido.');
        if (choices.locked && order.state !== 'AddingItems') {
            const locked = choices.locked;
            return { total: locked.total, shares: new Map(Object.entries(locked.shares)), consolidatorChannelId: locked.consolidatorChannelId, community: locked.community, carriers: new Map(Object.entries(locked.carriers)) };
        }
        const quote = await this.quote(ctx, order);
        if (!quote.destination) throw new UserInputError('Agrega la dirección de envío antes de elegir el envío.');
        if (quote.mode === 'COMMUNITY') {
            const choice = choices.community && choices.choices.length === 1 ? choices.choices[0] : null;
            const option = choice && quote.community!.options.find(item => item.carrierId === choice.carrierId && item.consolidatorChannelId === choice.channelId);
            if (!option) throw new UserInputError('Elige el transportista del envío comunitario.');
            const shares = apportionByWeight(option.price, quote.groups.map(group => ({ key: group.channelId, weightKg: group.weightKg })), option.consolidatorChannelId);
            return { total: option.price, shares, consolidatorChannelId: option.consolidatorChannelId, community: true, carriers: new Map(quote.groups.map(group => [group.channelId, option.carrierId])) };
        }
        if (choices.community) throw new UserInputError('Los talleres de tu carrito no tienen envío comunitario: elige el envío de cada taller.');
        const shares = new Map<string, number>(), carriers = new Map<string, string>();
        for (const group of quote.groups) {
            const choice = choices.choices.find(item => item.channelId === group.channelId);
            const option = choice && group.options.find(item => item.carrierId === choice.carrierId);
            if (!option) throw new UserInputError(`Elige el envío de ${group.workshop || 'cada taller'}.`);
            shares.set(group.channelId, option.price);
            carriers.set(group.channelId, option.carrierId);
        }
        return { total: [...shares.values()].reduce((sum, amount) => sum + amount, 0), shares, consolidatorChannelId: null, community: false, carriers };
    }

    async isComplete(ctx: RequestContext, order: Order) {
        try { await this.breakdown(ctx, order); return true; } catch { return false; }
    }

    private async methodId(ctx: RequestContext) {
        const method = await this.connection.getRepository(ctx, ShippingMethod).findOne({ where: { code: MARKETPLACE_SHIPPING_CODE, deletedAt: IsNull() } });
        if (!method) throw new UserInputError('El envío por taller no está configurado.');
        return method.id;
    }

    async activeQuote(ctx: RequestContext) {
        const order = await this.activeOrders.getActiveOrder(ctx, undefined);
        return order ? this.quote(ctx, order) : null;
    }

    /** Guarda las elecciones del comprador (validadas) y asigna el método «Envío por taller» al pedido activo. */
    async choose(ctx: RequestContext, input: ShippingChoices) {
        const order = await this.activeOrders.getActiveOrder(ctx, undefined);
        if (!order) throw new UserInputError('No hay un carrito activo.');
        if (order.state !== 'AddingItems') throw new UserInputError('Tu pedido ya está reservado: el envío ya no se puede cambiar.');
        const choices: ShippingChoices = {
            community: Boolean(input.community),
            choices: (input.choices ?? []).slice(0, 50).map(choice => ({ channelId: String(choice.channelId), carrierId: String(choice.carrierId) })),
        };
        await this.breakdown(ctx, order, choices);
        await this.connection.getRepository(ctx, Order).update(order.id, { customFields: { marketplaceShipping: JSON.stringify(choices) } } as never);
        (order.customFields as Record<string, unknown>).marketplaceShipping = JSON.stringify(choices);
        const result = await this.orders.setShippingMethod(ctx, order.id, [await this.methodId(ctx)]);
        if (isGraphQlErrorResult(result)) throw new UserInputError(result.message);
        return this.quote(ctx, result);
    }

    /**
     * Parte del envío de cada pedido de taller, al dividir el pedido; `null` si no usa «Envío por taller» (pedidos
     * anteriores). Congela el resultado en el pedido.
     */
    async sellerShares(ctx: RequestContext, aggregate: Order) {
        const methodId = await this.methodId(ctx).catch(() => null);
        if (!methodId || !aggregate.shippingLines.some(line => String(line.shippingMethodId) === String(methodId))) return null;
        const choices = this.readChoices(aggregate);
        const breakdown = await this.breakdown(ctx, aggregate, choices ? { ...choices, locked: null } : null);
        const locked: LockedShipping = {
            total: breakdown.total, shares: Object.fromEntries(breakdown.shares), consolidatorChannelId: breakdown.consolidatorChannelId,
            community: breakdown.community, carriers: Object.fromEntries(breakdown.carriers),
        };
        const value = JSON.stringify({ ...choices, locked });
        await this.connection.getRepository(ctx, Order).update(aggregate.id, { customFields: { marketplaceShipping: value } } as never);
        (aggregate.customFields as Record<string, unknown>).marketplaceShipping = value;
        if (breakdown.community && breakdown.consolidatorChannelId) await this.registerCommunityShipment(ctx, aggregate, breakdown);
        return breakdown;
    }

    /** Envío comunitario: queda registrado para que los talleres lo coordinen en «Notificaciones». */
    private async registerCommunityShipment(ctx: RequestContext, aggregate: Order, breakdown: ShippingBreakdown) {
        const quote = await this.quote(ctx, aggregate);
        const carrierId = breakdown.carriers.get(breakdown.consolidatorChannelId!);
        const carrier = carrierId ? await this.connection.getRepository(ctx, ShippingCarrier).findOne({ where: { id: Number(carrierId) } }) : null;
        const address = aggregate.shippingAddress;
        await this.community.create(ctx, {
            aggregateOrderId: aggregate.id, orderCode: aggregate.code, consolidatorChannelId: breakdown.consolidatorChannelId!,
            carrier: { name: carrier?.name ?? 'Transportista', phone: carrier?.phone ?? '', trackingUrl: carrier?.trackingUrl ?? '' },
            destination: [address?.city, address?.province].filter(Boolean).join(', '),
            totalWeightKg: quote.community?.weightKg ?? quote.groups.reduce((sum, group) => sum + group.weightKg, 0),
            cost: breakdown.total,
            participants: quote.groups.map(group => ({ channelId: group.channelId, workshop: group.workshop, weightKg: group.weightKg, share: breakdown.shares.get(group.channelId) ?? 0, handedOver: false })),
        });
    }
}
