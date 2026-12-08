import gql from 'graphql-tag';
import { commonApiExtensions } from './common.graphql';

export const adminApiExtensions = gql`
    ${commonApiExtensions}

    type FinancialInstitution { id: ID! name: String! kind: String! ruc: String active: Boolean! }
    input SaveFinancialInstitutionInput { id: ID name: String! kind: String! ruc: String active: Boolean! }
    type AdministratorPersonalData { phone: String photo: Asset }
    input UpdateMyPersonalDataInput { phone: String photoAssetId: ID }

    enum WarehouseRole { ADMINISTRADOR BODEGUERO DESPACHADOR }
    type WarehouseUser { id: ID! firstName: String! lastName: String! emailAddress: String! role: WarehouseRole! owner: Boolean! }
    type WarehouseUsers { businessName: String! owner: WarehouseUser users: [WarehouseUser!]! }
    input SaveWarehouseUserInput { id: ID firstName: String! lastName: String! emailAddress: String! password: String role: WarehouseRole! }

    type SellerProfile implements Node {
        id: ID!
        createdAt: DateTime!
        updatedAt: DateTime!
        seller: Seller!
        channel: Channel!
        administrator: Administrator
        logo: Asset
        administratorPhoto: Asset
        "ECOMM-162: pedidos del taller que esperan el pago o están pagados sin despachar. Con alguno, no se puede suspender ni editar el taller."
        activeSales: Int!

        # 1. Datos Negocio
        businessName: String!
        slug: String!
        address: String!
        contactPhone: String!
        socialLinks: SocialLinks

        # 2. Datos Tributación (Ecuador / SRI / JNDA)
        obligadoContabilidad: Boolean!
        ruc: String!
        taxContactPhone: String!
        regimenSri: RegimenSri!
        calificacionArtesanalJnda: String

        # 3. Datos Administrador
        adminFirstName: String!
        adminLastName: String!
        adminEmail: String!
        adminPhone: String!

        # 4. Modalidades de Pago
        paymentModalities: PaymentModalities!

        # 5. Datos Bancarios
        primaryBankAccount: BankAccount!
        hasSecondaryAccount: Boolean!
        secondaryBankAccount: BankAccount

        # Estado y revisión
        status: SellerProfileStatus!
        rejectionReason: String
    }

    type SellerProfileList implements PaginatedList {
        items: [SellerProfile!]!
        totalItems: Int!
    }

    input UpdateSellerProfileBusinessInput {
        logoAssetId: ID
        name: String
        "ECOMM-184: slug nuevo de la tienda; el anterior redirige al nuevo."
        slug: String
        address: String
        contactPhone: String
        socialLinks: SocialLinksInput
    }

    input UpdateSellerProfileTaxInput {
        obligadoContabilidad: Boolean
        ruc: String
        contactPhone: String
        regimenSri: RegimenSri
        calificacionArtesanalJnda: String
    }

    input UpdateSellerProfileAdministratorInput {
        firstName: String
        lastName: String
        emailAddress: String
        contactPhone: String
        photoAssetId: ID
    }

    input UpdateSellerProfileInput {
        id: ID!
        business: UpdateSellerProfileBusinessInput
        tax: UpdateSellerProfileTaxInput
        administrator: UpdateSellerProfileAdministratorInput
        paymentModalities: PaymentModalitiesInput
        primaryBankAccount: BankAccountInput
        hasSecondaryAccount: Boolean
        secondaryBankAccount: BankAccountInput
    }

    "Evidencia de una aceptación de un documento legal del registro (ECOMM-134)."
    type SellerConsent {
        id: ID!
        documentCode: String!
        documentTitle: String!
        documentVersion: String!
        documentHash: String!
        subjectEmail: String!
        subjectRuc: String!
        acceptedAt: DateTime!
        clientAcceptedAt: DateTime
        ipAddress: String
        userAgent: String
        evidenceHash: String!
        "Verdadero si la huella recalculada con los datos guardados coincide con la registrada."
        verified: Boolean!
    }

    extend type Query {
        "Aceptaciones de términos y tratamiento de datos de un taller; solo para el superadministrador (ECOMM-134)."
        sellerProfileConsents(sellerProfileId: ID!): [SellerConsent!]!
        myAdministratorPersonalData: AdministratorPersonalData
        warehouseUsers: WarehouseUsers!
        financialInstitutions: [FinancialInstitution!]!
        """
        Lists all registered seller profiles with pagination, filtering and sorting.
        """
        sellerProfiles(options: SellerProfileListOptions): SellerProfileList!

        """
        Retrieves a single seller profile by ID.
        """
        sellerProfile(id: ID!): SellerProfile

        """
        Retrieves the seller profile belonging to the currently authenticated administrator.
        """
        currentSellerProfile: SellerProfile
        "ECOMM-195: guía de bienvenida del almacén; show solo es true para el dueño del taller activo que aún no la cerró."
        warehouseWelcome: WarehouseWelcome!

        """Preferencia de envío del almacén asociado al canal activo."""
        channelCombinedShippingPreference: Boolean

        """Returns whether an administrator email can be used for a new seller."""
        sellerEmailAvailable(email: String!): Boolean!

        """Billeteras digitales admitidas para cobrar con QR."""
        digitalWalletOptions: [DigitalWalletOption!]!

        """QR de billeteras del taller del canal activo."""
        currentSellerDigitalWallets: [SellerDigitalWallet!]!

        "Fondos predefinidos para la página del taller."
        workshopBackgroundPresets: [WorkshopBackgroundPreset!]!

        "Personalización de la página en la tienda del almacén del canal activo."
        currentWorkshopStorefront: CurrentWorkshopStorefront!

        "Tabla de tallas del almacén del canal activo."
        currentWorkshopSizeChart: CurrentWorkshopSizeChart!
    }

    type CurrentWorkshopSizeChart {
        sizes: [WorkshopSize!]!
        "Números de talla de los productos del almacén."
        productSizes: [String!]!
        "Falso mientras el almacén use la tabla de referencia (sizes trae esa tabla)."
        configured: Boolean!
    }

    input WorkshopSizeInput {
        size: String!
        lengthMm: Int!
    }

    type WorkshopBackgroundPreset {
        code: String!
        name: String!
        css: String!
        tone: String!
    }

    type CurrentWorkshopStorefront {
        sellerProfileId: ID!
        slug: String!
        businessName: String!
        storefront: WorkshopStorefront!
    }

    input UpdateWorkshopStorefrontInput {
        backgroundType: WorkshopBackgroundType
        backgroundPreset: String
        gradientFrom: String
        gradientTo: String
        gradientAngle: Int
        solidColor: String
        backgroundImageId: ID
        overlayOpacity: Int
        primaryColor: String
        accentColor: String
        tagline: String
        about: String
        schedule: String
        "Horario por días (ECOMM-139); nulo para borrarlo."
        scheduleRules: JSON
        showAddress: Boolean
        showPhone: Boolean
        showEmail: Boolean
        showWhatsapp: Boolean
        showSocial: Boolean
        showWholesaleLink: Boolean
    }

    type DigitalWalletOption {
        code: String!
        name: String!
    }

    "Billetera digital del taller: QR estático, enlace de pago que abre la app, o ambos (ECOMM-84)."
    type SellerDigitalWallet {
        wallet: String!
        name: String!
        qr: Asset
        paymentUrl: String
    }

    input SellerDigitalWalletInput {
        wallet: String!
        qrAssetId: ID
        "Enlace https de la billetera (DeUna, Peigo) que abre su app para pagar."
        paymentUrl: String
    }

    type WarehouseWelcome {
        show: Boolean!
        businessName: String
        "ECOMM-198: pasos de la guía de inicio y si ya tienen datos; vacío para quien no es el dueño del taller."
        steps: [WarehouseWelcomeStep!]!
    }

    type WarehouseWelcomeStep {
        "profile, storefront, wallets, shipping, catalog, product, stock o team, en el orden de la guía."
        key: String!
        done: Boolean!
    }

    extend type Mutation {
        "ECOMM-195: el dueño del taller cerró la guía de bienvenida."
        completeWarehouseWelcome: Boolean!
        """Sustituye las billeteras digitales (QR y enlace de pago) del taller del canal activo."""
        setCurrentSellerDigitalWallets(wallets: [SellerDigitalWalletInput!]!): [SellerDigitalWallet!]!
        setChannelCombinedShippingPreference(enabled: Boolean!): Boolean!
        "Guarda la personalización de la página en la tienda del almacén del canal activo."
        updateCurrentWorkshopStorefront(input: UpdateWorkshopStorefrontInput!): CurrentWorkshopStorefront!
        "Sustituye la tabla de tallas del almacén del canal activo."
        updateCurrentWorkshopSizeChart(sizes: [WorkshopSizeInput!]!): CurrentWorkshopSizeChart!
        "Borra la tabla propia del almacén: vuelve a la tabla de referencia."
        resetCurrentWorkshopSizeChart: CurrentWorkshopSizeChart!
        updateMyAdministratorPersonalData(input: UpdateMyPersonalDataInput!): AdministratorPersonalData!
        saveWarehouseUser(input: SaveWarehouseUserInput!): WarehouseUser!
        removeWarehouseUser(id: ID!): Boolean!
        saveFinancialInstitution(input: SaveFinancialInstitutionInput!): FinancialInstitution!
        """Creates and activates a seller with its channel, role and administrator."""
        createSellerProfile(input: RegisterSellerInput!): SellerProfile!

        """
        Updates an existing seller profile.
        """
        updateSellerProfile(input: UpdateSellerProfileInput!): SellerProfile!

        """
        Approves a pending seller profile and marks it as ACTIVE.
        """
        approveSellerProfile(id: ID!): SellerProfile!

        """
        Rejects a seller profile with a reason.
        """
        rejectSellerProfile(id: ID!, reason: String): SellerProfile!

        """
        Suspends an active seller profile with a reason.
        """
        suspendSellerProfile(id: ID!, reason: String): SellerProfile!
    }
`;
