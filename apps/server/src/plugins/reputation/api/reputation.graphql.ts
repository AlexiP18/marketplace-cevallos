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
        "ECOMM-173: el GAD Cevallos suspendió la cuenta al decidir un reporte."
        suspended: Boolean!
    }

    type ReputationCaseDecisionOption {
        code: String!
        label: String!
    }

    "ECOMM-173: reporte de un taller (REPORT) o reclamo de un cliente (CLAIM) que decide el GAD Cevallos."
    type ReputationCase {
        id: ID!
        createdAt: DateTime!
        kind: String!
        status: String!
        orderCode: String!
        orderState: String
        orderTotal: Money
        currencyCode: String
        workshopId: ID!
        workshopName: String!
        workshopActiveStrikes: Int!
        customerId: ID!
        customerName: String!
        customerEmail: String!
        customerActiveStrikes: Int!
        customerTotalStrikes: Int!
        customerSuspended: Boolean!
        category: String!
        categoryLabel: String!
        description: String!
        "Reclamo: el cliente pide un strike para el taller."
        requestStrike: Boolean!
        "Reporte: importe, total, entidad, referencia, motivo del rechazo y fechas del comprobante."
        evidence: JSON!
        hasProof: Boolean!
        strikeId: ID
        strikeStatus: String
        strikeLabel: String
        decisions: [ReputationCaseDecisionOption!]!
        decision: String
        decisionLabel: String
        decisionNote: String
        decidedAt: DateTime
        sellerStrikeId: ID
    }

    type ReputationCaseOrderLine {
        id: ID!
        "Pares comprados, incluidos los que se cancelaron."
        quantity: Int!
        unitPrice: Money!
        total: Money!
        product: WarehouseProductInfo
    }

    "ECOMM-246: el otro caso del mismo pedido (el reclamo de un reporte o al revés)."
    type ReputationRelatedCase {
        kind: String!
        status: String!
        description: String!
        decisionLabel: String
    }

    "ECOMM-246: pedido, comprobante e historial de un caso, para que el GAD Cevallos decida. Importes con IVA, como se compró."
    type ReputationCaseOrder {
        placedAt: DateTime
        reservationExpiresAt: DateTime
        cancelledAt: DateTime
        cancelReason: String
        currencyCode: String
        couponCodes: [String!]!
        customerPhone: String
        "Ciudad y provincia de entrega."
        destination: String
        lines: [ReputationCaseOrderLine!]!
        subtotal: Money!
        shipping: Money!
        discount: Money!
        total: Money!
        "Reporte: la copia guardada al reportar. Reclamo: el comprobante actual del pedido."
        evidence: JSON!
        hasProof: Boolean!
        customerPaidOrders: Int!
        customerRejectedProofs: Int!
        workshopReviewedProofs: Int!
        workshopRejectedProofs: Int!
        workshopUpheldClaims: Int!
        related: ReputationRelatedCase
    }

    "ECOMM-247: aviso en vivo al personal de un taller cuando el GAD Cevallos le registra un strike."
    type WorkshopStrikeNotices {
        "Último strike vigente del taller; el navegador lo guarda para avisar solo lo posterior."
        latestId: ID
        "Strikes vigentes y máximo antes del bloqueo."
        active: Int!
        max: Int!
        "Strikes vigentes posteriores a afterId (sin afterId, los de los últimos 7 días); hasta 10."
        strikes: [ReputationStrike!]!
    }

    "Revisión del 2026-12-04: aviso en vivo del GAD Cevallos cuando un taller registra un strike a un cliente."
    type ReputationNotices {
        "Último strike a un cliente; el navegador lo guarda para avisar solo lo posterior."
        latestId: ID
        "Strikes vigentes a clientes posteriores a afterId (sin afterId, los de los últimos 7 días); hasta 10."
        strikes: [ReputationStrike!]!
        "Reportes y reclamos que esperan decisión."
        openCases: Int!
    }

    input ReportCustomerInput {
        orderCode: String!
        category: String!
        reason: String!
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
        "ECOMM-176: el taller ya tiene un strike vigente con este cliente (por este u otro pedido)."
        workshopStrikeActive: Boolean!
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
        "ECOMM-173: solo el GAD Cevallos. Sin estado, todos (los abiertos primero)."
        reputationCases(status: String): [ReputationCase!]!
        "ECOMM-173: imagen o PDF del comprobante de un caso (data URL); solo el GAD Cevallos."
        reputationCaseProof(id: ID!): String!
        "ECOMM-246: solo el GAD Cevallos."
        reputationCaseOrder(id: ID!): ReputationCaseOrder!
        "Solo el GAD Cevallos: strikes nuevos a clientes y casos abiertos, para el aviso del dashboard."
        reputationNotices(afterId: ID): ReputationNotices!
        "ECOMM-247: strikes nuevos del taller del canal activo, para el aviso a su personal."
        workshopStrikeNotices(afterId: ID): WorkshopStrikeNotices!
    }

    extend type Mutation {
        "Solo el superadministrador. Con el tercer strike, el taller queda bloqueado."
        issueSellerStrike(input: IssueSellerStrikeInput!): ReputationStrike!
        "El taller, por un pedido suyo. Con el tercer strike (de cualquier taller), el cliente queda bloqueado."
        issueCustomerStrike(input: IssueCustomerStrikeInput!): ReputationStrike!
        annulReputationStrike(id: ID!, reason: String!): ReputationStrike!
        restoreSellerAccess(sellerProfileId: ID!, note: String!): SellerReputation!
        restoreCustomerAccess(customerId: ID!, note: String!): CustomerReputation!
        "ECOMM-173: el administrador del taller reporta al cliente al rechazar su comprobante; registra un strike (uno vigente por taller y cliente) y abre un caso para el GAD Cevallos."
        reportCustomerFromPayment(input: ReportCustomerInput!): ReputationCase!
        "ECOMM-173: decisión final del GAD Cevallos sobre un reporte o un reclamo."
        decideReputationCase(id: ID!, decision: String!, note: String!, annulCustomerStrike: Boolean): ReputationCase!
    }
`;

export const reputationShopApi = gql`
    ${commonTypes}

    type MyReputation {
        active: Int!
        max: Int!
        remaining: Int!
        blocked: Boolean!
        "ECOMM-173: el GAD Cevallos suspendió la cuenta."
        suspended: Boolean!
        strikes: [ReputationStrike!]!
    }

    "ECOMM-173: reclamo del cliente a un taller."
    type ReputationClaim {
        id: ID!
        createdAt: DateTime!
        orderCode: String!
        workshopName: String!
        category: String!
        categoryLabel: String!
        description: String!
        requestStrike: Boolean!
        status: String!
        decision: String
        decisionLabel: String
        decisionNote: String
        decidedAt: DateTime
    }

    type ReputationClaimCategory {
        code: String!
        label: String!
    }

    input SubmitReputationClaimInput {
        "Código del pedido del taller."
        orderCode: String!
        category: String!
        description: String!
        requestStrike: Boolean
    }

    extend type Query {
        "Reputación del cliente con sesión; null sin sesión."
        myReputation: MyReputation
        "ECOMM-173: reclamos del cliente con sesión."
        myReputationClaims: [ReputationClaim!]!
        reputationClaimCategories: [ReputationClaimCategory!]!
    }

    extend type Mutation {
        "ECOMM-173: el cliente reclama al taller por un pedido suyo; lo decide el GAD Cevallos."
        submitReputationClaim(input: SubmitReputationClaimInput!): ReputationClaim!
    }
`;
