import gql from 'graphql-tag';

const shared = gql`
    type ShippingCarrierRate { zone: String! includedKg: Float! basePrice: Int! extraKgPrice: Int! days: String! }
`;

export const shippingAdminApi = gql`
    ${shared}
    type ShippingCarrier {
        id: ID!
        baseCarrierId: ID
        "COURIER (operadora), BUS (cooperativa de bus) u OWN_DELIVERY (entrega propia del taller), ECOMM-138."
        kind: String!
        logo: Asset
        name: String!
        service: String!
        phone: String!
        mobilePhone: String!
        whatsapp: String!
        email: String!
        website: String!
        trackingUrl: String!
        notes: String!
        active: Boolean!
        rates: [ShippingCarrierRate!]!
        "En un almacén: si lo ofrece en el checkout."
        offered: Boolean!
        "En un almacén: entrega propia con las tarifas del almacén."
        customRates: Boolean!
        "Entrega propia de un almacén (ECOMM-150): destinos a los que entrega y su costo. Sin destinos, usa la tarifa por zona."
        coverage: [ShippingCoverageArea!]
    }
    type WarehouseShippingSettings { originProvince: String! originCanton: String! defaultPairWeightKg: Float! communityShipping: Boolean! }
    type WarehouseShipping {
        "true en el canal del marketplace: se edita la lista base (solo superadministrador)."
        isBase: Boolean!
        settings: WarehouseShippingSettings
        "En un almacén: la lista base con su preferencia y su entrega propia."
        carriers: [ShippingCarrier!]!
        baseCarriers: [ShippingCarrier!]!
        "Cantones de Tungurahua para el origen (ECOMM-138)."
        cantons: [String!]!
    }
    type CommunityRotationMember { channelId: ID! workshop: String! servedThisRound: Boolean! lastTurnAt: DateTime isCurrentChannel: Boolean! }
    "Rotación del envío comunitario: ciclo actual y almacenes adscritos (ECOMM-138)."
    type CommunityShippingRotation { round: Int! members: [CommunityRotationMember!]! "Almacén al que le toca el siguiente turno (ECOMM-150)." next: CommunityRotationMember }
    "Destino de la entrega propia (ECOMM-150): la provincia entera si canton es nulo. Costo en centavos (0 = gratis)."
    type ShippingCoverageArea { province: String! provinceLabel: String! canton: String price: Int! days: String! }
    input ShippingCoverageAreaInput { province: String! canton: String price: Int! days: String }
    input ShippingCarrierRateInput { zone: String! includedKg: Float! basePrice: Int! extraKgPrice: Int! days: String! }
    input ShippingCarrierInput {
        id: ID
        name: String!
        kind: String
        logoAssetId: ID
        service: String
        phone: String
        mobilePhone: String
        whatsapp: String
        email: String
        website: String
        trackingUrl: String
        notes: String
        active: Boolean
        rates: [ShippingCarrierRateInput!]!
    }
    input WarehouseShippingSettingsInput { originProvince: String originCanton: String! "ECOMM-198: opcional; sin él se conserva el peso guardado." defaultPairWeightKg: Float communityShipping: Boolean }
    type ShippingNotification { id: ID! createdAt: DateTime! kind: String! title: String! body: String! communityShipmentId: ID "Pedido del taller (ECOMM-144)." orderId: ID readAt: DateTime }
    type CommunityShipmentParticipant {
        channelId: ID! workshop: String! weightKg: Float! share: Int! handedOver: Boolean!
        "Estado del pedido del taller en el detalle del envío: AWAITING_PAYMENT, PAID, SHIPPED o CANCELLED; null sin pedido (ECOMM-193)."
        orderState: String
    }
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
        "Pedido del almacén activo en este envío, en el detalle (ECOMM-193)."
        ownOrderId: ID
    }
    extend type Query {
        "Envíos del almacén activo, o la lista base en el canal del marketplace (ECOMM-118)."
        warehouseShipping: WarehouseShipping!
        "Avisos del almacén activo (los 100 más recientes)."
        shippingNotifications: [ShippingNotification!]!
        unreadShippingNotifications: Int!
        "Avisos de pedidos sin leer posteriores a afterId (compra nueva, comprobante, pago), para el modal del dashboard (ECOMM-144)."
        warehouseOrderNotices(afterId: ID): [ShippingNotification!]!
        "Envíos comunitarios en los que participa el almacén activo."
        communityShipments: [CommunityShipment!]!
        communityShipment(id: ID!): CommunityShipment!
        communityShippingRotation: CommunityShippingRotation!
    }
    extend type Mutation {
        saveWarehouseShippingSettings(input: WarehouseShippingSettingsInput!): WarehouseShipping!
        saveShippingCarrier(input: ShippingCarrierInput!): ShippingCarrier!
        deleteShippingCarrier(id: ID!): Boolean!
        setCommunityShipping(enabled: Boolean!): WarehouseShipping!
        setShippingCarrierOffered(carrierId: ID!, offered: Boolean!): WarehouseShipping!
        "Tarifas de la entrega propia del almacén; una lista vacía vuelve a las de la lista base."
        saveOwnDeliveryRates(carrierId: ID!, rates: [ShippingCarrierRateInput!]!): WarehouseShipping!
        "ECOMM-150: provincias o cantones a los que el almacén entrega por su cuenta, con su costo o gratis."
        saveOwnDeliveryCoverage(carrierId: ID!, coverage: [ShippingCoverageAreaInput!]!): WarehouseShipping!
        "Marca como leídos los avisos indicados, o todos si no se indica ninguno. Devuelve los no leídos."
        markShippingNotificationsRead(ids: [ID!]): Int!
        sendCommunityShipmentMessage(id: ID!, body: String!): CommunityShipment!
    }
`;

export const shippingShopApi = gql`
    type MarketplaceShippingOption {
        carrierId: ID! name: String! service: String! days: String! price: Int!
        "COURIER, BUS u OWN_DELIVERY (ECOMM-138)."
        kind: String!
        logo: Asset
        "Envío comunitario: nulo, lo consolida el almacén de turno al reservar (ECOMM-138); con la entrega propia, el taller que la hace (ECOMM-156)."
        consolidatorChannelId: ID
        consolidator: String
        "ECOMM-160: WhatsApp del taller que hace la entrega propia."
        consolidatorWhatsapp: String
    }
    "inCommunity: el taller va en el envío comunitario del carrito (ECOMM-156)."
    type MarketplaceShippingGroup { channelId: ID! workshop: String! communityShipping: Boolean! inCommunity: Boolean! weightKg: Float! zone: String zoneLabel: String! options: [MarketplaceShippingOption!]! }
    "ECOMM-160: taller del envío comunitario y su WhatsApp (593…), para coordinar o preguntar por el envío."
    type MarketplaceCommunityContact { channelId: ID! workshop: String! whatsapp: String }
    "channelIds: talleres del grupo comunitario (ECOMM-156). turn: a quién le toca el siguiente turno de la rotación; se confirma al reservar (ECOMM-160)."
    type MarketplaceCommunityShipping { weightKg: Float! channelIds: [ID!]! options: [MarketplaceShippingOption!]! turn: MarketplaceCommunityContact }
    type MarketplaceShippingChoice { channelId: ID! carrierId: ID! }
    type MarketplaceShippingSelection { community: Boolean! choices: [MarketplaceShippingChoice!]! }
    type MarketplaceShippingQuote {
        "PER_WORKSHOP: un envío por taller. COMMUNITY: todos los talleres van en el envío comunitario. MIXED: los que lo tienen activado van juntos y los demás por separado (ECOMM-156)."
        mode: String!
        hasDestination: Boolean!
        groups: [MarketplaceShippingGroup!]!
        community: MarketplaceCommunityShipping
        selected: MarketplaceShippingSelection
    }
    "Envío de un pedido reservado por taller (ECOMM-140): transportista y parte del costo. ECOMM-160: consolidatorWhatsapp, el WhatsApp del taller de turno del envío comunitario."
    type OrderShippingDetail { channelId: ID! workshop: String! carrier: String! kind: String! logo: Asset price: Int! community: Boolean! consolidator: String consolidatorWhatsapp: String }
    extend type Order {
        "Transportista y costo de cada taller del pedido, desde que se reservó; vacío antes."
        marketplaceShippingDetails: [OrderShippingDetail!]!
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
