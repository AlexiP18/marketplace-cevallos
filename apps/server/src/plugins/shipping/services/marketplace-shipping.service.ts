import { Injectable } from '@nestjs/common';
import { ActiveOrderService, Asset, AssetType, ForbiddenError, ID, isGraphQlErrorResult, Order, OrderService, Permission, RequestContext, ShippingMethod, TransactionalConnection, UserInputError } from '@vendure/core';
import { In, IsNull } from 'typeorm';
import { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { ShippingCarrier } from '../entities/shipping-carrier.entity';
import { WarehouseShippingSettings } from '../entities/warehouse-shipping-settings.entity';
import { CommunityShipmentService } from './community-shipment.service';
import { apportionEqually, coverageMatch, isCarrierKind, linesWeight, ORIGIN_PROVINCE, PROVINCE_LABELS, shippingCost, shippingZone, TUNGURAHUA_CANTONS, tungurahuaCanton, communityChannelIds, validCarrierContacts, validCoverage, validRates, ZONE_LABELS, type CarrierKind, type CarrierRate, type CoverageArea, type ShippingZone } from '../shipping-rules';
import { cantonsOf } from '../ecuador-places';

export const MARKETPLACE_SHIPPING_CODE = 'envio-por-taller';

/**
 * Elecciones guardadas en el pedido (`Order.customFields.marketplaceShipping`, interno). Al reservar se congela el
 * costo (`locked`): después, ni un cambio de tarifas o de envío comunitario de un taller ni un recálculo de Vendure
 * cambian lo que ya se repartió entre los pedidos de cada taller.
 */
/** ECOMM-156: `communityChannels`, los talleres del envío comunitario; sin él (pedidos anteriores), todos si `community`. */
export type LockedShipping = { total: number; shares: Record<string, number>; consolidatorChannelId: string | null; community: boolean; carriers: Record<string, string>; communityChannels?: string[] };
export type ShippingChoices = { community: boolean; choices: Array<{ channelId: string; carrierId: string }>; locked?: LockedShipping | null };

export type CarrierInput = {
    id?: ID | null; name: string; kind?: string | null; service?: string | null; phone?: string | null; mobilePhone?: string | null; whatsapp?: string | null; email?: string | null; website?: string | null;
    trackingUrl?: string | null; notes?: string | null; active?: boolean | null; logoAssetId?: ID | null; rates: unknown;
};
export type SettingsInput = { originProvince?: string | null; originCanton: string; defaultPairWeightKg?: number | null; communityShipping?: boolean | null };

/** Transportista como lo ve un almacén: el de la lista base con su preferencia (ECOMM-138). */
export type EffectiveCarrier = ShippingCarrier & { offered: boolean; customRates: boolean; coverage: Array<CoverageArea & { provinceLabel: string }> };

/** ECOMM-150: cobertura con el nombre de la provincia, para el dashboard. */
const labeled = (coverage: CoverageArea[] | null | undefined) => (coverage ?? []).map(area => ({ ...area, provinceLabel: PROVINCE_LABELS[area.province] ?? area.province }));

type Workshop = { channelId: string; name: string; slug: string; communityShipping: boolean };
type Option = {
    carrierId: string; name: string; service: string; days: string; price: number; kind: CarrierKind; logo: Asset | null;
    /** Envío comunitario: nulo, porque lo consolida el almacén de turno al reservar (ECOMM-138). */
    consolidatorChannelId: string | null; consolidator: string | null;
};
/**
 * ECOMM-156: `MIXED` agrupa en el envío comunitario a los talleres que lo tienen activado (dos o más) y deja a los
 * demás con su envío por separado; `inCommunity` dice en qué parte va cada taller.
 */
export type ShippingQuote = {
    mode: 'PER_WORKSHOP' | 'COMMUNITY' | 'MIXED';
    destination: { province: string; city: string } | null;
    groups: Array<{ channelId: string; workshop: string; communityShipping: boolean; inCommunity: boolean; weightKg: number; zone: ShippingZone | null; zoneLabel: string; options: Option[] }>;
    community: { weightKg: number; channelIds: string[]; options: Option[] } | null;
    selected: ShippingChoices | null;
};
export type ShippingBreakdown = {
    total: number; shares: Map<string, number>; consolidatorChannelId: string | null; community: boolean; carriers: Map<string, string>;
    /** ECOMM-156: talleres del envío comunitario y su costo (parte del total). */
    communityChannels: string[]; communityTotal: number;
};

const DEFAULT_SETTINGS = { originProvince: ORIGIN_PROVINCE, originCanton: 'Cevallos', defaultPairWeightKg: 1 };
/** Origen del envío comunitario: lo despacha un almacén de turno de Cevallos. */
const COMMUNITY_ORIGIN = { province: ORIGIN_PROVINCE, canton: 'Cevallos' };
const SELLER_ONLY = 'Solo el superadministrador agrega transportistas y edita sus datos y tarifas. Tu almacén elige cuáles ofrece y el costo de su entrega propia.';
const text = (value: string | null | undefined, max: number) => (value ?? '').trim().slice(0, max);
/** ECOMM-198: si un almacén sin preferencia ofrece el transportista. Las cooperativas de bus se habilitan una a una. */
export const defaultOffered = (kind: string) => kind !== 'BUS';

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
        // ECOMM-138: el origen siempre es Tungurahua; el cantón, el elegido (Cevallos si no es de la provincia).
        return row ? { originProvince: ORIGIN_PROVINCE, originCanton: tungurahuaCanton(row.originCanton) ?? 'Cevallos', defaultPairWeightKg: row.defaultPairWeightKg } : DEFAULT_SETTINGS;
    }

    private baseCarriers(ctx: RequestContext) {
        return this.connection.getRepository(ctx, ShippingCarrier).find({ where: { channelId: IsNull() }, relations: { logo: true }, order: { position: 'ASC', id: 'ASC' } });
    }

    /**
     * ECOMM-138: transportistas activos de la lista base con la preferencia del almacén: si los ofrece y, en la entrega
     * propia, sus tarifas. Las filas del almacén sin transportista base (anteriores) no cuentan.
     * ECOMM-198: sin preferencia, una cooperativa de bus queda apagada (el almacén la habilita); el resto se ofrece.
     */
    private effective(base: ShippingCarrier[], own: ShippingCarrier[]): EffectiveCarrier[] {
        return base.filter(carrier => carrier.active).map(carrier => {
            const preference = own.find(row => row.baseCarrierId != null && String(row.baseCarrierId) === String(carrier.id));
            const custom = carrier.kind === 'OWN_DELIVERY' && !!preference?.rates?.length;
            return Object.assign(Object.create(Object.getPrototypeOf(carrier)), carrier, {
                offered: preference ? preference.active : defaultOffered(carrier.kind), customRates: custom, rates: custom ? preference!.rates : carrier.rates,
                coverage: carrier.kind === 'OWN_DELIVERY' ? labeled(preference?.coverage) : [],
            });
        });
    }

    private preferences(ctx: RequestContext, channelId: number) {
        return this.connection.getRepository(ctx, ShippingCarrier).find({ where: { channelId } });
    }

    async overview(ctx: RequestContext) {
        const { channelId, profile } = await this.scope(ctx, false);
        const base = await this.baseCarriers(ctx);
        const cantons = [...TUNGURAHUA_CANTONS];
        if (channelId == null) return { isBase: true, settings: null, carriers: base.map(carrier => Object.assign(carrier, { offered: carrier.active, customRates: false })), baseCarriers: base, cantons };
        const carriers = this.effective(base, await this.preferences(ctx, channelId));
        // ECOMM-146: la lista base también lleva `offered` y `customRates` (no nulos en GraphQL); antes la vista del almacén
        // fallaba con «Cannot return null for non-nullable field ShippingCarrier.offered».
        const baseCarriers = base.map(carrier => Object.assign(Object.create(Object.getPrototypeOf(carrier)), carrier, { offered: carrier.active, customRates: false }));
        return { isBase: false, settings: { ...(await this.settingsFor(ctx, channelId)), communityShipping: profile!.allowsCombinedShipping }, carriers, baseCarriers, cantons };
    }

    private async ownWarehouse(ctx: RequestContext) {
        const { channelId, profile } = await this.scope(ctx, true);
        if (channelId == null || !profile) throw new UserInputError('Los ajustes de envío son de cada almacén.');
        return { channelId, profile };
    }

    async saveSettings(ctx: RequestContext, input: SettingsInput) {
        const { channelId, profile } = await this.ownWarehouse(ctx);
        const canton = tungurahuaCanton(input.originCanton);
        if (!canton) throw new UserInputError('Elige el cantón de Tungurahua desde donde envías.');
        // Entre 0,1 y 44 libras (0,045 y 20 kg); el dashboard lo escribe en libras con dos decimales.
        // ECOMM-198: «Envías desde» guarda solo el cantón; sin peso se conserva el guardado (o el de por defecto).
        const weight = input.defaultPairWeightKg;
        if (weight != null && (!Number.isFinite(weight) || weight < 0.045 || weight > 20)) throw new UserInputError('El peso por par debe estar entre 0,10 y 44 libras.');
        const repo = this.connection.getRepository(ctx, WarehouseShippingSettings);
        const row = (await repo.findOne({ where: { channelId } })) ?? new WarehouseShippingSettings({ channelId, defaultPairWeightKg: DEFAULT_SETTINGS.defaultPairWeightKg });
        Object.assign(row, { originProvince: ORIGIN_PROVINCE, originCanton: canton, ...(weight != null ? { defaultPairWeightKg: weight } : {}) });
        await repo.save(row);
        if (typeof input.communityShipping === 'boolean') {
            profile.allowsCombinedShipping = input.communityShipping;
            await this.connection.getRepository(ctx, SellerProfile).save(profile);
        }
        return this.overview(ctx);
    }

    /** ECOMM-138: interruptor «Envío comunitario» de la cabecera de Envíos. */
    async setCommunityShipping(ctx: RequestContext, enabled: boolean) {
        const { profile } = await this.ownWarehouse(ctx);
        profile.allowsCombinedShipping = enabled;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        return this.overview(ctx);
    }

    /** Lista base: solo el superadministrador agrega y edita transportistas, con su tipo, logo y tarifas (ECOMM-138). */
    async saveCarrier(ctx: RequestContext, input: CarrierInput) {
        const { channelId } = await this.scope(ctx, true);
        if (channelId != null) throw new UserInputError(SELLER_ONLY);
        const name = text(input.name, 100);
        if (!name) throw new UserInputError('Escribe el nombre del transportista.');
        const kind = input.kind ?? 'COURIER';
        if (!isCarrierKind(kind)) throw new UserInputError('Elige si es una operadora de courier, una cooperativa de bus o la entrega propia del taller.');
        let rates: CarrierRate[];
        try { rates = validRates(input.rates); } catch (error) { throw new UserInputError((error as Error).message); }
        if (!rates.length) throw new UserInputError('Agrega la tarifa de al menos una zona.');
        // ECOMM-203: una operadora de courier necesita su servicio y el teléfono fijo o el celular, con formato de Ecuador.
        const service = text(input.service, 120);
        if (kind === 'COURIER' && !service) throw new UserInputError('Elige el servicio de la operadora.');
        const contacts = validCarrierContacts({ phone: input.phone ?? '', mobilePhone: input.mobilePhone ?? '', whatsapp: input.whatsapp ?? '' }, kind);
        if (!contacts.value) throw new UserInputError(contacts.error!);
        const website = text(input.website, 255), trackingUrl = text(input.trackingUrl, 255);
        for (const url of [website, trackingUrl]) if (url && !/^https:\/\/[^\s]+$/.test(url)) throw new UserInputError('Los enlaces deben empezar con https://.');
        let logoId: number | null = null;
        if (input.logoAssetId) {
            const asset = await this.connection.getRepository(ctx, Asset).findOne({ where: { id: input.logoAssetId } });
            if (!asset || asset.type !== AssetType.IMAGE) throw new UserInputError('Elige una imagen para el logo.');
            logoId = Number(asset.id);
        }
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const carrier = input.id ? await repo.findOne({ where: { id: Number(input.id) } }) : new ShippingCarrier({ channelId: null, position: await repo.count({ where: { channelId: IsNull() } }) });
        if (!carrier || carrier.channelId != null) throw new ForbiddenError();
        Object.assign(carrier, {
            name, kind, service, ...contacts.value, email: text(input.email, 120), website, trackingUrl,
            notes: text(input.notes, 2000), active: input.active ?? true, rates, logoId, logo: logoId ? { id: logoId } : null,
        });
        const saved = await repo.save(carrier);
        // Las preferencias de los almacenes conservan el tipo de su transportista base.
        await repo.update({ baseCarrierId: Number(saved.id) }, { kind });
        return repo.findOneOrFail({ where: { id: saved.id }, relations: { logo: true } });
    }

    async deleteCarrier(ctx: RequestContext, id: ID) {
        const { channelId } = await this.scope(ctx, true);
        if (channelId != null) throw new UserInputError(SELLER_ONLY);
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const carrier = await repo.findOne({ where: { id: Number(id) } });
        if (!carrier || carrier.channelId != null) throw new ForbiddenError();
        await repo.delete({ baseCarrierId: Number(carrier.id) });
        await repo.remove(carrier);
        return true;
    }

    /** Preferencia del almacén sobre un transportista base; la crea si no existe. */
    private async preferenceFor(ctx: RequestContext, channelId: number, carrierId: ID) {
        const repo = this.connection.getRepository(ctx, ShippingCarrier);
        const base = await repo.findOne({ where: { id: Number(carrierId), channelId: IsNull() } });
        if (!base || !base.active) throw new UserInputError('El transportista no está en la lista del marketplace.');
        const existing = await repo.findOne({ where: { channelId, baseCarrierId: Number(base.id) } });
        return { base, row: existing ?? new ShippingCarrier({ channelId, baseCarrierId: Number(base.id), kind: base.kind, name: base.name, service: base.service, active: true, rates: [], position: base.position }) };
    }

    /** ECOMM-138: el almacén elige qué transportistas de la lista ofrece en el checkout. */
    async setCarrierOffered(ctx: RequestContext, carrierId: ID, offered: boolean) {
        const { channelId } = await this.ownWarehouse(ctx);
        const { row } = await this.preferenceFor(ctx, channelId, carrierId);
        row.active = offered;
        await this.connection.getRepository(ctx, ShippingCarrier).save(row);
        return this.overview(ctx);
    }

    /** ECOMM-138: el almacén solo edita el costo de su entrega propia. Sin tarifas, vuelve a las de la lista. */
    async saveOwnDeliveryRates(ctx: RequestContext, carrierId: ID, input: unknown) {
        const { channelId } = await this.ownWarehouse(ctx);
        const { base, row } = await this.preferenceFor(ctx, channelId, carrierId);
        if (base.kind !== 'OWN_DELIVERY') throw new UserInputError(SELLER_ONLY);
        try { row.rates = validRates(input); } catch (error) { throw new UserInputError((error as Error).message); }
        await this.connection.getRepository(ctx, ShippingCarrier).save(row);
        return this.overview(ctx);
    }

    /**
     * ECOMM-150: provincias o cantones a los que el almacén entrega por su cuenta, con su costo (0 = gratis). En el checkout,
     * la entrega propia solo se ofrece en esos destinos. Sin destinos, vuelve a la tarifa por zona.
     */
    async saveOwnDeliveryCoverage(ctx: RequestContext, carrierId: ID, input: unknown) {
        const { channelId } = await this.ownWarehouse(ctx);
        const { base, row } = await this.preferenceFor(ctx, channelId, carrierId);
        if (base.kind !== 'OWN_DELIVERY') throw new UserInputError(SELLER_ONLY);
        try { row.coverage = validCoverage(input, cantonsOf); } catch (error) { throw new UserInputError((error as Error).message); }
        await this.connection.getRepository(ctx, ShippingCarrier).save(row);
        return this.overview(ctx);
    }

    /** Turnos del envío comunitario: ciclo actual y almacenes adscritos (ECOMM-138). */
    rotation(ctx: RequestContext) {
        return this.community.rotation(ctx);
    }

    // ----- Checkout -----

    /** Transportistas que ofrece un almacén en el checkout: los de la lista que no desactivó (ECOMM-138). */
    private async carriersFor(ctx: RequestContext, channelId: string, base: ShippingCarrier[]) {
        return this.effective(base, await this.preferences(ctx, Number(channelId))).filter(carrier => carrier.offered);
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
        // ECOMM-156: se agrupan los talleres con envío comunitario (dos o más); los demás envían por separado.
        const communityIds = workshops.size === lineGroups.size
            ? communityChannelIds([...lineGroups.keys()].map(channelId => ({ channelId, communityShipping: Boolean(workshops.get(channelId)?.communityShipping) })))
            : [];
        const ownDelivery: Array<{ channelId: string; option: Option }> = [];
        for (const [channelId, lines] of lineGroups) {
            const workshop = workshops.get(channelId);
            const settings = await this.settingsFor(ctx, channelId);
            const weightKg = linesWeight(lines, settings.defaultPairWeightKg);
            const zone = destination ? shippingZone({ province: settings.originProvince, canton: settings.originCanton }, destination) : null;
            const carriers = await this.carriersFor(ctx, channelId, base);
            const options = (zone ? carriers : []).flatMap(carrier => {
                // ECOMM-150: la entrega propia con destinos definidos solo llega ahí, con su costo (o gratis).
                const area = carrier.kind === 'OWN_DELIVERY' && carrier.coverage.length ? coverageMatch(carrier.coverage, destination!) : undefined;
                if (area === null) return [];
                const price = area ? area.price : shippingCost(carrier.rates, zone!, weightKg);
                const days = area ? area.days : carrier.rates.find(rate => rate.zone === zone)?.days ?? '';
                return price == null ? [] : [{ carrierId: String(carrier.id), name: carrier.name, service: carrier.service, days, price, kind: carrier.kind, logo: carrier.logo ?? null, consolidatorChannelId: channelId, consolidator: workshop?.name ?? '' }];
            });
            const inCommunity = communityIds.includes(channelId);
            const own = options.find(option => option.kind === 'OWN_DELIVERY');
            if (inCommunity && own) ownDelivery.push({ channelId, option: own });
            groups.push({ channelId, workshop: workshop?.name ?? '', communityShipping: Boolean(workshop?.communityShipping), inCommunity, weightKg, zone, zoneLabel: zone ? ZONE_LABELS[zone] : '', options });
        }
        const members = groups.filter(group => group.inCommunity);
        const communityWeight = Math.round(members.reduce((sum, group) => sum + group.weightKg, 0) * 1000) / 1000;
        if (members.length && destination) {
            // ECOMM-138: un solo envío con el peso de los talleres del grupo, desde Cevallos. Lo consolida el almacén de turno,
            // que se asigna al reservar.
            const zone = shippingZone(COMMUNITY_ORIGIN, destination);
            for (const carrier of base.filter(item => item.active && item.kind !== 'OWN_DELIVERY')) {
                const price = shippingCost(carrier.rates, zone, communityWeight);
                if (price == null) continue;
                communityOptions.push({ carrierId: String(carrier.id), name: carrier.name, service: carrier.service, days: carrier.rates.find(rate => rate.zone === zone)?.days ?? '', price, kind: carrier.kind, logo: carrier.logo ?? null, consolidatorChannelId: null, consolidator: null });
            }
            // ECOMM-156: la entrega propia del taller solo si todos los del grupo la ofrecen y llegan a la dirección. La hace
            // el taller con más peso, al costo de su cobertura; no entra en la rotación de turnos.
            if (ownDelivery.length === members.length) {
                const heaviest = [...members].sort((a, b) => b.weightKg - a.weightKg)[0];
                const own = ownDelivery.find(item => item.channelId === heaviest.channelId)!.option;
                communityOptions.push({ ...own, consolidatorChannelId: heaviest.channelId, consolidator: heaviest.workshop });
            }
        }
        const mode: ShippingQuote['mode'] = !members.length ? 'PER_WORKSHOP' : members.length === groups.length ? 'COMMUNITY' : 'MIXED';
        return {
            mode, destination, groups,
            community: members.length ? { weightKg: communityWeight, channelIds: members.map(group => group.channelId), options: communityOptions } : null,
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
            const communityChannels = locked.communityChannels ?? (locked.community ? Object.keys(locked.shares) : []);
            return {
                total: locked.total, shares: new Map(Object.entries(locked.shares)), consolidatorChannelId: locked.consolidatorChannelId, community: locked.community,
                carriers: new Map(Object.entries(locked.carriers)), communityChannels,
                communityTotal: communityChannels.reduce((sum, channelId) => sum + (locked.shares[channelId] ?? 0), 0),
            };
        }
        const quote = await this.quote(ctx, order);
        if (!quote.destination) throw new UserInputError('Agrega la dirección de envío antes de elegir el envío.');
        const shares = new Map<string, number>(), carriers = new Map<string, string>();
        let consolidatorChannelId: string | null = null;
        let communityTotal = 0;
        const communityChannels = quote.community?.channelIds ?? [];
        if (quote.community) {
            const choice = choices.community ? choices.choices.find(item => communityChannels.includes(item.channelId)) : null;
            const option = choice && quote.community.options.find(item => item.carrierId === choice.carrierId);
            if (!option) throw new UserInputError('Elige el transportista del envío comunitario.');
            // El almacén de turno se asigna al reservar (`sellerShares`); hasta entonces los centavos sobrantes van al primero.
            // ECOMM-156: con la entrega propia, consolida el taller que la hace.
            consolidatorChannelId = option.kind === 'OWN_DELIVERY' ? option.consolidatorChannelId : null;
            const members = quote.groups.filter(group => group.inCommunity);
            // ECOMM-160: en partes iguales entre los talleres del grupo.
            for (const [channelId, amount] of apportionEqually(option.price, members.map(group => group.channelId), consolidatorChannelId ?? undefined)) shares.set(channelId, amount);
            for (const group of members) carriers.set(group.channelId, option.carrierId);
            communityTotal = option.price;
        } else if (choices.community) {
            throw new UserInputError('Los talleres de tu carrito no tienen envío comunitario: elige el envío de cada taller.');
        }
        for (const group of quote.groups.filter(item => !item.inCommunity)) {
            const choice = choices.choices.find(item => item.channelId === group.channelId);
            const option = choice && group.options.find(item => item.carrierId === choice.carrierId);
            if (!option) throw new UserInputError(`Elige el envío de ${group.workshop || 'cada taller'}.`);
            shares.set(group.channelId, option.price);
            carriers.set(group.channelId, option.carrierId);
        }
        return { total: [...shares.values()].reduce((sum, amount) => sum + amount, 0), shares, consolidatorChannelId, community: communityChannels.length > 0, carriers, communityChannels, communityTotal };
    }

    /**
     * ECOMM-140: envío de un pedido ya reservado, para «Mis pedidos»: transportista y parte de cada taller tal como se
     * congelaron al reservar. Antes de reservar no hay detalle.
     */
    async orderDetails(ctx: RequestContext, order: Order) {
        const locked = this.readChoices(order)?.locked;
        if (!locked) return [];
        const channelIds = Object.keys(locked.shares);
        const names = await this.workshops(ctx, [...channelIds, ...(locked.consolidatorChannelId ? [locked.consolidatorChannelId] : [])]);
        const carrierIds = [...new Set(Object.values(locked.carriers))].filter(id => /^\d+$/.test(id)).map(Number);
        const carriers = carrierIds.length ? await this.connection.getRepository(ctx, ShippingCarrier).find({ where: { id: In(carrierIds) }, relations: { logo: true } }) : [];
        const consolidator = locked.consolidatorChannelId ? names.get(locked.consolidatorChannelId)?.name ?? null : null;
        // ECOMM-160: el comprador escribe al taller de turno por WhatsApp para coordinar su envío comunitario.
        const consolidatorWhatsapp = locked.consolidatorChannelId ? (await this.community.contacts(ctx, [locked.consolidatorChannelId])).get(locked.consolidatorChannelId)?.whatsapp ?? null : null;
        return channelIds.map(channelId => {
            const carrier = carriers.find(item => String(item.id) === locked.carriers[channelId]);
            return {
                channelId, workshop: names.get(channelId)?.name ?? '', carrier: carrier?.name ?? 'Transportista', kind: carrier?.kind ?? 'COURIER',
                logo: carrier?.logo ?? null, price: locked.shares[channelId] ?? 0,
                // ECOMM-156: en un envío mixto, solo los talleres del grupo van por el envío comunitario.
                community: locked.communityChannels ? locked.communityChannels.includes(channelId) : locked.community,
                consolidator: (locked.communityChannels ? locked.communityChannels.includes(channelId) : locked.community) ? consolidator : null,
                consolidatorWhatsapp: (locked.communityChannels ? locked.communityChannels.includes(channelId) : locked.community) ? consolidatorWhatsapp : null,
            };
        });
    }

    /**
     * ECOMM-141: datos para despachar el pedido de un taller: el transportista y el costo que eligió el comprador (del
     * pedido principal) y el peso de sus pares. Lo usa Bodega para precargar el despacho.
     */
    async sellerOrderShipping(ctx: RequestContext, sellerOrder: Order) {
        const channelId = String(sellerOrder.lines?.[0]?.sellerChannelId ?? ctx.channelId);
        const settings = await this.settingsFor(ctx, channelId);
        const lines = (await this.groups(ctx, sellerOrder)).get(channelId) ?? [];
        const weightKg = linesWeight(lines, settings.defaultPairWeightKg);
        const aggregate = sellerOrder.aggregateOrderId ? await this.connection.getRepository(ctx, Order).findOne({ where: { id: sellerOrder.aggregateOrderId } }) : null;
        const detail = aggregate ? (await this.orderDetails(ctx, aggregate)).find(item => item.channelId === channelId) ?? null : null;
        const locked = aggregate ? this.readChoices(aggregate)?.locked : null;
        return { weightKg, carrierId: locked?.carriers?.[channelId] ?? null, carrier: detail?.carrier ?? null, price: detail?.price ?? null, community: detail?.community ?? false, consolidator: detail?.consolidator ?? null };
    }

    /** ECOMM-141: transportistas que ofrece el almacén activo, para elegir con cuál despacha. */
    async offeredCarriers(ctx: RequestContext) {
        const { channelId } = await this.scope(ctx, false);
        if (channelId == null) return [];
        return this.effective(await this.baseCarriers(ctx), await this.preferences(ctx, channelId)).filter(carrier => carrier.offered)
            .map(carrier => ({ id: String(carrier.id), name: carrier.name, kind: carrier.kind, trackingUrl: carrier.trackingUrl }));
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
        let turn: { channelId: string; workshop: string } | null = null;
        if (breakdown.community) {
            const quote = await this.quote(ctx, aggregate);
            const members = quote.groups.filter(group => breakdown.communityChannels.includes(group.channelId));
            if (breakdown.consolidatorChannelId) {
                // ECOMM-156: entrega propia del grupo: la hace el taller elegido en la cotización, sin turno.
                turn = { channelId: breakdown.consolidatorChannelId, workshop: members.find(group => group.channelId === breakdown.consolidatorChannelId)?.workshop ?? '' };
            } else {
                // ECOMM-138: consolida el almacén de turno de la rotación. Si tiene pares en el pedido, se queda con los centavos
                // sobrantes del reparto; si no, solo recibe los pares y las partes del envío de los demás.
                const heaviest = [...members].sort((a, b) => b.weightKg - a.weightKg)[0];
                turn = await this.community.assignTurn(ctx, aggregate.id, { channelId: heaviest.channelId, workshop: heaviest.workshop });
            }
            breakdown.consolidatorChannelId = turn.channelId;
            const communityShares = apportionEqually(breakdown.communityTotal, members.map(group => group.channelId), turn.channelId);
            for (const [channelId, amount] of communityShares) breakdown.shares.set(channelId, amount);
        }
        const locked: LockedShipping = {
            total: breakdown.total, shares: Object.fromEntries(breakdown.shares), consolidatorChannelId: breakdown.consolidatorChannelId,
            community: breakdown.community, carriers: Object.fromEntries(breakdown.carriers), communityChannels: breakdown.communityChannels,
        };
        const value = JSON.stringify({ ...choices, locked });
        await this.connection.getRepository(ctx, Order).update(aggregate.id, { customFields: { marketplaceShipping: value } } as never);
        (aggregate.customFields as Record<string, unknown>).marketplaceShipping = value;
        if (turn) await this.registerCommunityShipment(ctx, aggregate, breakdown, turn);
        return breakdown;
    }

    /** Envío comunitario: queda registrado para que los talleres del grupo lo coordinen en «Notificaciones». */
    private async registerCommunityShipment(ctx: RequestContext, aggregate: Order, breakdown: ShippingBreakdown, turn: { channelId: string; workshop: string }) {
        const quote = await this.quote(ctx, aggregate);
        const members = quote.groups.filter(group => breakdown.communityChannels.includes(group.channelId));
        const carrierId = breakdown.carriers.get(members[0]?.channelId ?? '') ?? [...breakdown.carriers.values()][0];
        const carrier = carrierId ? await this.connection.getRepository(ctx, ShippingCarrier).findOne({ where: { id: Number(carrierId) } }) : null;
        const address = aggregate.shippingAddress;
        const participants = members.map(group => ({ channelId: group.channelId, workshop: group.workshop, weightKg: group.weightKg, share: breakdown.shares.get(group.channelId) ?? 0, handedOver: false }));
        // El almacén de turno participa aunque no tenga pares en el pedido: así ve el envío y registra la guía.
        if (!participants.some(item => item.channelId === turn.channelId)) participants.push({ channelId: turn.channelId, workshop: turn.workshop, weightKg: 0, share: 0, handedOver: true });
        await this.community.create(ctx, {
            aggregateOrderId: aggregate.id, orderCode: aggregate.code, consolidatorChannelId: turn.channelId,
            carrier: { name: carrier?.name ?? 'Transportista', phone: carrier?.phone || carrier?.mobilePhone || '', trackingUrl: carrier?.trackingUrl ?? '' },
            destination: [address?.city, address?.province].filter(Boolean).join(', '),
            totalWeightKg: members.reduce((sum, group) => sum + group.weightKg, 0),
            // ECOMM-156: en un envío mixto, solo el costo del grupo comunitario.
            cost: breakdown.communityTotal,
            participants,
        });
    }
}
