import gql from 'graphql-tag';

export const commonApiExtensions = gql`
    enum RegimenSri {
        GENERAL
        RIMPE_EMPRENDEDOR
        RIMPE_NEGOCIO_POPULAR
        OTRO
    }

    enum BankAccountType {
        AHORROS
        CORRIENTE
    }

    enum SellerProfileStatus {
        PENDING_APPROVAL
        ACTIVE
        REJECTED
        SUSPENDED
        BLOCKED
    }

    type SocialLinks {
        facebook: String
        instagram: String
        tiktok: String
        whatsapp: String
        website: String
        "Enlace de Google Maps del local (https)."
        googleMaps: String
    }

    input SocialLinksInput {
        facebook: String
        instagram: String
        tiktok: String
        whatsapp: String
        website: String
        googleMaps: String
    }

    type PaymentModalities {
        paypal: Boolean!
        transferenciaBancaria: Boolean!
        pagoEnLocal: Boolean!
        "Billeteras digitales que el taller declara aceptar (DEUNA, PEIGO). El QR o enlace se configura en «Cobros»."
        billeterasDigitales: [String!]!
    }

    input PaymentModalitiesInput {
        paypal: Boolean!
        transferenciaBancaria: Boolean!
        pagoEnLocal: Boolean!
        "Códigos de billetera (DEUNA, PEIGO). Si se omite al editar, se conservan las declaradas."
        billeterasDigitales: [String!]
    }

    type BankAccount {
        bankName: String!
        accountType: BankAccountType!
        accountNumber: String!
        accountHolderName: String
        accountHolderId: String
    }

    input BankAccountInput {
        bankName: String!
        accountType: BankAccountType!
        accountNumber: String!
        accountHolderName: String
        accountHolderId: String
    }

    type PublicSellerProfile implements Node {
        id: ID!
        createdAt: DateTime!
        updatedAt: DateTime!
        businessName: String!
        slug: String!
        address: String!
        contactPhone: String!
        socialLinks: SocialLinks
        paymentModalities: PaymentModalities!
        logo: Asset
        status: SellerProfileStatus!
    }

    "Largo del pie, en mm, que calza un número con la horma del taller (ECOMM-73)."
    type WorkshopSize {
        size: String!
        lengthMm: Int!
    }

    enum WorkshopBackgroundType {
        PRESET
        GRADIENT
        SOLID
        IMAGE
    }

    "Página pública del taller (ECOMM-68): valores guardados y colores ya resueltos."
    type WorkshopStorefront {
        backgroundType: WorkshopBackgroundType!
        backgroundPreset: String!
        gradientFrom: String!
        gradientTo: String!
        gradientAngle: Int!
        solidColor: String!
        backgroundImage: Asset
        "Oscurecimiento sobre la imagen de fondo, en porcentaje."
        overlayOpacity: Int!
        "CSS del fondo; nulo cuando el fondo es una imagen."
        backgroundCss: String
        "Color del texto sobre el fondo, con contraste suficiente."
        textColor: String!
        primaryColor: String!
        primaryForeground: String!
        accentColor: String!
        accentForeground: String!
        tagline: String!
        about: String!
        "Horario para la tienda, una línea por grupo de días."
        schedule: String!
        "Horario por días (ECOMM-139): from, to, open, close, saturday, sunday, holidays; nulo si es texto libre."
        scheduleRules: JSON
        showAddress: Boolean!
        showPhone: Boolean!
        showEmail: Boolean!
        showWhatsapp: Boolean!
        showSocial: Boolean!
        showWholesaleLink: Boolean!
        "Falso mientras el taller no haya guardado su personalización."
        configured: Boolean!
    }

    type PublicSellerProfileList implements PaginatedList {
        items: [PublicSellerProfile!]!
        totalItems: Int!
    }

    input SellerProfileFilterParameter {
        status: StringOperators
        slug: StringOperators
        businessName: StringOperators
    }

    input SellerProfileSortParameter {
        id: SortOrder
        createdAt: SortOrder
        updatedAt: SortOrder
        businessName: SortOrder
        slug: SortOrder
        status: SortOrder
    }

    input SellerProfileListOptions {
        skip: Int
        take: Int
        sort: SellerProfileSortParameter
        filter: SellerProfileFilterParameter
    }

    input BusinessDataInput {
        logoAssetId: ID
        name: String!
        slug: String!
        address: String!
        contactPhone: String!
        socialLinks: SocialLinksInput
    }

    input TaxDataInput {
        obligadoContabilidad: Boolean!
        ruc: String!
        contactPhone: String!
        regimenSri: RegimenSri!
        calificacionArtesanalJnda: String
    }

    input AdministratorDataInput {
        firstName: String!
        lastName: String!
        emailAddress: String!
        password: String!
        confirmPassword: String!
        contactPhone: String!
        photoAssetId: ID
    }

    input RegisterSellerInput {
        business: BusinessDataInput!
        tax: TaxDataInput!
        administrator: AdministratorDataInput!
        paymentModalities: PaymentModalitiesInput!
        primaryBankAccount: BankAccountInput!
        secondaryBankAccount: BankAccountInput
        "Aceptación de los documentos legales (ECOMM-134); obligatoria en la Shop API."
        consents: [LegalConsentInput!]
    }

    "Aceptación de un documento legal tal como lo vio el solicitante (ECOMM-134)."
    input LegalConsentInput {
        code: String!
        version: String!
        hash: String!
        accepted: Boolean!
        "Hora en que el navegador marcó la casilla."
        acceptedAt: DateTime
    }

    "Comprobante de una aceptación registrada: su huella permite verificarla (ECOMM-134)."
    type SellerConsentReceipt {
        documentCode: String!
        documentTitle: String!
        acceptedAt: DateTime!
        evidenceHash: String!
    }

    type RegisterSellerResult {
        success: Boolean!
        message: String!
        profile: PublicSellerProfile
        consents: [SellerConsentReceipt!]!
    }
`;
