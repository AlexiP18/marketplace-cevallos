import gql from 'graphql-tag';

const shared = gql`
    type ShippingCarrierRate { zone: String! includedKg: Float! basePrice: Int! extraKgPrice: Int! days: String! }
`;

export const shippingAdminApi = gql`
    ${shared}
    type ShippingCarrier {
        id: ID!
        baseCarrierId: ID
        name: String!
        service: String!
        phone: String!
        email: String!
        website: String!
        trackingUrl: String!
        notes: String!
        active: Boolean!
        rates: [ShippingCarrierRate!]!
    }
    type WarehouseShippingSettings { originProvince: String! originCanton: String! defaultPairWeightKg: Float! communityShipping: Boolean! }
    type WarehouseShipping {
        "true en el canal del marketplace: se edita la lista base (solo superadministrador)."
        isBase: Boolean!
        settings: WarehouseShippingSettings
        carriers: [ShippingCarrier!]!
        baseCarriers: [ShippingCarrier!]!
    }
    input ShippingCarrierRateInput { zone: String! includedKg: Float! basePrice: Int! extraKgPrice: Int! days: String! }
    input ShippingCarrierInput {
        id: ID
        name: String!
        service: String
        phone: String
        email: String
        website: String
        trackingUrl: String
        notes: String
        active: Boolean
        rates: [ShippingCarrierRateInput!]!
    }
    input WarehouseShippingSettingsInput { originProvince: String! originCanton: String! defaultPairWeightKg: Float! communityShipping: Boolean! }
    type ShippingNotification { id: ID! createdAt: DateTime! kind: String! title: String! body: String! communityShipmentId: ID readAt: DateTime }
    type CommunityShipmentParticipant { channelId: ID! workshop: String! weightKg: Float! share: Int! handedOver: Boolean! }
    type CommunityShipmentMessage { id: ID! createdAt: DateTime! channelId: ID! author: String! body: String! }
    type CommunityShipment {
        id: ID!
        createdAt: DateTime!
        orderCode: String!
        consolidatorChannelId: ID!
        isConsolidator: Boolean!
        carrierName: String!
        carrierPhone: String!
        trackingUrl: String!
        destination: String!
        totalWeightKg: Float!
        cost: Int!
        status: String!
        trackingCode: String!
        participants: [CommunityShipmentParticipant!]!
        messages: [CommunityShipmentMessage!]
    }
    extend type Query {
        "Envíos del almacén activo, o la lista base en el canal del marketplace (ECOMM-118)."
        warehouseShipping: WarehouseShipping!
        "Avisos del almacén activo (los 100 más recientes)."
        shippingNotifications: [ShippingNotification!]!
        unreadShippingNotifications: Int!
        "Envíos comunitarios en los que participa el almacén activo."
        communityShipments: [CommunityShipment!]!
        communityShipment(id: ID!): CommunityShipment!
    }
    extend type Mutation {
        saveWarehouseShippingSettings(input: WarehouseShippingSettingsInput!): WarehouseShipping!
        saveShippingCarrier(input: ShippingCarrierInput!): ShippingCarrier!
        deleteShippingCarrier(id: ID!): Boolean!
        importBaseShippingCarrier(baseCarrierId: ID!): ShippingCarrier!
        "Marca como leídos los avisos indicados, o todos si no se indica ninguno. Devuelve los no leídos."
        markShippingNotificationsRead(ids: [ID!]): Int!
        sendCommunityShipmentMessage(id: ID!, body: String!): CommunityShipment!
        setCommunityShipmentHandover(id: ID!, handedOver: Boolean!): CommunityShipment!
        markCommunityShipmentShipped(id: ID!, trackingCode: String!): CommunityShipment!
    }
`;

export const shippingShopApi = gql`
    type MarketplaceShippingOption { carrierId: ID! name: String! service: String! days: String! price: Int! consolidatorChannelId: ID! consolidator: String! }
    type MarketplaceShippingGroup { channelId: ID! workshop: String! communityShipping: Boolean! weightKg: Float! zone: String zoneLabel: String! options: [MarketplaceShippingOption!]! }
    type MarketplaceCommunityShipping { weightKg: Float! options: [MarketplaceShippingOption!]! }
    type MarketplaceShippingChoice { channelId: ID! carrierId: ID! }
    type MarketplaceShippingSelection { community: Boolean! choices: [MarketplaceShippingChoice!]! }
    type MarketplaceShippingQuote {
        "PER_WORKSHOP: un envío por taller. COMMUNITY: todos los talleres del carrito tienen envío comunitario."
        mode: String!
        hasDestination: Boolean!
        groups: [MarketplaceShippingGroup!]!
        community: MarketplaceCommunityShipping
        selected: MarketplaceShippingSelection
    }
    input MarketplaceShippingChoiceInput { channelId: ID! carrierId: ID! }
    input MarketplaceShippingInput { community: Boolean! choices: [MarketplaceShippingChoiceInput!]! }
    extend type Query {
        "Opciones de envío del carrito activo según la dirección, el peso y los transportistas de cada taller (ECOMM-118)."
        marketplaceShippingOptions: MarketplaceShippingQuote
    }
    extend type Mutation {
        "Guarda el envío elegido y asigna «Envío por taller» al carrito activo."
        setMarketplaceShipping(input: MarketplaceShippingInput!): MarketplaceShippingQuote!
    }
`;
