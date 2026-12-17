import { Injectable } from '@nestjs/common';
import {
    ID,
    EventBus,
    AdministratorService,
    AssetService,
    AssetType,
    ForbiddenError,
    ListQueryBuilder,
    ListQueryOptions,
    PaginatedList,
    Product,
    RequestContext,
    Permission,
    SellerService,
    TransactionalConnection,
    UserInputError,
} from '@vendure/core';
import { Asset, Role, SessionService, User } from '@vendure/core';
import { In } from 'typeorm';
import { formatEcuadorMobile, whatsappNumber } from '../../shared/ecuador-mobile';
import { ACTIVE_SALE_STATES, activeSalesBlock, type ActiveSaleAction } from '../active-sales';
import { WELCOME_STEP_KEYS, welcomeStepsDone, type WelcomeStepKey } from '../welcome-progress';
import { SellerProfile } from '../entities/seller-profile.entity';
import { DIGITAL_WALLETS, DigitalWalletEntry, digitalWalletName, isWalletLinkHost, PAYMENT_URL_MAX_LENGTH, safePaymentUrl, WALLET_LINK_DOMAINS } from '../digital-wallets';
import { FinancialInstitution } from '../entities/financial-institution.entity';
import { segmentOneCooperativeRucs } from '../segment-one-cooperatives';
import { phoneKey, sellerPhones } from '../bank-accounts';
import {
    BankAccount,
    PaymentModalities,
    SellerProfileStatus,
    UpdateSellerProfileInput,
} from '../types';
import { SellerRegistrationService } from './seller-registration.service';
import { validateStatusReason } from '../status-reason';
import { AdministratorPersonalProfileService } from './administrator-personal-profile.service';
import { SellerProfileStatusChangedEvent } from '../events/seller-profile-status-changed.event';

@Injectable()
export class SellerProfileService {
    constructor(
        private connection: TransactionalConnection,
        private listQueryBuilder: ListQueryBuilder,
        private registration: SellerRegistrationService,
        private administratorService: AdministratorService,
        private sellerService: SellerService,
        private assetService: AssetService,
        private personalProfiles: AdministratorPersonalProfileService,
        private events: EventBus,
        private sessions: SessionService,
    ) {}

    /**
     * Auditoría S1: al rechazar o suspender un taller se cierran las sesiones de su dueño y de su personal. El inicio de
     * sesión ya no los deja entrar (`SellerStatusAuthenticationStrategy`).
     */
    private async revokeSellerSessions(ctx: RequestContext, profile: SellerProfile) {
        const users: User[] = await this.connection.getRepository(ctx, User).query(
            `SELECT u.* FROM "user" u JOIN administrator a ON a."userId" = u.id
              WHERE a.id = (SELECT "administratorId" FROM seller_profile WHERE id = $1)
                 OR a.id IN (SELECT "administratorId" FROM warehouse_user WHERE "sellerProfileId" = $1)`,
            [profile.id],
        );
        for (const user of users) await this.sessions.deleteSessionsByUser(ctx, user);
    }

    async channelCombinedShippingPreference(ctx: RequestContext) {
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } } });
        return profile?.allowsCombinedShipping ?? null;
    }
    async setChannelCombinedShippingPreference(ctx: RequestContext, enabled: boolean) {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const repo = this.connection.getRepository(ctx, SellerProfile);
        const profile = await repo.findOne({ where: { channel: { id: ctx.channelId } } });
        if (!profile) throw new ForbiddenError();
        profile.allowsCombinedShipping = enabled;
        await repo.save(profile);
        return profile.allowsCombinedShipping;
    }
    /** Catálogo completo para el superadministrador; el almacén solo ve las activas, para elegir sus cuentas. */
    async financialInstitutions(ctx: RequestContext) {
        if (ctx.userHasAllPermissions([Permission.SuperAdmin])) return this.connection.getRepository(ctx, FinancialInstitution).find({ order: { name: 'ASC' } });
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        return this.connection.getRepository(ctx, FinancialInstitution).find({ where: { active: true }, order: { name: 'ASC' } });
    }
    /** Nombres de las instituciones activas, sin otros datos, para el comprobante del comprador (ECOMM-92). */
    async activeFinancialInstitutionNames(ctx: RequestContext): Promise<string[]> {
        const rows = await this.connection.getRepository(ctx, FinancialInstitution).find({ where: { active: true }, order: { name: 'ASC' }, select: { id: true, name: true, kind: true, ruc: true } });
        // ECOMM-95: bancos, luego cooperativas del segmento 1 y después el resto, como en el alta del dashboard.
        const rank = (row: FinancialInstitution) => row.kind?.startsWith('BANCO_') ? 0 : row.kind === 'COOPERATIVA' && segmentOneCooperativeRucs.has(row.ruc || '') ? 1 : 2;
        const ordered = [...rows].sort((a, b) => rank(a) - rank(b));
        // El catálogo de origen trae espacios de relleno dentro de algunos nombres.
        return [...new Set(ordered.map(row => row.name.replace(/\s+/g, ' ').trim()).filter(Boolean))];
    }
    async saveFinancialInstitution(ctx: RequestContext, input: { id?: ID; name: string; kind: string; ruc?: string; active: boolean }) {
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        const name = input.name.trim().replace(/\s+/g, ' ');
        const ruc = input.ruc?.trim() || null;
        if (name.length < 3 || name.length > 255) throw new UserInputError('El nombre debe tener entre 3 y 255 caracteres.');
        if (!['BANCO_PRIVADO', 'BANCO_PUBLICO', 'COOPERATIVA', 'MUTUALISTA', 'OTRO'].includes(input.kind)) throw new UserInputError('Selecciona un tipo de institución válido.');
        if (ruc && !/^\d{13}$/.test(ruc)) throw new UserInputError('El RUC debe contener 13 dígitos.');
        const repo = this.connection.getRepository(ctx, FinancialInstitution);
        const existing = input.id ? await repo.findOne({ where: { id: input.id } }) : null;
        if (input.id && !existing) throw new UserInputError('La institución no existe.');
        const duplicate = await repo.createQueryBuilder('institution').where(ruc ? '(LOWER(institution.name) = LOWER(:name) OR institution.ruc = :ruc)' : 'LOWER(institution.name) = LOWER(:name)', { name, ruc }).andWhere('institution.id != :id', { id: input.id || 0 }).getOne();
        if (duplicate) throw new UserInputError('Ya existe una institución con ese nombre o RUC.');
        return repo.save(repo.create({ ...(existing || {}), name, kind: input.kind, ruc, active: input.active }));
    }

    /**
     * Lists all seller profiles with pagination, sorting and filtering.
     */
    async findAll(
        ctx: RequestContext,
        options?: ListQueryOptions<SellerProfile>,
    ): Promise<PaginatedList<SellerProfile>> {
        const query = this.listQueryBuilder.build(SellerProfile, options, {
                ctx,
                relations: ['seller', 'channel', 'administrator', 'logo'],
            });
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin])) {
            query.andWhere('sellerprofile.channelId = :channelId', { channelId: ctx.channelId });
        }
        // ECOMM-137: las solicitudes pendientes de revisión van primero; después, el orden elegido o las más recientes.
        const requested = { ...query.expressionMap.orderBys };
        query.addSelect(`CASE WHEN sellerprofile.status = '${SellerProfileStatus.PENDING_APPROVAL}' THEN 0 ELSE 1 END`, 'pending_first');
        query.orderBy('pending_first', 'ASC');
        if (Object.keys(requested).length) {
            for (const [sort, order] of Object.entries(requested)) query.addOrderBy(sort, typeof order === 'string' ? order : order.order, typeof order === 'string' ? undefined : order.nulls);
        } else {
            query.addOrderBy('sellerprofile.createdAt', 'DESC');
        }
        return query
            .getManyAndCount()
            .then(([items, totalItems]) => ({
                items,
                totalItems,
            }));
    }

    /**
     * Lists active seller profiles for the storefront directory.
     */
    async findActive(
        ctx: RequestContext,
        options?: ListQueryOptions<SellerProfile>,
    ): Promise<PaginatedList<SellerProfile>> {
        const qb = this.listQueryBuilder.build(SellerProfile, options, {
            ctx,
            relations: ['logo', 'channel'],
        });

        qb.andWhere('sellerprofile.status = :status', {
            status: SellerProfileStatus.ACTIVE,
        });

        return qb.getManyAndCount().then(([items, totalItems]) => ({
            items,
            totalItems,
        }));
    }

    /**
     * Finds a single seller profile by ID.
     */
    async findOne(ctx: RequestContext, id: ID): Promise<SellerProfile | null> {
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({
            where: { id },
            relations: ['seller', 'channel', 'administrator', 'logo'],
        });
        if (profile && !ctx.userHasAllPermissions([Permission.SuperAdmin]) && String(profile.channel.id) !== String(ctx.channelId)) return null;
        return profile;
    }

    /**
     * ECOMM-184: cambia el slug público del taller. El anterior se guarda para redirigir sus enlaces y los QR de
     * etiquetas impresas; el canal interno (código y token) no cambia. El rol de administración del almacén se
     * busca por el slug (`seller-admin-<slug>`), así que se renombra con él.
     */
    private async changeSlug(ctx: RequestContext, profile: SellerProfile, slug: string) {
        const previous = profile.slug;
        profile.previousSlugs = [...new Set([...(profile.previousSlugs ?? []).filter(item => item !== slug), previous])];
        profile.slug = slug;
        await this.connection.getRepository(ctx, Role).update({ code: `seller-admin-${previous}` }, { code: `seller-admin-${slug}` });
    }

    /**
     * Perfil público por slug: solo talleres activos, para no exponer la dirección ni el contacto de un
     * taller pendiente, rechazado o suspendido.
     */
    async findActiveBySlug(ctx: RequestContext, slug: string): Promise<SellerProfile | null> {
        const value = (slug || '').trim().toLowerCase();
        if (!value || value.length > 255) return null;
        const current = await this.connection.getRepository(ctx, SellerProfile).findOne({
            where: { slug: value, status: SellerProfileStatus.ACTIVE },
            relations: ['channel', 'logo'],
        });
        if (current) return current;
        // ECOMM-184: un slug anterior devuelve el taller con su slug actual; la tienda redirige a ese enlace.
        return this.connection.getRepository(ctx, SellerProfile).createQueryBuilder('profile')
            .leftJoinAndSelect('profile.channel', 'channel')
            .leftJoinAndSelect('profile.logo', 'logo')
            .where('profile.status = :status', { status: SellerProfileStatus.ACTIVE })
            .andWhere('profile."previousSlugs" @> CAST(:slugs AS jsonb)', { slugs: JSON.stringify([value]) })
            .getOne();
    }

    /**
     * Taller dueño de cada producto publicado, con las reglas de la tienda pública: producto activo, visible en el
     * canal de la tienda y de un único taller activo. Hasta 100 productos.
     */
    private async productOwners(ctx: RequestContext, productIds: ID[]) {
        const ids = [...new Set(productIds.map(String))].filter(id => /^\d{1,10}$/.test(id)).slice(0, 100).map(Number);
        if (!ids.length) return [];
        const rows: Array<{ productId: number; slug: string; name: string; socialLinks: string | null; contactPhone: string; showWhatsapp: boolean }> =
            await this.connection.getRepository(ctx, SellerProfile).query(
                `SELECT p.id AS "productId", sp.slug, sp."businessName" AS name, sp."socialLinks" AS "socialLinks",
                        sp."contactPhone" AS "contactPhone", coalesce(ws."showWhatsapp", true) AS "showWhatsapp"
                   FROM product p
                   JOIN product_channels_channel own ON own."productId" = p.id
                   JOIN seller_profile sp ON sp."channelId" = own."channelId" AND sp.status = 'ACTIVE'
                   LEFT JOIN workshop_storefront ws ON ws."sellerProfileId" = sp.id
                  WHERE p.id = ANY($1::int[]) AND p."deletedAt" IS NULL AND p.enabled
                    AND EXISTS (SELECT 1 FROM product_channels_channel visible WHERE visible."productId" = p.id AND visible."channelId" = $2)
                    AND (SELECT count(*) FROM product_channels_channel o JOIN seller_profile osp ON osp."channelId" = o."channelId" WHERE o."productId" = p.id) = 1`,
                [ids, ctx.channelId],
            );
        return rows;
    }

    /** Taller de cada producto para las tarjetas de la tienda (ECOMM-117), tenga o no WhatsApp. */
    async productWorkshops(ctx: RequestContext, productIds: ID[]) {
        return (await this.productOwners(ctx, productIds)).map(row => ({ productId: String(row.productId), workshopSlug: row.slug, workshopName: row.name }));
    }

    /**
     * WhatsApp de los talleres dueños de varios productos, en una sola consulta, para los botones de las tarjetas
     * (ECOMM-72). Mismas reglas que `findActiveOwnerOfProduct`: un único taller dueño y activo, y el producto visible en
     * el canal de la tienda. Usa el WhatsApp del taller o, si no tiene, su celular de contacto; omite el producto si el
     * taller ocultó su WhatsApp en «Página en la tienda» o si el número no es un celular de Ecuador.
     */
    async productWorkshopContacts(ctx: RequestContext, productIds: ID[]) {
        const rows = await this.productOwners(ctx, productIds);
        return rows.flatMap(row => {
            if (!row.showWhatsapp) return [];
            let social: { whatsapp?: string | null } = {};
            try { social = row.socialLinks ? JSON.parse(row.socialLinks) : {}; } catch { social = {}; }
            const mobile = [social.whatsapp, row.contactPhone].map(value => (value ? formatEcuadorMobile(value) : null)).find(Boolean);
            if (!mobile) return [];
            return [{ productId: String(row.productId), workshopSlug: row.slug, workshopName: row.name, whatsapp: `593${mobile.replace(/\D/g, '').slice(1)}` }];
        });
    }

    /**
     * Productos publicados de cada taller activo (ECOMM-89), con las reglas de la tienda pública: producto activo,
     * visible en el canal de la tienda, con alguna variante activa allí y de un único taller. Los talleres sin
     * productos no aparecen; la tienda los muestra con cero.
     */
    async workshopProductCounts(ctx: RequestContext): Promise<Array<{ workshopSlug: string; products: number }>> {
        const rows: Array<{ workshopSlug: string; products: number }> = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT sp.slug AS "workshopSlug", count(DISTINCT p.id)::int AS products
               FROM seller_profile sp
               JOIN product_channels_channel own ON own."channelId" = sp."channelId"
               JOIN product p ON p.id = own."productId" AND p."deletedAt" IS NULL AND p.enabled
              WHERE sp.status = 'ACTIVE'
                AND EXISTS (SELECT 1 FROM product_channels_channel visible WHERE visible."productId" = p.id AND visible."channelId" = $1)
                AND EXISTS (SELECT 1 FROM product_variant v
                              JOIN product_variant_channels_channel vc ON vc."productVariantId" = v.id AND vc."channelId" = $1
                             WHERE v."productId" = p.id AND v.enabled AND v."deletedAt" IS NULL)
                AND (SELECT count(*) FROM product_channels_channel o JOIN seller_profile osp ON osp."channelId" = o."channelId" WHERE o."productId" = p.id) = 1
              GROUP BY sp.slug
              ORDER BY sp.slug`,
            [ctx.channelId],
        );
        return rows.map(row => ({ workshopSlug: row.workshopSlug, products: Number(row.products) }));
    }

    /** Perfil del almacén de un canal (o null), para otros dominios que trabajan con el canal activo. */
    async findByChannel(ctx: RequestContext, channelId: ID): Promise<SellerProfile | null> {
        return this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: channelId } }, relations: ['channel'] });
    }

    /**
     * Taller público dueño de un producto. Como el catálogo público, exige un único taller dueño y que esté
     * activo; en otro caso devuelve null.
     */
    async findActiveOwnerOfProduct(ctx: RequestContext, productId: ID): Promise<SellerProfile | null> {
        const product = await this.connection.getRepository(ctx, Product).findOne({ where: { id: productId }, relations: ['channels'] });
        const channelIds = product?.channels?.map(channel => channel.id) ?? [];
        if (!channelIds.length) return null;
        const owners = await this.connection.getRepository(ctx, SellerProfile).find({
            where: { channel: { id: In(channelIds) } },
            relations: ['channel', 'logo'],
        });
        return owners.length === 1 && owners[0].status === SellerProfileStatus.ACTIVE ? owners[0] : null;
    }

    /**
     * Finds a seller profile associated with a given Administrator ID.
     */
    async findOneByAdministratorId(
        ctx: RequestContext,
        administratorId: ID,
    ): Promise<SellerProfile | null> {
        return this.connection.getRepository(ctx, SellerProfile).findOne({
            where: { administrator: { id: administratorId } },
            relations: ['seller', 'channel', 'administrator', 'logo'],
        });
    }

    /**
     * ECOMM-195: perfil del taller activo si quien consulta es su dueño. Los usuarios del almacén y el superadministrador
     * no lo tienen: la guía de bienvenida es para quien configura el taller.
     */
    private async ownProfileInActiveChannel(ctx: RequestContext): Promise<SellerProfile | null> {
        if (!ctx.activeUserId) return null;
        const administrator = await this.administratorService.findOneByUserId(ctx, ctx.activeUserId);
        if (!administrator) return null;
        const profile = await this.findOneByAdministratorId(ctx, administrator.id);
        return profile && String(profile.channel?.id) === String(ctx.channelId) ? profile : null;
    }

    /**
     * ECOMM-195: si se muestra la guía de bienvenida: solo al dueño del taller, hasta que la cierre.
     * ECOMM-198: también qué pasos de la guía ya están hechos, según los datos del almacén (`steps`, vacío si no es el dueño).
     */
    async warehouseWelcome(ctx: RequestContext): Promise<{ show: boolean; businessName: string | null; steps: Array<{ key: WelcomeStepKey; done: boolean }> }> {
        const profile = await this.ownProfileInActiveChannel(ctx);
        const done = profile ? await this.welcomeProgress(ctx, profile) : null;
        return {
            show: Boolean(profile && !profile.welcomeCompletedAt),
            businessName: profile?.businessName ?? null,
            steps: done ? WELCOME_STEP_KEYS.map(key => ({ key, done: done[key] })) : [],
        };
    }

    /**
     * ECOMM-198: consulta de reporte del canal del taller que lee tablas de Envíos, Catálogo y Bodega solo para saber si
     * cada paso tiene datos; no las modifica (documentada en docs/architecture.md).
     */
    private async welcomeProgress(ctx: RequestContext, profile: SellerProfile): Promise<Record<WelcomeStepKey, boolean>> {
        const [row] = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT EXISTS (SELECT 1 FROM workshop_storefront ws WHERE ws."sellerProfileId" = $2) AS storefront,
                    EXISTS (SELECT 1 FROM seller_paypal_account pp WHERE pp."channelId" = $1 AND pp."verifiedAt" IS NOT NULL) AS paypal,
                    (EXISTS (SELECT 1 FROM warehouse_shipping_settings s WHERE s."channelId" = $1)
                        OR EXISTS (SELECT 1 FROM shipping_carrier c WHERE c."channelId" = $1)) AS shipping,
                    (EXISTS (SELECT 1 FROM workshop_catalog_value v WHERE v."channelId" = $1)
                        OR EXISTS (SELECT 1 FROM workshop_size_chart sc WHERE sc."sellerProfileId" = $2)) AS catalog,
                    EXISTS (SELECT 1 FROM product_variant pv JOIN product_variant_channels_channel pvc ON pvc."productVariantId" = pv.id
                             WHERE pvc."channelId" = $1 AND pv."deletedAt" IS NULL) AS product,
                    EXISTS (SELECT 1 FROM stock_level sl JOIN warehouse_shelf sh ON sh."stockLocationId" = sl."stockLocationId"
                             WHERE sh."channelId" = $1 AND sl."stockOnHand" > 0) AS stock,
                    EXISTS (SELECT 1 FROM warehouse_user wu WHERE wu."sellerProfileId" = $2) AS team`,
            [profile.channel.id, profile.id],
        );
        const truthy = (value: unknown) => value === true || value === 't' || value === 1;
        return welcomeStepsDone({
            profile,
            storefront: truthy(row?.storefront),
            paypal: truthy(row?.paypal),
            shipping: truthy(row?.shipping),
            catalog: truthy(row?.catalog),
            product: truthy(row?.product),
            stock: truthy(row?.stock),
            team: truthy(row?.team),
        });
    }

    /** ECOMM-195: el dueño cerró la guía; no vuelve a abrirse sola (se puede abrir desde «Mi almacén»). */
    async completeWarehouseWelcome(ctx: RequestContext): Promise<boolean> {
        const profile = await this.ownProfileInActiveChannel(ctx);
        if (!profile) return false;
        if (!profile.welcomeCompletedAt) {
            await this.connection.getRepository(ctx, SellerProfile).update({ id: profile.id }, { welcomeCompletedAt: new Date() });
        }
        return true;
    }

    /**
     * Updates profile details (business, tax, payment modalities, bank accounts).
     */
    async update(
        ctx: RequestContext,
        input: UpdateSellerProfileInput,
    ): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, input.id);
        if (!profile) {
            throw new UserInputError(`No se encontró el perfil de vendedor con ID ${input.id}`);
        }
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin]) && String(profile.channel.id) !== String(ctx.channelId)) {
            throw new ForbiddenError();
        }
        // ECOMM-162: el superadministrador no edita los datos de un taller con ventas en curso; el taller sí puede.
        if (ctx.userHasAllPermissions([Permission.SuperAdmin])) await this.assertNoActiveSales(ctx, profile, 'edit');
        // La cuenta de acceso del dueño (nombre, correo, foto) solo la cambia él mismo o el superadministrador,
        // no otro administrador del almacén con el mismo rol.
        if (input.administrator && profile.administrator && !ctx.userHasAllPermissions([Permission.SuperAdmin])) {
            const actor = ctx.activeUserId ? await this.administratorService.findOneByUserId(ctx, ctx.activeUserId) : undefined;
            if (!actor || String(actor.id) !== String(profile.administrator.id)) throw new ForbiddenError();
        }

        if (input.business?.logoAssetId !== undefined) {
            if (input.business.logoAssetId === null) {
                profile.logo = null;
            } else if (String(input.business.logoAssetId) !== String(profile.logo?.id)) {
                // Solo se valida un logo nuevo: el actual pudo subirse desde otro canal (p. ej. el registro) y el
                // almacén no lo ve en el suyo; reenviarlo sin cambios no debe impedir guardar «Mi almacén».
                const logo = await this.assetService.findOne(ctx, input.business.logoAssetId);
                if (!logo || logo.type !== AssetType.IMAGE) throw new UserInputError('Selecciona una imagen válida para el logo.');
                profile.logo = logo;
            }
        }
        if (input.business?.name !== undefined && input.business.name.trim().length < 3) throw new UserInputError('El nombre del negocio debe tener al menos 3 caracteres.');
        // ECOMM-184: slug nuevo (p. ej. regenerado desde otro nombre). Se valida antes de cambiar nada.
        const newSlug = input.business?.slug !== undefined && input.business.slug !== null ? this.registration.normalizeSlug(input.business.slug) : undefined;
        if (newSlug !== undefined && newSlug !== profile.slug) await this.registration.assertSlugAvailable(ctx, newSlug, profile.id);
        if (input.business?.address !== undefined && input.business.address.trim().length < 5) throw new UserInputError('Indica una dirección válida.');
        if (input.business?.contactPhone !== undefined) input.business.contactPhone = this.registration.validateAndFormatEcuadorianMobile(input.business.contactPhone, 'del negocio');
        if (input.business?.socialLinks) {
            this.registration.normalizeSocialLinks(input.business.socialLinks);
            if (input.business.socialLinks.whatsapp) input.business.socialLinks.whatsapp = this.registration.validateAndFormatEcuadorianMobile(input.business.socialLinks.whatsapp, 'de WhatsApp');
        }
        if (input.tax?.ruc !== undefined) this.registration.validateEcuadorianRuc(input.tax.ruc);
        if (input.tax?.contactPhone !== undefined) input.tax.contactPhone = this.registration.validateAndFormatEcuadorianMobile(input.tax.contactPhone, 'tributario');
        if (input.administrator?.contactPhone !== undefined) input.administrator.contactPhone = this.registration.validateAndFormatEcuadorianMobile(input.administrator.contactPhone, 'del administrador');
        // ECOMM-183: un celular nuevo o cambiado no puede ser de otro taller; los que ya tenía se conservan aunque se repitan.
        const currentPhones = new Set(sellerPhones(profile).map(phoneKey));
        await this.registration.assertPhonesAvailable(ctx, [input.business?.contactPhone, input.business?.socialLinks?.whatsapp, input.tax?.contactPhone, input.administrator?.contactPhone]
            .filter(phone => phone && !currentPhones.has(phoneKey(phone))), profile.id);
        const email = input.administrator?.emailAddress?.trim().toLowerCase();
        if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserInputError('El correo del administrador no es válido.');
        const currentEmail = profile.administrator?.emailAddress || profile.adminEmail;
        if (email && email !== currentEmail?.trim().toLowerCase() && !await this.registration.isEmailAvailable(email)) throw new UserInputError('El correo ya está registrado. Usa otro correo para la cuenta administradora.');
        for (const [account, previous] of [[input.primaryBankAccount, profile.primaryBankAccount], [input.secondaryBankAccount, profile.secondaryBankAccount]] as const) {
            if (account && (!account.bankName?.trim() || !account.accountNumber?.trim() || !account.accountType)) throw new UserInputError('Completa los datos de la cuenta bancaria.');
            if (account?.accountHolderId?.trim()) this.registration.validateEcuadorianIdentityDocument(account.accountHolderId);
            if (account?.bankName && account.bankName !== previous?.bankName) account.bankName = await this.registration.resolveActiveInstitutionName(ctx, account.bankName);
        }
        // ECOMM-134: una cuenta nueva o cambiada no puede ser de otro taller.
        if (input.primaryBankAccount || input.secondaryBankAccount) {
            // Las cuentas del formulario se combinan con las guardadas, como al aplicarlas más abajo.
            const primary = { ...profile.primaryBankAccount, ...input.primaryBankAccount } as BankAccount;
            const secondary = input.hasSecondaryAccount === false ? null
                : input.secondaryBankAccount ? { ...profile.secondaryBankAccount, ...input.secondaryBankAccount } as BankAccount
                : profile.secondaryBankAccount;
            await this.registration.assertBankAccountsAvailable(ctx, [primary, secondary], profile.id);
        }
        // ECOMM-95: las billeteras declaradas cuentan como modalidad; sin la clave se conservan las anteriores.
        if (input.paymentModalities) input.paymentModalities = this.registration.normalizePaymentModalities({ ...profile.paymentModalities, ...input.paymentModalities } as PaymentModalities);

        // Update business details
        if (input.business) {
            if (input.business.name) {
                profile.businessName = input.business.name.trim();
                await this.sellerService.update(ctx, { id: profile.seller.id, name: profile.businessName });
            }
            if (newSlug !== undefined && newSlug !== profile.slug) await this.changeSlug(ctx, profile, newSlug);
            if (input.business.address !== undefined) {
                profile.address = input.business.address.trim();
            }
            if (input.business.contactPhone !== undefined) {
                profile.contactPhone = input.business.contactPhone.trim();
            }
            if (input.business.socialLinks) {
                profile.socialLinks = {
                    ...profile.socialLinks,
                    ...input.business.socialLinks,
                };
            }
        }

        // Update tax details
        if (input.tax) {
            if (input.tax.ruc !== undefined) profile.ruc = input.tax.ruc.trim();
            if (input.tax.obligadoContabilidad !== undefined) {
                profile.obligadoContabilidad = input.tax.obligadoContabilidad;
            }
            if (input.tax.contactPhone !== undefined) {
                profile.taxContactPhone = input.tax.contactPhone.trim();
            }
            if (input.tax.regimenSri !== undefined) {
                profile.regimenSri = input.tax.regimenSri;
            }
            if (input.tax.calificacionArtesanalJnda !== undefined) {
                // ECOMM-136: la calificación JNDA no puede ser de otro taller.
                const jnda = input.tax.calificacionArtesanalJnda?.trim() || null;
                if (jnda && jnda.length > 40) throw new UserInputError('El N.° de calificación artesanal JNDA admite hasta 40 caracteres.');
                if (jnda) await this.registration.assertJndaAvailable(ctx, jnda, profile.id);
                profile.calificacionArtesanalJnda = jnda;
            }
        }

        if (input.administrator) {
            const { firstName, lastName, emailAddress, contactPhone, photoAssetId } = input.administrator;
            if (firstName !== undefined && !firstName.trim() || lastName !== undefined && !lastName.trim()) throw new UserInputError('Indica los nombres y apellidos del administrador.');
            if (profile.administrator && (firstName !== undefined || lastName !== undefined || emailAddress !== undefined)) {
                await this.administratorService.update(ctx, { id: profile.administrator.id, firstName: firstName?.trim(), lastName: lastName?.trim(), emailAddress: emailAddress?.trim().toLowerCase() });
            }
            if (photoAssetId !== undefined && !profile.administrator) throw new UserInputError('El vendedor no tiene una cuenta administradora asociada.');
            if (profile.administrator && (contactPhone !== undefined || photoAssetId !== undefined)) {
                await this.personalProfiles.save(ctx, profile.administrator, { phone: contactPhone, photoAssetId });
            }
            if (firstName !== undefined) profile.adminFirstName = firstName.trim();
            if (lastName !== undefined) profile.adminLastName = lastName.trim();
            if (emailAddress !== undefined) profile.adminEmail = emailAddress.trim().toLowerCase();
            if (contactPhone !== undefined) profile.adminPhone = contactPhone;
        }

        // Update payment modalities
        if (input.paymentModalities) {
            profile.paymentModalities = {
                ...profile.paymentModalities,
                ...input.paymentModalities,
            };
        }

        // Update primary bank account
        if (input.primaryBankAccount) {
            profile.primaryBankAccount = {
                ...profile.primaryBankAccount,
                ...input.primaryBankAccount,
            };
        }

        // Update secondary bank account
        if (input.hasSecondaryAccount !== undefined) {
            profile.hasSecondaryAccount = input.hasSecondaryAccount;
            if (!input.hasSecondaryAccount) {
                profile.secondaryBankAccount = null;
            }
        }
        if (input.secondaryBankAccount) {
            profile.hasSecondaryAccount = true;
            profile.secondaryBankAccount = {
                ...(profile.secondaryBankAccount || {
                    bankName: '',
                    accountNumber: '',
                    accountType: profile.primaryBankAccount.accountType,
                }),
                ...input.secondaryBankAccount,
            };
        }

        return this.connection.getRepository(ctx, SellerProfile).save(profile);
    }

    /**
     * ECOMM-162: pedidos del taller con una venta en curso: esperan el pago, o están pagados y sin despachar. Lee los
     * pedidos de taller (Marketplace) por el canal de sus líneas.
     */
    async activeSales(ctx: RequestContext, channelId: ID): Promise<number> {
        const [row] = await this.connection.getRepository(ctx, SellerProfile).query(
            `SELECT count(*)::int AS count FROM "order" o
              WHERE o.type = 'Seller' AND o.state = ANY($2::text[])
                AND EXISTS (SELECT 1 FROM order_line l WHERE l."orderId" = o.id AND l."sellerChannelId" = $1)`,
            [Number(channelId), [...ACTIVE_SALE_STATES]],
        );
        return Number(row?.count ?? 0);
    }

    private async assertNoActiveSales(ctx: RequestContext, profile: SellerProfile, action: ActiveSaleAction) {
        const blocked = activeSalesBlock(await this.activeSales(ctx, profile.channel.id), action, profile.businessName);
        if (blocked) throw new UserInputError(blocked);
    }

    /**
     * Approves a pending seller profile.
     */
    async approve(ctx: RequestContext, id: ID): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, id);
        if (!profile) {
            throw new UserInputError(`No se encontró el perfil de vendedor con ID ${id}`);
        }
        // ECOMM-152: un taller bloqueado por strikes vuelve solo con «Restituir acceso» de Reputación, que resuelve sus
        // strikes; aprobarlo aquí lo dejaría activo con los 3 strikes vigentes.
        if (profile.status === SellerProfileStatus.BLOCKED) throw new UserInputError('Este taller está bloqueado por 3 strikes. Restituye su acceso desde Multivendedor › Reputación.');
        profile.status = SellerProfileStatus.ACTIVE;
        profile.rejectionReason = null;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        await this.events.publish(new SellerProfileStatusChangedEvent(ctx, profile));
        return profile;
    }

    /**
     * ECOMM-152: tercer strike. El taller queda bloqueado, se cierran las sesiones de su dueño y de su personal y recibe
     * el motivo por correo. Lo llama la reputación del marketplace dentro de su transacción.
     */
    async blockForStrikes(ctx: RequestContext, id: ID, reason: string): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, id);
        if (!profile) throw new UserInputError(`No se encontró el perfil de vendedor con ID ${id}`);
        profile.status = SellerProfileStatus.BLOCKED;
        profile.rejectionReason = reason;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        await this.revokeSellerSessions(ctx, profile);
        await this.events.publish(new SellerProfileStatusChangedEvent(ctx, profile));
        return profile;
    }

    /** ECOMM-152: el GAD Cevallos restituye el acceso de un taller bloqueado; vuelve a estar activo. */
    async restoreFromBlock(ctx: RequestContext, id: ID): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, id);
        if (!profile) throw new UserInputError(`No se encontró el perfil de vendedor con ID ${id}`);
        if (profile.status !== SellerProfileStatus.BLOCKED) throw new UserInputError('Este taller no está bloqueado por strikes.');
        profile.status = SellerProfileStatus.ACTIVE;
        profile.rejectionReason = null;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        await this.events.publish(new SellerProfileStatusChangedEvent(ctx, profile));
        return profile;
    }

    /**
     * Rejects a seller profile with a reason.
     */
    async reject(ctx: RequestContext, id: ID, reason?: string): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, id);
        if (!profile) {
            throw new UserInputError(`No se encontró el perfil de vendedor con ID ${id}`);
        }
        // ECOMM-137: el motivo es obligatorio; el taller lo recibe por correo.
        const checked = validateStatusReason(reason);
        if ('error' in checked) throw new UserInputError(checked.error);
        profile.status = SellerProfileStatus.REJECTED;
        profile.rejectionReason = checked.value;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        await this.revokeSellerSessions(ctx, profile);
        await this.events.publish(new SellerProfileStatusChangedEvent(ctx, profile));
        return profile;
    }

    /**
     * Suspends an active seller profile with a reason.
     */
    async suspend(ctx: RequestContext, id: ID, reason?: string): Promise<SellerProfile> {
        const profile = await this.findOne(ctx, id);
        if (!profile) {
            throw new UserInputError(`No se encontró el perfil de vendedor con ID ${id}`);
        }
        // ECOMM-137: el motivo es obligatorio; el taller lo recibe por correo.
        const checked = validateStatusReason(reason);
        if ('error' in checked) throw new UserInputError(checked.error);
        await this.assertNoActiveSales(ctx, profile, 'suspend');
        profile.status = SellerProfileStatus.SUSPENDED;
        profile.rejectionReason = checked.value;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        await this.revokeSellerSessions(ctx, profile);
        await this.events.publish(new SellerProfileStatusChangedEvent(ctx, profile));
        return profile;
    }

    // ---------- Billeteras digitales (QR estático y enlace de pago, ECOMM-84) ----------

    digitalWalletOptions() {
        return DIGITAL_WALLETS.map(wallet => ({ code: wallet.code, name: wallet.name }));
    }

    /** Perfil del canal activo que el administrador del taller (UpdateSeller) o el superadministrador gestiona. */
    private async walletOwner(ctx: RequestContext) {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller]) && !ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } }, relations: ['channel'] });
        if (!profile) throw new UserInputError('Selecciona el canal de un taller para configurar sus cobros con QR.');
        return profile;
    }

    /**
     * WhatsApp del taller para coordinar el pago de un pedido (ECOMM-123), en formato internacional sin «+» para wa.me:
     * su WhatsApp o, si no tiene, su celular de contacto. Lo ve solo el comprador de ese pedido, así que no depende de
     * si el taller lo muestra en su página pública.
     */
    paymentWhatsapp(profile: Pick<SellerProfile, 'socialLinks' | 'contactPhone'>): string | null {
        return whatsappNumber(profile.socialLinks?.whatsapp, profile.contactPhone);
    }

    /** Billeteras de un perfil con su QR y su enlace de pago; omite las que ya no tienen ninguno (QR borrado, sin enlace). */
    async walletsView(ctx: RequestContext, profile: Pick<SellerProfile, 'digitalWallets'>) {
        const entries = profile.digitalWallets ?? [];
        if (!entries.length) return [];
        const assetIds = entries.flatMap(entry => (entry.qrAssetId ? [entry.qrAssetId] : []));
        const assets = assetIds.length ? await this.connection.getRepository(ctx, Asset).findByIds(assetIds) : [];
        return entries.flatMap(entry => {
            const qr = entry.qrAssetId ? assets.find(asset => String(asset.id) === String(entry.qrAssetId)) ?? null : null;
            const paymentUrl = safePaymentUrl(entry.paymentUrl);
            const name = digitalWalletName(entry.wallet);
            return name && (qr || paymentUrl) ? [{ wallet: entry.wallet, name, qr, paymentUrl }] : [];
        });
    }

    async currentDigitalWallets(ctx: RequestContext) {
        return this.walletsView(ctx, await this.walletOwner(ctx));
    }

    /** Sustituye las billeteras del taller. Cada una lleva QR, enlace de pago o ambos (ECOMM-84). */
    async setCurrentDigitalWallets(ctx: RequestContext, input: Array<{ wallet: string; qrAssetId?: ID | null; paymentUrl?: string | null }>) {
        const profile = await this.walletOwner(ctx);
        if (input.length > DIGITAL_WALLETS.length) throw new UserInputError('Hay más billeteras que las admitidas.');
        const entries: DigitalWalletEntry[] = [];
        for (const item of input) {
            const wallet = DIGITAL_WALLETS.find(option => option.code === item.wallet);
            if (!wallet) throw new UserInputError(`La billetera ${item.wallet} no está admitida.`);
            if (entries.some(entry => entry.wallet === wallet.code)) throw new UserInputError(`Solo se admite una configuración para ${wallet.name}.`);
            let qrAssetId: string | null = null;
            if (item.qrAssetId != null && String(item.qrAssetId) !== '') {
                const asset = await this.connection.getRepository(ctx, Asset).findOne({ where: { id: item.qrAssetId }, relations: ['channels'] });
                if (!asset || asset.type !== AssetType.IMAGE) throw new UserInputError(`Selecciona una imagen válida para el QR de ${wallet.name}.`);
                if (!asset.channels.some(channel => String(channel.id) === String(profile.channel.id))) throw new ForbiddenError();
                qrAssetId = String(asset.id);
            }
            const rawUrl = typeof item.paymentUrl === 'string' ? item.paymentUrl.trim() : '';
            const paymentUrl = rawUrl ? safePaymentUrl(rawUrl) : null;
            if (rawUrl && !paymentUrl) throw new UserInputError(`El enlace de pago de ${wallet.name} debe empezar con https://, sin usuario ni contraseña y con hasta ${PAYMENT_URL_MAX_LENGTH} caracteres.`);
            // Auditoría S11: un enlace nuevo o cambiado debe ser de la billetera. Los ya guardados se conservan al editar
            // otra cosa, para no cortar el cobro de un taller cuyo enlace sea de un dominio aún no listado.
            const previousUrl = (profile.digitalWallets ?? []).find(entry => entry.wallet === wallet.code)?.paymentUrl ?? null;
            if (paymentUrl && paymentUrl !== previousUrl && !isWalletLinkHost(wallet.code, paymentUrl)) {
                throw new UserInputError(`El enlace de pago de ${wallet.name} debe ser de ${WALLET_LINK_DOMAINS[wallet.code].join(', ')}.`);
            }
            if (!qrAssetId && !paymentUrl) throw new UserInputError(`Agrega el QR o el enlace de pago de ${wallet.name}.`);
            entries.push({ wallet: wallet.code, qrAssetId, paymentUrl });
        }
        profile.digitalWallets = entries;
        await this.connection.getRepository(ctx, SellerProfile).save(profile);
        return this.walletsView(ctx, profile);
    }
}
