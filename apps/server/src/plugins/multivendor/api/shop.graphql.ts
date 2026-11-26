import gql from 'graphql-tag';
import { commonApiExtensions } from './common.graphql';

export const shopApiExtensions = gql`
    ${commonApiExtensions}

    extend type Query {
        """
        Retrieves a public store/vendor profile by its unique URL slug.
        """
        sellerProfileBySlug(slug: String!): PublicSellerProfile

        """
        Lists all active vendor profiles for marketplace storefront discovery.
        """
        activeSellerProfiles(options: SellerProfileListOptions): PublicSellerProfileList!

        "WhatsApp de los talleres dueños de hasta 100 productos; omite los que no tienen un número para mostrar."
        productWorkshopContacts(productIds: [ID!]!): [ProductWorkshopContact!]!

        "Taller dueño de hasta 100 productos publicados, para mostrarlo en las tarjetas (ECOMM-117)."
        productWorkshops(productIds: [ID!]!): [ProductWorkshop!]!

        "Productos publicados de cada taller activo; los talleres sin productos no aparecen."
        workshopProductCounts: [WorkshopProductCount!]!

        "Nombres de las instituciones financieras activas, para sugerirlas en el comprobante de transferencia."
        financialInstitutionNames: [String!]!

        "Tablas de tallas de los talleres dueños de hasta 100 productos; los talleres sin tabla propia reciben la de referencia."
        productSizeCharts(productIds: [ID!]!): [ProductSizeChart!]!

        "Tabla de tallas de referencia general (medidas promedio del 20 al 45)."
        referenceSizeChart: [WorkshopSize!]!

        "Documentos que se aceptan al registrar un taller, en orden, con su versión y huella (ECOMM-134)."
        sellerLegalDocuments: [LegalDocument!]!

        "Un documento legal público, por ejemplo PERSONAL_DATA_POLICY (ECOMM-134)."
        legalDocument(code: String!): LegalDocument

        "Falso si la cuenta (institución y número) ya es de otro taller; el registro lo vuelve a comprobar (ECOMM-134)."
        sellerBankAccountAvailable(bankName: String!, accountNumber: String!): Boolean!

        "Falso si el N.° de calificación artesanal JNDA ya es de otro taller; el registro lo vuelve a comprobar (ECOMM-136)."
        sellerJndaAvailable(value: String!): Boolean!
    }

    "Documento legal versionado (ECOMM-134). Cada página es una lista de bloques: heading, paragraph, list o link."
    type LegalDocument {
        code: String!
        version: String!
        title: String!
        acceptLabel: String!
        hash: String!
        pages: JSON!
    }

    type ProductWorkshop {
        productId: ID!
        workshopSlug: String!
        workshopName: String!
    }

    type WorkshopProductCount {
        workshopSlug: String!
        products: Int!
    }

    type ProductSizeChart {
        productId: ID!
        workshopName: String!
        sizes: [WorkshopSize!]!
        "Verdadero si el taller no publicó su tabla y se usa la tabla de referencia general."
        isReference: Boolean!
    }

    "WhatsApp del taller dueño de un producto, para pedir información (ECOMM-72)."
    type ProductWorkshopContact {
        productId: ID!
        workshopSlug: String!
        workshopName: String!
        "Celular de Ecuador en formato internacional sin «+», por ejemplo 593962646958."
        whatsapp: String!
    }

    extend type Product {
        "Taller público dueño del producto; nulo si no tiene un único taller activo."
        workshop: PublicSellerProfile
    }

    extend type PublicSellerProfile {
        "Personalización de la página del taller; nula si no la configuró."
        storefront: WorkshopStorefront
        "Correo de contacto del taller; nulo si el taller lo ocultó en su página (ECOMM-121)."
        contactEmail: String
    }

    extend type Mutation {
        """
        Public mutation for new vendors/almacenistas to register into the marketplace.
        Automatically orchestrates Seller, Channel, Role, Administrator and SellerProfile creation.
        """
        registerSeller(input: RegisterSellerInput!): RegisterSellerResult!
    }
`;
