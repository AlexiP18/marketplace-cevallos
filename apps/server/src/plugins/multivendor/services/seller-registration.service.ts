import { Inject, Injectable } from '@nestjs/common';
import { isGoogleMapsUrl } from '../../shared/google-maps';
import { normalizeSocialLink } from '../social-links';
import { declaredWallets, isDigitalWalletCode } from '../digital-wallets';
import { FinancialInstitution } from '../entities/financial-institution.entity';
import {
    Administrator,
    AdministratorService,
    Asset,
    AssetService,
    AssetType,
    Channel,
    ChannelService,
    ConfigService,
    EventBus,
    ID,
    isGraphQlErrorResult,
    RequestContext,
    RequestContextService,
    Role,
    RoleService,
    Seller,
    SellerService,
    TransactionalConnection,
    User,
    UserInputError,
} from '@vendure/core';
import { DEFAULT_SELLER_PERMISSIONS, MULTIVENDOR_PLUGIN_OPTIONS } from '../constants';
import { SellerProfile } from '../entities/seller-profile.entity';
import { SellerRegisteredEvent } from '../events/seller-registered.event';
import { AdministratorPersonalProfileService } from './administrator-personal-profile.service';
import { SellerConsentService } from './seller-consent.service';
import { bankAccountKey, jndaKey, phoneKey, sellerPhones } from '../bank-accounts';
import { IsNull, Not } from 'typeorm';
import {
    BankAccount,
    hasPaymentModality,
    MultivendorPluginOptions,
    PaymentModalities,
    RegisterSellerInput,
    SellerProfileStatus,
    SocialLinks,
} from '../types';

@Injectable()
export class SellerRegistrationService {
    constructor(
        private connection: TransactionalConnection,
        private channelService: ChannelService,
        private sellerService: SellerService,
        private roleService: RoleService,
        private administratorService: AdministratorService,
        private assetService: AssetService,
        private personalProfiles: AdministratorPersonalProfileService,
        private requestContextService: RequestContextService,
        private configService: ConfigService,
        private eventBus: EventBus,
        private consents: SellerConsentService,
        @Inject(MULTIVENDOR_PLUGIN_OPTIONS) private options: MultivendorPluginOptions,
    ) {}

    /**
     * Unifies the registration of a new vendor:
     * 1. Validates input (passwords, emails, slug, RUC, bank accounts).
     * 2. Creates the Vendure Seller entity.
     * 3. Creates the Vendure Channel entity assigned to this Seller.
     * 4. Creates a custom Role scoped specifically to the new Channel.
     * 5. Creates the Administrator and User account with email & password.
     * 6. Persists the complete SellerProfile with business, SRI tax, and banking details.
     * 7. Emits SellerRegisteredEvent.
     */
    async registerSeller(
        ctx: RequestContext,
        input: RegisterSellerInput,
        activateImmediately = false,
    ): Promise<{ success: boolean; message: string; profile: SellerProfile; consents: Array<{ documentCode: string; documentTitle: string; acceptedAt: Date; evidenceHash: string }> }> {
        // ECOMM-134: en la tienda pública, sin aceptar los tres documentos vigentes no se crea nada. Desde el
        // dashboard, el superadministrador registra talleres sin este paso.
        const consents = ctx.apiType === 'admin' ? [] : this.consents.verify(input.consents);

        // 1. Validation
        await this.validateRegistrationInput(ctx, input);

        if (input.administrator?.photoAssetId && ctx.apiType !== 'admin') {
            throw new UserInputError('La foto de perfil se puede establecer desde el administrador.');
        }
        // Auditoría S7: el registro público no puede tomar un asset existente (de otro canal) como logo.
        if (input.business?.logoAssetId && ctx.apiType !== 'admin') {
            throw new UserInputError('El logo se agrega desde «Mi almacén» cuando el taller esté aprobado.');
        }

        // 2. Obtain elevated administrative context
        const adminCtx = ctx.apiType === 'admin' ? ctx : await this.getSuperAdminContext(ctx);

        const slug = input.business.slug.trim().toLowerCase();
        const businessName = input.business.name.trim();

        let logoAsset: Asset | undefined;
        if (input.business.logoAssetId) {
            logoAsset = await this.assetService.findOne(adminCtx, input.business.logoAssetId);
            if (!logoAsset || logoAsset.type !== AssetType.IMAGE) throw new UserInputError('Selecciona una imagen válida para el logo.');
        }
        if (input.administrator.photoAssetId) {
            const photo = await this.assetService.findOne(adminCtx, input.administrator.photoAssetId);
            if (!photo || photo.type !== AssetType.IMAGE) throw new UserInputError('Selecciona una imagen válida para la foto de perfil.');
        }

        // 3. Create Vendure Seller
        const seller = await this.sellerService.create(adminCtx, {
            name: businessName,
        });

        // 4. Create Vendure Channel for this seller
        const defaultChannel = await this.channelService.getDefaultChannel(adminCtx);
        const defaultLanguageCode =
            this.options.defaultLanguageCode || defaultChannel.defaultLanguageCode;
        const defaultCurrencyCode =
            this.options.defaultCurrencyCode || defaultChannel.defaultCurrencyCode;

        const channelResult = await this.channelService.create(adminCtx, {
            code: slug,
            token: slug,
            sellerId: seller.id,
            defaultLanguageCode,
            defaultCurrencyCode,
            pricesIncludeTax: defaultChannel.pricesIncludeTax,
            defaultTaxZoneId: defaultChannel.defaultTaxZone?.id,
            defaultShippingZoneId: defaultChannel.defaultShippingZone?.id,
        });

        if (isGraphQlErrorResult(channelResult)) {
            throw new UserInputError(channelResult.message);
        }
        const channel = channelResult as Channel;

        // 5. Create Seller Role scoped to this channel
        const rolePermissions = this.options.sellerPermissions || DEFAULT_SELLER_PERMISSIONS;
        const role = await this.roleService.create(adminCtx, {
            code: `seller-admin-${slug}`,
            description: `Rol de Vendedor/Almacenista - ${businessName}`,
            permissions: rolePermissions,
            channelIds: [channel.id],
        });

        // 6. Create Administrator and User
        const administrator = await this.administratorService.create(adminCtx, {
            firstName: input.administrator.firstName.trim(),
            lastName: input.administrator.lastName.trim(),
            emailAddress: input.administrator.emailAddress.trim(),
            password: input.administrator.password,
            roleIds: [role.id],
        });

        // 8. Create and persist SellerProfile
        const initialStatus = activateImmediately || this.options.autoApproveSellers
            ? SellerProfileStatus.ACTIVE
            : SellerProfileStatus.PENDING_APPROVAL;

        const profile = new SellerProfile({
            seller,
            channel,
            administrator,
            logo: logoAsset ?? null,
            businessName,
            slug,
            address: input.business.address.trim(),
            contactPhone: input.business.contactPhone.trim(),
            socialLinks: input.business.socialLinks || {},
            obligadoContabilidad: Boolean(input.tax.obligadoContabilidad),
            ruc: input.tax.ruc.trim(),
            taxContactPhone: input.tax.contactPhone.trim(),
            regimenSri: input.tax.regimenSri,
            calificacionArtesanalJnda: input.tax.calificacionArtesanalJnda?.trim() || null,
            adminFirstName: input.administrator.firstName.trim(),
            adminLastName: input.administrator.lastName.trim(),
            adminEmail: input.administrator.emailAddress.trim(),
            adminPhone: input.administrator.contactPhone.trim(),
            paymentModalities: input.paymentModalities,
            primaryBankAccount: input.primaryBankAccount,
            hasSecondaryAccount: Boolean(input.secondaryBankAccount),
            secondaryBankAccount: input.secondaryBankAccount || null,
            status: initialStatus,
            rejectionReason: null,
        });

        const savedProfile = await this.connection
            .getRepository(adminCtx, SellerProfile)
            .save(profile);

        await this.personalProfiles.save(adminCtx, administrator, { phone: profile.adminPhone, photoAssetId: input.administrator.photoAssetId });

        // ECOMM-134: evidencia de cada aceptación, con la IP y el navegador de la petición original.
        const receipts = consents.length
            ? await this.consents.record(adminCtx, ctx, savedProfile.id, { email: savedProfile.adminEmail.toLowerCase(), ruc: savedProfile.ruc }, consents)
            : [];

        // 9. Publish event
        await this.eventBus.publish(
            new SellerRegisteredEvent(
                ctx,
                savedProfile,
                seller,
                channel,
                administrator,
                input,
            ),
        );

        return {
            success: true,
            message: activateImmediately || this.options.autoApproveSellers
                ? 'Registro de vendedor completado y activado exitosamente.'
                : 'Registro de vendedor completado con éxito. Su cuenta se encuentra pendiente de aprobación.',
            profile: savedProfile,
            consents: receipts.map(receipt => ({ documentCode: receipt.documentCode, documentTitle: this.consents.document(receipt.documentCode)?.title ?? receipt.documentCode, acceptedAt: receipt.acceptedAt, evidenceHash: receipt.evidenceHash })),
        };
    }

    /**
     * ECOMM-134: una cuenta bancaria (institución y número) no puede ser de dos talleres. Los talleres rechazados no
     * cuentan, para que el mismo solicitante pueda volver a registrarse.
     */
    async assertBankAccountsAvailable(ctx: RequestContext, accounts: Array<BankAccount | null | undefined>, exceptProfileId?: ID) {
        const keys = accounts.filter((account): account is BankAccount => !!account?.accountNumber?.trim()).map(bankAccountKey);
        if (new Set(keys).size !== keys.length) throw new UserInputError('La cuenta secundaria debe ser distinta de la principal.');
        if (!keys.length) return;
        const taken = await this.takenBankAccountKeys(ctx, exceptProfileId);
        if (keys.some(key => taken.has(key))) {
            throw new UserInputError('Esta cuenta bancaria ya está registrada para otro taller. Revisa el número o usa otra cuenta.');
        }
    }

    /** ECOMM-184: slug en minúsculas, con letras, números y guiones. */
    normalizeSlug(value: string | null | undefined) {
        const slug = (value ?? '').trim().toLowerCase();
        if (!slug || slug.length > 255 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
            throw new UserInputError('El slug del negocio debe contener únicamente letras minúsculas, números y guiones (ejemplo: mi-tienda-artesanal).');
        }
        return slug;
    }

    /**
     * ECOMM-184: el slug no puede ser el actual ni uno anterior de otro taller (sus enlaces redirigen a ese taller), ni
     * el código o token de otro canal. El taller sí puede volver a uno de sus slugs anteriores.
     */
    async assertSlugAvailable(ctx: RequestContext, slug: string, exceptProfileId?: ID) {
        const profiles = await this.connection.getRepository(ctx, SellerProfile).find({ select: { id: true, slug: true, previousSlugs: true, channel: { id: true } }, relations: { channel: true } });
        const own = exceptProfileId === undefined ? undefined : profiles.find(profile => String(profile.id) === String(exceptProfileId));
        if (profiles.some(profile => profile !== own && (profile.slug === slug || (profile.previousSlugs ?? []).includes(slug)))) {
            throw new UserInputError(`El identificador URL (slug) "${slug}" ya está en uso. Por favor elija otro.`);
        }
        const channel = await this.connection.getRepository(ctx, Channel).findOne({ where: [{ code: slug }, { token: slug }] });
        if (channel && String(channel.id) !== String(own?.channel?.id)) {
            throw new UserInputError(`El código o token de canal "${slug}" ya existe en el sistema.`);
        }
    }

    /**
     * ECOMM-183: un celular del registro (negocio, tributario, administrador o WhatsApp) no puede ser de otro taller.
     * Dentro del mismo taller sí puede repetirse. Los rechazados no cuentan, como en las cuentas bancarias.
     */
    async assertPhonesAvailable(ctx: RequestContext, phones: Array<string | null | undefined>, exceptProfileId?: ID) {
        const wanted = new Set(phones.map(phoneKey).filter(Boolean));
        if (!wanted.size) return;
        const profiles = await this.connection.getRepository(ctx, SellerProfile).find({ select: { id: true, status: true, contactPhone: true, taxContactPhone: true, adminPhone: true, socialLinks: true } });
        for (const profile of profiles) {
            if (profile.status === SellerProfileStatus.REJECTED || (exceptProfileId !== undefined && String(profile.id) === String(exceptProfileId))) continue;
            const taken = sellerPhones(profile).find(phone => wanted.has(phoneKey(phone)));
            if (taken) throw new UserInputError(`El celular ${taken} ya está registrado para otro taller. Usa otro número.`);
        }
    }

    /**
     * ECOMM-136: el N.° de calificación artesanal JNDA no puede ser de dos talleres. Los rechazados no cuentan, como en
     * las cuentas bancarias.
     */
    async assertJndaAvailable(ctx: RequestContext, value: string | null | undefined, exceptProfileId?: ID) {
        if (!(await this.isJndaAvailable(ctx, value, exceptProfileId))) {
            throw new UserInputError('Este N.° de calificación artesanal JNDA ya está registrado para otro taller. Revisa el número.');
        }
    }

    /** Lo usan el registro y la edición del taller (ECOMM-176: ya no hay consulta pública). */
    async isJndaAvailable(ctx: RequestContext, value: string | null | undefined, exceptProfileId?: ID) {
        const key = jndaKey(value);
        if (!key || key.length > 40) return true;
        const profiles = await this.connection.getRepository(ctx, SellerProfile).find({ select: { id: true, status: true, calificacionArtesanalJnda: true }, where: { calificacionArtesanalJnda: Not(IsNull()) } });
        return !profiles.some(profile => profile.status !== SellerProfileStatus.REJECTED
            && (exceptProfileId === undefined || String(profile.id) !== String(exceptProfileId))
            && jndaKey(profile.calificacionArtesanalJnda) === key);
    }

    private async takenBankAccountKeys(ctx: RequestContext, exceptProfileId?: ID) {
        const profiles = await this.connection.getRepository(ctx, SellerProfile).find({ select: { id: true, status: true, primaryBankAccount: true, secondaryBankAccount: true } });
        const keys = new Set<string>();
        for (const profile of profiles) {
            if (profile.status === SellerProfileStatus.REJECTED || (exceptProfileId !== undefined && String(profile.id) === String(exceptProfileId))) continue;
            for (const account of [profile.primaryBankAccount, profile.secondaryBankAccount]) {
                if (account?.accountNumber?.trim()) keys.add(bankAccountKey(account));
            }
        }
        return keys;
    }

    async isEmailAvailable(emailAddress: string): Promise<boolean> {
        const email = emailAddress.trim().toLowerCase();
        if (!email) return false;
        const [user, administrator] = await Promise.all([
            this.connection.rawConnection.getRepository(User).findOne({
                where: { identifier: email },
            }),
            this.connection.rawConnection.getRepository(Administrator).findOne({
                where: { emailAddress: email },
            }),
        ]);
        return !user && !administrator;
    }

    /**
     * Validates business logic rules before creating entities:
     * - Passwords match and length
     * - Email not already taken
     * - Slug format and uniqueness
     * - Ecuadorian RUC validation (13 digits)
     * - Bank account required fields
     */
    private async validateRegistrationInput(
        ctx: RequestContext,
        input: RegisterSellerInput,
    ): Promise<void> {
        // Password validation
        if (!input.administrator.password || input.administrator.password.length < 8) {
            throw new UserInputError('La contraseña debe tener al menos 8 caracteres.');
        }
        if (input.administrator.password !== input.administrator.confirmPassword) {
            throw new UserInputError('La contraseña y su confirmación no coinciden.');
        }

        // Email format & uniqueness
        const email = input.administrator.emailAddress?.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email || !emailRegex.test(email)) {
            throw new UserInputError('El correo electrónico no es válido.');
        }

        if (!(await this.isEmailAvailable(email))) {
            // Auditoría S8: en la tienda pública el mensaje no confirma si el correo ya tiene cuenta.
            throw new UserInputError(
                ctx.apiType === 'admin'
                    ? 'Este correo ya está registrado. Usa otro correo para la cuenta administradora.'
                    : 'No pudimos registrar el taller con ese correo. Usa otro correo o, si ya tienes una cuenta, inicia sesión o recupera tu contraseña.',
            );
        }

        // Slug: formato y que no lo use otro taller, ni como slug anterior, ni otro canal (ECOMM-184).
        await this.assertSlugAvailable(ctx, this.normalizeSlug(input.business.slug));

        // RUC validation (Ecuador: 13 digits and SRI algorithm)
        this.validateEcuadorianRuc(input.tax.ruc);
        if (input.tax.calificacionArtesanalJnda?.trim()) {
            if (input.tax.calificacionArtesanalJnda.trim().length > 40) throw new UserInputError('El N.° de calificación artesanal JNDA admite hasta 40 caracteres.');
            await this.assertJndaAvailable(ctx, input.tax.calificacionArtesanalJnda);
        }

        // Celular validation (Ecuador: exactly 10 digits starting with 09, format "096 264 6958")
        input.business.contactPhone = this.validateAndFormatEcuadorianMobile(
            input.business.contactPhone,
            'de contacto del negocio',
        );
        input.tax.contactPhone = this.validateAndFormatEcuadorianMobile(
            input.tax.contactPhone,
            'de contacto tributario',
        );
        input.administrator.contactPhone = this.validateAndFormatEcuadorianMobile(
            input.administrator.contactPhone,
            'celular del administrador',
        );
        if (input.business.socialLinks?.whatsapp) {
            input.business.socialLinks.whatsapp = this.validateAndFormatEcuadorianMobile(
                input.business.socialLinks.whatsapp,
                'de WhatsApp',
            );
        }
        await this.assertPhonesAvailable(ctx, [input.business.contactPhone, input.tax.contactPhone, input.administrator.contactPhone, input.business.socialLinks?.whatsapp]);
        this.normalizeSocialLinks(input.business.socialLinks);

        // Modalidades de pago: al menos una; las billeteras deben ser de la lista (ECOMM-95).
        input.paymentModalities = this.normalizePaymentModalities(input.paymentModalities);

        // Primary bank account validation
        if (
            !input.primaryBankAccount ||
            !input.primaryBankAccount.bankName?.trim() ||
            !input.primaryBankAccount.accountNumber?.trim() ||
            !input.primaryBankAccount.accountType
        ) {
            throw new UserInputError(
                'Debe proporcionar todos los datos obligatorios de la cuenta bancaria principal (Institución, Tipo de Cuenta y Número de Cuenta).',
            );
        }
        if (input.primaryBankAccount.accountHolderId?.trim()) {
            this.validateEcuadorianIdentityDocument(input.primaryBankAccount.accountHolderId);
        }
        input.primaryBankAccount.bankName = await this.resolveActiveInstitutionName(ctx, input.primaryBankAccount.bankName);

        // Secondary bank account validation if provided
        if (input.secondaryBankAccount) {
            if (
                !input.secondaryBankAccount.bankName?.trim() ||
                !input.secondaryBankAccount.accountNumber?.trim() ||
                !input.secondaryBankAccount.accountType
            ) {
                throw new UserInputError(
                    'Si define una cuenta bancaria secundaria, debe incluir Institución, Tipo y Número de Cuenta.',
                );
            }
            if (input.secondaryBankAccount.accountHolderId?.trim()) {
                this.validateEcuadorianIdentityDocument(input.secondaryBankAccount.accountHolderId);
            }
            input.secondaryBankAccount.bankName = await this.resolveActiveInstitutionName(ctx, input.secondaryBankAccount.bankName);
        }
        await this.assertBankAccountsAvailable(ctx, [input.primaryBankAccount, input.secondaryBankAccount]);
    }

    /**
     * Nombre de catálogo de una institución financiera activa (ECOMM-95). Compara sin mayúsculas ni espacios de relleno,
     * como la lista pública `financialInstitutionNames`, y devuelve el nombre tal como está en el catálogo para que el
     * dashboard lo reconozca.
     */
    async resolveActiveInstitutionName(ctx: RequestContext, name: string): Promise<string> {
        const key = (value: string) => value.replace(/\s+/g, ' ').trim().toLocaleLowerCase('es');
        const wanted = key(name ?? '');
        const institutions = wanted
            ? await this.connection.getRepository(ctx, FinancialInstitution).find({ where: { active: true }, select: { id: true, name: true } })
            : [];
        const match = institutions.find(institution => key(institution.name) === wanted);
        if (!match) throw new UserInputError('Selecciona una institución financiera activa de la lista.');
        return match.name;
    }

    /** Modalidades con al menos una opción y solo billeteras conocidas, sin repetidas (ECOMM-95). */
    normalizePaymentModalities(modalities: PaymentModalities): PaymentModalities {
        const wallets = modalities?.billeterasDigitales ?? [];
        if (!wallets.every(isDigitalWalletCode)) throw new UserInputError('Selecciona billeteras digitales de la lista (DeUna o Peigo).');
        const normalized: PaymentModalities = {
            paypal: Boolean(modalities?.paypal),
            transferenciaBancaria: Boolean(modalities?.transferenciaBancaria),
            pagoEnLocal: Boolean(modalities?.pagoEnLocal),
            billeterasDigitales: declaredWallets(wallets),
        };
        if (!hasPaymentModality(normalized)) throw new UserInputError('Selecciona al menos una modalidad de pago.');
        return normalized;
    }

    /**
     * Valida las redes y guarda en `links` el enlace completo (ECOMM-95): acepta «@tutienda» o el enlace con o sin
     * https. WhatsApp se valida aparte y Google Maps debe ser un enlace de Google Maps.
     */
    normalizeSocialLinks(links?: SocialLinks): void {
        if (!links) return;
        for (const network of ['instagram', 'facebook', 'tiktok', 'website'] as const) {
            if (links[network] === undefined || links[network] === null) continue;
            const result = normalizeSocialLink(network, links[network]);
            if (!result.valid) throw new UserInputError(result.error);
            links[network] = result.value;
        }
        if (links.googleMaps?.trim() && !isGoogleMapsUrl(links.googleMaps)) {
            throw new UserInputError('El enlace de Google Maps debe iniciar con https:// y ser de google.com/maps, maps.google.com o maps.app.goo.gl.');
        }
    }

    validateEcuadorianIdentityDocument(document: string): void {
        const clean = document.replace(/\D/g, '');
        if (clean.length === 13) {
            this.validateEcuadorianRuc(clean);
            return;
        }
        if (clean.length !== 10 || !/\d{10}/.test(clean)) {
            throw new UserInputError('La cédula o RUC del titular debe tener 10 o 13 dígitos válidos.');
        }
        const province = Number(clean.slice(0, 2));
        const third = Number(clean[2]);
        if ((province < 1 || province > 24) && province !== 30 || third > 5) {
            throw new UserInputError('La cédula del titular no corresponde a un documento ecuatoriano válido.');
        }
        const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
        const sum = coefficients.reduce((total, coefficient, index) => {
            const result = Number(clean[index]) * coefficient;
            return total + (result >= 10 ? result - 9 : result);
        }, 0);
        if ((10 - sum % 10) % 10 !== Number(clean[9])) {
            throw new UserInputError('La cédula del titular no es válida.');
        }
    }

    /**
     * Valida un RUC ecuatoriano de 13 dígitos según las reglas oficiales del SRI:
     * - Exactamente 13 dígitos numéricos
     * - Código de provincia válido (01 a 24, o 30)
     * - Persona natural (tercer dígito 0 a 5, cédula con módulo 10 y establecimiento >= 001)
     * - Sociedad pública (tercer dígito 6, algoritmo módulo 11 y establecimiento >= 0001)
     * - Sociedad privada / jurídica (tercer dígito 9, algoritmo módulo 11 y establecimiento >= 001)
     */
    validateEcuadorianRuc(ruc: string): void {
        const clean = ruc?.trim();
        if (!clean || !/^\d{13}$/.test(clean)) {
            throw new UserInputError('El RUC debe tener exactamente 13 dígitos numéricos.');
        }

        const prov = parseInt(clean.substring(0, 2), 10);
        if ((prov < 1 || prov > 24) && prov !== 30) {
            throw new UserInputError(
                'Los dos primeros dígitos del RUC deben corresponder a una provincia válida del Ecuador (01 a 24).',
            );
        }

        const third = parseInt(clean.charAt(2), 10);
        const establishment = clean.substring(10, 13);

        // 1. Persona Natural (tercer dígito 0 a 5)
        if (third >= 0 && third <= 5) {
            if (establishment === '000') {
                throw new UserInputError('El código de establecimiento del RUC no puede ser 000 (generalmente 001).');
            }
            const coefs = [2, 1, 2, 1, 2, 1, 2, 1, 2];
            let sum = 0;
            for (let i = 0; i < 9; i++) {
                let mult = parseInt(clean.charAt(i), 10) * coefs[i];
                if (mult >= 10) mult -= 9;
                sum += mult;
            }
            const verifier = (10 - (sum % 10)) % 10;
            if (verifier !== parseInt(clean.charAt(9), 10)) {
                throw new UserInputError(
                    'El RUC de persona natural no es válido según los registros del SRI (dígito verificador de cédula incorrecto).',
                );
            }
            return;
        }

        // 2. Sociedad Pública (tercer dígito = 6)
        if (third === 6) {
            const estabPub = clean.substring(9, 13);
            if (estabPub === '0000') {
                throw new UserInputError('El código de establecimiento del RUC público no puede ser 0000.');
            }
            const coefs = [3, 2, 7, 6, 5, 4, 3, 2];
            let sum = 0;
            for (let i = 0; i < 8; i++) {
                sum += parseInt(clean.charAt(i), 10) * coefs[i];
            }
            const rem = sum % 11;
            const verifier = rem === 0 ? 0 : 11 - rem;
            if (verifier !== parseInt(clean.charAt(8), 10)) {
                throw new UserInputError(
                    'El RUC de entidad pública no es válido según el algoritmo del SRI.',
                );
            }
            return;
        }

        // 3. Sociedad Privada o Jurídica (tercer dígito = 9)
        if (third === 9) {
            if (establishment === '000') {
                throw new UserInputError('El código de establecimiento del RUC no puede ser 000 (generalmente 001).');
            }
            const coefs = [4, 3, 2, 7, 6, 5, 4, 3, 2];
            let sum = 0;
            for (let i = 0; i < 9; i++) {
                sum += parseInt(clean.charAt(i), 10) * coefs[i];
            }
            const rem = sum % 11;
            const verifier = rem === 0 ? 0 : 11 - rem;
            if (verifier !== parseInt(clean.charAt(9), 10)) {
                throw new UserInputError(
                    'El RUC de sociedad privada no es válido según el algoritmo del SRI.',
                );
            }
            return;
        }

        throw new UserInputError('El tercer dígito del RUC no es válido (debe ser 0-5 para personas naturales, 6 para públicas o 9 para privadas).');
    }

    /**
     * Valida y formatea un número de celular ecuatoriano:
     * - Debe tener exactamente 10 dígitos numéricos (máximo 10 caracteres)
     * - Debe iniciar con '09'
     * - Formatea al estándar "096 264 6958"
     */
    validateAndFormatEcuadorianMobile(phone: string, fieldName: string): string {
        if (!phone || typeof phone !== 'string') {
            throw new UserInputError(`El número de celular ${fieldName} es obligatorio.`);
        }
        const clean = phone.trim();
        const digits = clean.replace(/\D/g, '');

        if (digits.length !== 10) {
            throw new UserInputError(
                `El número de celular ${fieldName} debe tener exactamente 10 dígitos numéricos (máximo 10 caracteres) y seguir el formato "096 264 6958".`,
            );
        }

        if (!digits.startsWith('09')) {
            throw new UserInputError(
                `El número de celular ${fieldName} debe iniciar con el prefijo "09" de Ecuador.`,
            );
        }

        return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    }

    /**
     * Builds an elevated RequestContext with SuperAdmin privileges to ensure
     * Seller, Channel, Role, and Administrator creation succeed without permission errors
     * even when executed from an anonymous public Shop API request.
     */
    private async getSuperAdminContext(ctx: RequestContext): Promise<RequestContext> {
        const superadminIdentifier =
            this.configService.authOptions.superadminCredentials.identifier;

        const superAdminUser = await this.connection.rawConnection
            .getRepository(User)
            .findOne({
                where: { identifier: superadminIdentifier },
                relations: ['roles', 'roles.channels'],
            });

        return this.requestContextService.create({
            apiType: 'admin',
            user: superAdminUser ?? undefined,
        });
    }
}
