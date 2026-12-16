import gql from 'graphql-tag';

export const campaignsAdminApi = gql`
    "Decisión de un taller sobre una campaña (ECOMM-235)."
    type SeasonCampaignWorkshop { workshop: String! joined: Boolean! decidedAt: DateTime! }

    "Campaña de temporada del superadministrador, con talleres que se suman (ECOMM-235)."
    type SeasonCampaign {
        id: ID!
        name: String!
        "Descuento automático en los productos de los talleres sumados; nulo, sin descuento."
        percent: Int
        "Monto mínimo del carrito para el envío gratis; nulo, sin envío gratis."
        freeShippingMinimum: Money
        startsAt: DateTime!
        endsAt: DateTime!
        "Primer y último día, AAAA-MM-DD, en Ecuador."
        startsOn: String!
        endsOn: String!
        enabled: Boolean!
        "SCHEDULED, ACTIVE, PAUSED o ENDED."
        status: String!
        "Decisión del taller del canal activo; nulo, todavía no decide (y siempre nulo para el superadministrador)."
        joined: Boolean
        decidedAt: DateTime
        joinedCount: Int!
        "Talleres activos que todavía no deciden."
        pendingCount: Int!
        "Decisión de cada taller; vacío para un taller."
        workshops: [SeasonCampaignWorkshop!]!
    }

    input SeasonCampaignInput {
        name: String!
        percent: Int
        freeShippingMinimum: Int
        startsOn: String!
        endsOn: String!
    }

    extend type Query {
        seasonCampaigns: [SeasonCampaign!]!
        "Nombres de las campañas abiertas que el taller del canal activo no decidió; vacío para el superadministrador."
        pendingSeasonCampaigns: [String!]!
    }

    extend type Mutation {
        createSeasonCampaign(input: SeasonCampaignInput!): SeasonCampaign!
        updateSeasonCampaign(id: ID!, input: SeasonCampaignInput!): SeasonCampaign!
        setSeasonCampaignEnabled(id: ID!, enabled: Boolean!): SeasonCampaign!
        deleteSeasonCampaign(id: ID!): Boolean!
        "El taller del canal activo se suma (true) o no participa (false)."
        decideSeasonCampaign(id: ID!, joined: Boolean!): SeasonCampaign!
    }
`;

export const campaignsShopApi = gql`
    type SeasonCampaignOfferWorkshop { slug: String! name: String! }

    "Campaña vigente con talleres sumados (ECOMM-235)."
    type SeasonCampaignOffer {
        id: ID!
        name: String!
        percent: Int
        freeShippingMinimum: Money
        startsAt: DateTime!
        endsAt: DateTime!
        workshops: [SeasonCampaignOfferWorkshop!]!
    }

    extend type Query {
        activeSeasonCampaigns: [SeasonCampaignOffer!]!
    }
`;
