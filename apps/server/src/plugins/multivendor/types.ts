import type { DigitalWalletCode } from './digital-wallets';
import { CurrencyCode, LanguageCode, Permission } from '@vendure/core';

export enum RegimenSri {
    GENERAL = 'GENERAL',
    RIMPE_EMPRENDEDOR = 'RIMPE_EMPRENDEDOR',
    RIMPE_NEGOCIO_POPULAR = 'RIMPE_NEGOCIO_POPULAR',
    OTRO = 'OTRO',
}

export enum BankAccountType {
    AHORROS = 'AHORROS',
    CORRIENTE = 'CORRIENTE',
}

export enum SellerProfileStatus {
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    ACTIVE = 'ACTIVE',
    REJECTED = 'REJECTED',
    SUSPENDED = 'SUSPENDED',
    /** ECOMM-152: tercer strike. Solo el GAD Cevallos restituye el acceso (Reputación). */
    BLOCKED = 'BLOCKED',
}

export interface SocialLinks {
    facebook?: string;
    instagram?: string;
    tiktok?: string;
    whatsapp?: string;
    website?: string;
    /** Enlace de Google Maps del local (ECOMM-76). */
    googleMaps?: string;
}

export interface PaymentModalities {
    paypal: boolean;
    transferenciaBancaria: boolean;
    pagoEnLocal: boolean;
    /** Billeteras declaradas en el registro o la edición (ECOMM-95); ausente en perfiles anteriores. */
    billeterasDigitales?: DigitalWalletCode[];
}

/** Al menos una modalidad: PayPal, transferencia, pago en local o una billetera declarada. */
export function hasPaymentModality(modalities: Partial<PaymentModalities>): boolean {
    return Boolean(modalities.paypal || modalities.transferenciaBancaria || modalities.pagoEnLocal || modalities.billeterasDigitales?.length);
}

export interface BankAccount {
    bankName: string;
    accountType: BankAccountType;
    accountNumber: string;
    accountHolderName?: string;
    accountHolderId?: string;
}

export interface MultivendorPluginOptions {
    /**
     * If true, newly registered sellers are automatically marked as ACTIVE.
     * If false, they will have status PENDING_APPROVAL until an administrator approves them.
     * Default: false
     */
    autoApproveSellers?: boolean;

    /**
     * Custom permissions for the generated seller role.
     * If omitted, default seller management permissions will be granted.
     */
    sellerPermissions?: Permission[];

    /**
     * Default currency for new seller channels. Falls back to default channel currency.
     */
    defaultCurrencyCode?: CurrencyCode;

    /**
     * Default language for new seller channels. Falls back to default channel language.
     */
    defaultLanguageCode?: LanguageCode;
}

export interface BusinessDataInput {
    logoAssetId?: string | number;
    name: string;
    slug: string;
    address: string;
    contactPhone: string;
    socialLinks?: SocialLinks;
}

export interface TaxDataInput {
    obligadoContabilidad: boolean;
    ruc: string;
    contactPhone: string;
    regimenSri: RegimenSri;
    calificacionArtesanalJnda?: string;
}

export interface AdministratorDataInput {
    firstName: string;
    lastName: string;
    emailAddress: string;
    password: string;
    confirmPassword: string;
    contactPhone: string;
    photoAssetId?: string | number | null;
}

export interface RegisterSellerInput {
    business: BusinessDataInput;
    tax: TaxDataInput;
    administrator: AdministratorDataInput;
    paymentModalities: PaymentModalities;
    primaryBankAccount: BankAccount;
    secondaryBankAccount?: BankAccount;
    /** ECOMM-134: aceptación de los documentos legales; obligatoria en la Shop API. */
    consents?: LegalConsentInput[] | null;
}

/** ECOMM-134: aceptación de un documento legal tal como lo vio el solicitante. */
export interface LegalConsentInput {
    code: string;
    version: string;
    hash: string;
    accepted: boolean;
    /** Hora en que el navegador marcó la casilla (ISO). */
    acceptedAt?: string | null;
}

export interface UpdateSellerProfileInput {
    id: string | number;
    business?: Partial<Omit<BusinessDataInput, 'logoAssetId'>> & { logoAssetId?: string | number | null };
    tax?: Partial<TaxDataInput>;
    administrator?: Partial<Omit<AdministratorDataInput, 'password' | 'confirmPassword'>>;
    paymentModalities?: Partial<PaymentModalities>;
    primaryBankAccount?: Partial<BankAccount>;
    hasSecondaryAccount?: boolean;
    secondaryBankAccount?: Partial<BankAccount>;
}
