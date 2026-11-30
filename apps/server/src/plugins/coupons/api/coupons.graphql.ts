import gql from 'graphql-tag';

export const couponsAdminApi = gql`
    "Producto de un cupón del taller (ECOMM-157)."
    type MarketplaceCouponProduct { id: ID! name: String! }

    "Cupón de descuento de un taller sobre sus productos (ECOMM-157)."
    type MarketplaceCoupon {
        id: ID!
        code: String!
        percent: Float!
        enabled: Boolean!
        endsAt: DateTime
        "Usos permitidos en total; nulo, sin límite."
        usageLimit: Int
        "Usos permitidos por cliente; nulo, sin límite."
        perCustomerUsageLimit: Int
        "Pedidos reservados que lo usaron."
        uses: Int!
        createdAt: DateTime!
        workshop: String!
        products: [MarketplaceCouponProduct!]!
    }

    input MarketplaceCouponInput {
        code: String!
        percent: Int!
        productIds: [ID!]!
        endsAt: DateTime
        usageLimit: Int
        perCustomerUsageLimit: Int
    }

    extend type Query {
        marketplaceCoupons: [MarketplaceCoupon!]!
        "Productos del taller del canal activo para elegir en un cupón."
        marketplaceCouponProducts(search: String): [MarketplaceCouponProduct!]!
    }

    extend type Mutation {
        createMarketplaceCoupon(input: MarketplaceCouponInput!): MarketplaceCoupon!
        setMarketplaceCouponEnabled(id: ID!, enabled: Boolean!): MarketplaceCoupon!
        deleteMarketplaceCoupon(id: ID!): Boolean!
    }
`;
