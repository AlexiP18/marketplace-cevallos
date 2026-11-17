import gql from 'graphql-tag';

const commonReviewTypes = gql`
    enum ReviewKind {
        PRODUCT
        WORKSHOP
    }

    enum ReviewStatus {
        PUBLISHED
        HIDDEN
    }

    "Reseña de un producto o de un taller (ECOMM-78). El autor se muestra como «María S.»."
    type MarketplaceReview {
        id: ID!
        kind: ReviewKind!
        rating: Int!
        title: String!
        body: String!
        authorName: String!
        "Respuesta pública del taller."
        response: String
        respondedAt: DateTime
        createdAt: DateTime!
        updatedAt: DateTime!
        productId: ID
        productName: String
        productSlug: String
        workshopName: String!
        workshopSlug: String!
    }

    type MarketplaceReviewList {
        items: [MarketplaceReview!]!
        totalItems: Int!
    }

    input ReviewPageOptions {
        skip: Int
        take: Int
    }
`;

export const reviewsShopApi = gql`
    ${commonReviewTypes}

    type ReviewSummary {
        average: Float!
        count: Int!
        "Cantidad por estrellas: índice 0 = 1 estrella, índice 4 = 5 estrellas."
        distribution: [Int!]!
    }

    "Reseña propia del cliente, con su estado de moderación."
    type MyReview {
        id: ID!
        rating: Int!
        title: String!
        body: String!
        status: ReviewStatus!
        hiddenReason: String
        updatedAt: DateTime!
    }

    type ReviewEligibility {
        canReview: Boolean!
        "LOGIN_REQUIRED, NOT_PURCHASED o UNAVAILABLE."
        reason: String
        myReview: MyReview
    }

    input SubmitProductReviewInput {
        productId: ID!
        rating: Int!
        title: String
        body: String!
    }

    input SubmitWorkshopReviewInput {
        workshopSlug: String!
        rating: Int!
        body: String!
    }

    extend type Query {
        productReviews(productId: ID!, options: ReviewPageOptions): MarketplaceReviewList!
        productReviewSummary(productId: ID!): ReviewSummary!
        productReviewEligibility(productId: ID!): ReviewEligibility!
        workshopReviews(workshopSlug: String!, options: ReviewPageOptions): MarketplaceReviewList!
        workshopReviewSummary(workshopSlug: String!): ReviewSummary!
        workshopReviewEligibility(workshopSlug: String!): ReviewEligibility!
    }

    extend type Mutation {
        "Crea o edita la reseña propia del producto; exige haberlo comprado."
        submitProductReview(input: SubmitProductReviewInput!): MyReview!
        "Crea o edita la reseña propia del taller; exige haber comprado en él."
        submitWorkshopReview(input: SubmitWorkshopReviewInput!): MyReview!
        deleteMyReview(id: ID!): Boolean!
    }
`;

export const reviewsAdminApi = gql`
    ${commonReviewTypes}

    "Reseña en el dashboard, con su estado de moderación."
    type AdminMarketplaceReview {
        id: ID!
        kind: ReviewKind!
        rating: Int!
        title: String!
        body: String!
        authorName: String!
        status: ReviewStatus!
        hiddenReason: String
        response: String
        respondedAt: DateTime
        createdAt: DateTime!
        updatedAt: DateTime!
        productId: ID
        productName: String
        workshopName: String!
    }

    type AdminMarketplaceReviewList {
        items: [AdminMarketplaceReview!]!
        totalItems: Int!
    }

    input AdminReviewListOptions {
        kind: ReviewKind
        status: ReviewStatus
        skip: Int
        take: Int
    }

    extend type Query {
        "Reseñas del almacén del canal activo; el superadministrador ve todas."
        marketplaceReviews(options: AdminReviewListOptions): AdminMarketplaceReviewList!
    }

    extend type Mutation {
        "Respuesta pública del taller (vacía la quita)."
        respondToReview(id: ID!, response: String!): AdminMarketplaceReview!
        "Oculta (con motivo) o vuelve a publicar una reseña."
        setReviewStatus(id: ID!, status: ReviewStatus!, reason: String): AdminMarketplaceReview!
    }
`;
