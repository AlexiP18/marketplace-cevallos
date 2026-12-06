import { Injectable } from '@nestjs/common';
import { Asset, AssetType, ForbiddenError, ID, Permission, RequestContext, RequestContextCacheService, TransactionalConnection, UserInputError } from '@vendure/core';
import { formatEcuadorMobile } from '../../shared/ecuador-mobile';
import { SellerProfile } from '../entities/seller-profile.entity';
import { WorkshopStorefront } from '../entities/workshop-storefront.entity';
import {
    DEFAULT_WORKSHOP_STOREFRONT,
    mergeWorkshopStorefront,
    resolveWorkshopTheme,
    WORKSHOP_BACKGROUND_PRESETS,
    type WorkshopStorefrontInput,
    type WorkshopStorefrontSettings,
} from '../workshop-theme';

const SETTINGS_KEYS = Object.keys(DEFAULT_WORKSHOP_STOREFRONT).filter(key => key !== 'backgroundImageId') as Array<Exclude<keyof WorkshopStorefrontSettings, 'backgroundImageId'>>;

/** Página pública del taller: configuración propia del almacén del canal activo y su vista en la tienda. */
@Injectable()
export class WorkshopStorefrontService {
    constructor(private connection: TransactionalConnection, private requestCache: RequestContextCacheService) {}

    backgroundPresets() {
        return WORKSHOP_BACKGROUND_PRESETS;
    }

    /** Perfil del canal activo, solo para quien administra ese almacén (UpdateSeller en el canal). */
    private async ownerProfile(ctx: RequestContext): Promise<SellerProfile> {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } }, relations: ['channel'] });
        if (!profile) throw new UserInputError('Selecciona el canal de tu almacén para configurar su página.');
        return profile;
    }

    private settingsOf(row: WorkshopStorefront | null): WorkshopStorefrontSettings {
        if (!row) return { ...DEFAULT_WORKSHOP_STOREFRONT };
        const settings = Object.fromEntries(SETTINGS_KEYS.map(key => [key, row[key]])) as Omit<WorkshopStorefrontSettings, 'backgroundImageId'>;
        return { ...settings, backgroundImageId: row.backgroundImage ? String(row.backgroundImage.id) : null };
    }

    /** Vista común a la Admin y la Shop API: valores guardados más los colores y el fondo ya resueltos. */
    private view(row: WorkshopStorefront | null) {
        const settings = this.settingsOf(row);
        // Si la imagen se eliminó, se vuelve al fondo predefinido para no dejar la cabecera sin fondo.
        const effective = settings.backgroundType === 'IMAGE' && !row?.backgroundImage ? { ...settings, backgroundType: 'PRESET' as const } : settings;
        return { ...effective, ...resolveWorkshopTheme(effective), backgroundImage: row?.backgroundImage ?? null, configured: !!row };
    }

    private findRow(ctx: RequestContext, profileId: ID) {
        return this.connection.getRepository(ctx, WorkshopStorefront).findOne({ where: { sellerProfile: { id: profileId } } });
    }

    async current(ctx: RequestContext) {
        const profile = await this.ownerProfile(ctx);
        return { sellerProfileId: profile.id, slug: profile.slug, businessName: profile.businessName, storefront: this.view(await this.findRow(ctx, profile.id)) };
    }

    async update(ctx: RequestContext, input: WorkshopStorefrontInput) {
        const profile = await this.ownerProfile(ctx);
        const repo = this.connection.getRepository(ctx, WorkshopStorefront);
        const row = await this.findRow(ctx, profile.id);
        const merged = mergeWorkshopStorefront(this.settingsOf(row), input);
        if ('error' in merged) throw new UserInputError(merged.error);
        const { backgroundImageId, ...values } = merged.value;
        let backgroundImage: Asset | null = null;
        if (backgroundImageId) {
            const asset = await this.connection.getRepository(ctx, Asset).findOne({ where: { id: backgroundImageId }, relations: ['channels'] });
            if (!asset || asset.type !== AssetType.IMAGE) throw new UserInputError('Selecciona una imagen válida para el fondo.');
            if (!asset.channels.some(channel => String(channel.id) === String(profile.channel.id))) throw new ForbiddenError();
            backgroundImage = asset;
        }
        const saved = await repo.save(repo.create({ ...(row ?? {}), ...values, backgroundImage, sellerProfile: { id: profile.id } }));
        return { sellerProfileId: profile.id, slug: profile.slug, businessName: profile.businessName, storefront: this.view(await this.findRow(ctx, saved.sellerProfile.id)) };
    }

    /** Página pública de un taller; nula si nunca se personalizó (la tienda usa su diseño por defecto). */
    async publicView(ctx: RequestContext, profileId: ID) {
        const row = await this.findRow(ctx, profileId);
        return row ? this.view(row) : null;
    }

    /**
     * Qué datos de contacto publica el taller (auditoría S6). La API pública los oculta aquí, no solo la tienda. Se lee
     * una vez por taller y petición, porque el listado resuelve varios campos de cada perfil.
     */
    visibility(ctx: RequestContext, profileId: ID) {
        return this.requestCache.get(ctx, `workshop-visibility:${profileId}`, async () => {
            const row = await this.findRow(ctx, profileId);
            return {
                showAddress: row?.showAddress ?? true, showPhone: row?.showPhone ?? true, showEmail: row?.showEmail ?? true,
                showWhatsapp: row?.showWhatsapp ?? true, showSocial: row?.showSocial ?? true,
            };
        });
    }

    /** Redes y mapa del perfil público, sin los que el taller ocultó. */
    async publicSocialLinks(ctx: RequestContext, profile: Pick<SellerProfile, 'id' | 'socialLinks'>) {
        const links = profile.socialLinks;
        if (!links) return links;
        const visible = await this.visibility(ctx, profile.id);
        return {
            ...links,
            facebook: visible.showSocial ? links.facebook : undefined,
            instagram: visible.showSocial ? links.instagram : undefined,
            tiktok: visible.showSocial ? links.tiktok : undefined,
            website: visible.showSocial ? links.website : undefined,
            whatsapp: visible.showWhatsapp ? links.whatsapp : undefined,
            googleMaps: visible.showAddress ? links.googleMaps : undefined,
        };
    }

    /** Correo público del taller (ECOMM-121): el de administración del perfil, salvo que lo oculte en su página. */
    async publicEmail(ctx: RequestContext, profile: Pick<SellerProfile, 'id' | 'adminEmail'>) {
        const email = profile.adminEmail?.trim();
        // Revisión de la MR: solo caracteres de una dirección común. Sin `?`, `&`, `,`, `;` ni `%`, el enlace `mailto:` de la
        // tienda no puede sumar destinatarios ni asunto.
        if (!email || email.length > 254 || !/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) return null;
        return (await this.visibility(ctx, profile.id)).showEmail ? email : null;
    }

    /**
     * ECOMM-147: contacto público de un taller activo para el comprador de un pedido rechazado: WhatsApp (5939…), correo y
     * teléfono, con las mismas reglas de visibilidad que su página en la tienda.
     */
    /** ECOMM-189: WhatsApp público de cada taller con pares en el pedido (principal o de taller), según su página. */
    async orderWorkshopWhatsapp(ctx: RequestContext, orderId: ID): Promise<Array<{ code: string; whatsapp: string | null }>> {
        const rows: Array<{ channelId: number; code: string }> = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT DISTINCT l."sellerChannelId" AS "channelId", c.code FROM order_line l JOIN channel c ON c.id = l."sellerChannelId"
              WHERE l."orderId" = $1 ORDER BY c.code`, [Number(orderId)]);
        return Promise.all(rows.map(async row => ({ code: row.code, whatsapp: (await this.publicContact(ctx, row.channelId))?.whatsapp ?? null })));
    }

    async publicContact(ctx: RequestContext, channelId: ID) {
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: channelId }, status: 'ACTIVE' as SellerProfile['status'] } });
        if (!profile) return null;
        const visible = await this.visibility(ctx, profile.id);
        const mobile = [profile.socialLinks?.whatsapp, profile.contactPhone].map(value => (value ? formatEcuadorMobile(String(value)) : null)).find(Boolean) ?? null;
        const phone = profile.contactPhone ? formatEcuadorMobile(profile.contactPhone) ?? profile.contactPhone.trim().slice(0, 20) : null;
        return {
            slug: profile.slug,
            whatsapp: visible.showWhatsapp && mobile ? `593${mobile.replace(/\D/g, '').slice(1)}` : null,
            email: await this.publicEmail(ctx, profile),
            phone: visible.showPhone ? phone || null : null,
        };
    }
}
