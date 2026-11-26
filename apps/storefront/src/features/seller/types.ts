export type RegimenSri = 'GENERAL' | 'RIMPE_EMPRENDEDOR' | 'RIMPE_NEGOCIO_POPULAR' | 'OTRO';
export type BankAccountType = 'AHORROS' | 'CORRIENTE';
export type SellerProfileStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';

export interface SocialLinksInput {
    facebook?: string;
    instagram?: string;
    tiktok?: string;
    whatsapp?: string;
    website?: string;
}

export interface BusinessDataInput {
    name: string;
    slug: string;
    address: string;
    contactPhone: string;
    socialLinks?: SocialLinksInput;
    logoAssetId?: string;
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
}

export interface PaymentModalitiesInput {
    paypal: boolean;
    transferenciaBancaria: boolean;
    pagoEnLocal: boolean;
    /** Billeteras declaradas (ECOMM-95): DEUNA, PEIGO. */
    billeterasDigitales: Array<'DEUNA' | 'PEIGO'>;
}

export interface BankAccountInput {
    bankName: string;
    accountType: BankAccountType;
    accountNumber: string;
    accountHolderName?: string;
    accountHolderId?: string;
}

export interface RegisterSellerInput {
    business: BusinessDataInput;
    tax: TaxDataInput;
    administrator: AdministratorDataInput;
    paymentModalities: PaymentModalitiesInput;
    primaryBankAccount: BankAccountInput;
    secondaryBankAccount?: BankAccountInput;
    /** ECOMM-134: aceptación de los tres documentos legales, con la hora en que se marcó cada casilla. */
    consents: LegalConsentInput[];
}

export interface LegalConsentInput {
    code: string;
    version: string;
    hash: string;
    accepted: boolean;
    acceptedAt: string;
}

/** Comprobante de una aceptación registrada en el servidor (ECOMM-134). */
export interface SellerConsentReceipt {
    documentCode: string;
    documentTitle: string;
    acceptedAt: string;
    evidenceHash: string;
}

export interface RegisteredSellerProfile {
    id: string;
    businessName: string;
    slug: string;
    address: string;
    contactPhone: string;
    status: SellerProfileStatus;
    paymentModalities: {
        paypal: boolean;
        transferenciaBancaria: boolean;
        pagoEnLocal: boolean;
        billeterasDigitales: string[];
    };
}

export interface RegisterSellerResult {
    success: boolean;
    message: string;
    profile?: RegisteredSellerProfile;
    consents?: SellerConsentReceipt[];
    error?: string;
}
