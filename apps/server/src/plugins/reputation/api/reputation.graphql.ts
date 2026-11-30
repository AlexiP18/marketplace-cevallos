import gql from 'graphql-tag';

const commonTypes = gql`
    enum ReputationTarget {
        SELLER
        CUSTOMER
    }

    enum ReputationStrikeStatus {
        "Vigente: cuenta para el máximo de 3."
        ACTIVE
        "Anulado por error, por el taller o por el GAD Cevallos."
        ANNULLED
        "Resuelto al restituir el acceso."
        RESOLVED
    }

    "Strike de reputación (ECOMM-152)."
    type ReputationStrike {
        id: ID!
        createdAt: DateTime!
        target: ReputationTarget!
        category: String!
        categoryLabel: String!
        reason: String!
        status: ReputationStrikeStatus!
        orderCode: String
        "SELLER: taller que lo recibe. CUSTOMER: taller que lo registró."
        workshopId: ID!
        workshopName: String!
        customerId: ID
        customerName: String
        closedAt: DateTime
        closedReason: String
    }
`;

export const reputationAdminApi = gql`
    ${commonTypes}

    type ReputationCategory {
        code: String!
        label: String!
    }

    type SellerReputation {
        sellerProfileId: ID!
        workshopName: String!
        slug: String!
        status: SellerProfileStatus!
        active: Int!
        max: Int!
        blocked: Boolean!
        total: Int!
        lastStrikeAt: DateTime
    }

    type CustomerReputation {
        customerId: ID!
        name: String!
        email: String!
        active: Int!
        max: Int!
        blocked: Boolean!
        total: Int!
        "Talleres distintos con strikes vigentes."
        workshops: Int!
        lastStrikeAt: DateTime
    }

    "Pedido del taller sobre el que se registraría un strike al cliente."
    type ReputationOrderPreview {
        orderId: ID!
        orderCode: String!
        state: String!
        customerId: ID!
        customerName: String!
        active: Int!
        max: Int!
        blocked: Boolean!
        alreadyStruck: Boolean!
    }

    input IssueSellerStrikeInput {
        sellerProfileId: ID!
        category: String!
        reason: String!
        orderCode: String
    }

    input IssueCustomerStrikeInput {
        orderCode: String!
        category: String!
        reason: String!
    }

    extend type Query {
        reputationCategories(target: ReputationTarget!): [ReputationCategory!]!
        "Solo el superadministrador (GAD Cevallos)."
        sellerReputations(search: String, onlyWithStrikes: Boolean): [SellerReputation!]!
        "Solo el superadministrador (GAD Cevallos): clientes con strikes."
        customerReputations(search: String): [CustomerReputation!]!
        "El superadministrador ve cualquiera; un taller, los suyos y los que registró a sus clientes."
        reputationStrikes(target: ReputationTarget!, sellerProfileId: ID, customerId: ID): [ReputationStrike!]!
        myWorkshopReputation: SellerReputation!
        reputationOrderPreview(orderCode: String!): ReputationOrderPreview!
    }

    extend type Mutation {
        "Solo el superadministrador. Con el tercer strike, el taller queda bloqueado."
        issueSellerStrike(input: IssueSellerStrikeInput!): ReputationStrike!
        "El taller, por un pedido suyo. Con el tercer strike (de cualquier taller), el cliente queda bloqueado."
        issueCustomerStrike(input: IssueCustomerStrikeInput!): ReputationStrike!
        annulReputationStrike(id: ID!, reason: String!): ReputationStrike!
        restoreSellerAccess(sellerProfileId: ID!, note: String!): SellerReputation!
        restoreCustomerAccess(customerId: ID!, note: String!): CustomerReputation!
    }
`;

export const reputationShopApi = gql`
    ${commonTypes}

    type MyReputation {
        active: Int!
        max: Int!
        remaining: Int!
        blocked: Boolean!
        strikes: [ReputationStrike!]!
    }

    extend type Query {
        "Reputación del cliente con sesión; null sin sesión."
        myReputation: MyReputation
    }
`;
