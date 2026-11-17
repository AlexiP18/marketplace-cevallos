import gql from 'graphql-tag';

const shared = gql`
    "Público de una pregunta de ayuda (ECOMM-85): compradores de la tienda o talleres en el dashboard."
    enum SupportAudience { BUYER SELLER }
    type SupportFaq { id: ID! audience: SupportAudience! category: String! question: String! answer: String! position: Int! published: Boolean! }
    "Contactos de soporte técnico de la plataforma."
    type SupportContact { email: String phone: String whatsapp: String hours: String }
`;

export const supportShopApi = gql`
    ${shared}
    extend type Query {
        "Preguntas publicadas para un público."
        supportFaqs(audience: SupportAudience = BUYER): [SupportFaq!]!
        "Contactos de soporte técnico; null si no hay correo, teléfono ni WhatsApp."
        supportContact: SupportContact
    }
`;

export const supportAdminApi = gql`
    ${shared}
    input SupportFaqInput { audience: SupportAudience! category: String question: String! answer: String! published: Boolean }
    input SupportContactInput { email: String phone: String whatsapp: String hours: String }
    enum SupportFaqMove { UP DOWN }
    extend type Query {
        "Preguntas publicadas para un público (cualquier administrador)."
        supportFaqs(audience: SupportAudience = SELLER): [SupportFaq!]!
        "Todas las preguntas, también las ocultas (superadministrador)."
        supportFaqList: [SupportFaq!]!
        supportContact: SupportContact
    }
    extend type Mutation {
        createSupportFaq(input: SupportFaqInput!): SupportFaq!
        updateSupportFaq(id: ID!, input: SupportFaqInput!): SupportFaq!
        deleteSupportFaq(id: ID!): Boolean!
        moveSupportFaq(id: ID!, direction: SupportFaqMove!): [SupportFaq!]!
        updateSupportContact(input: SupportContactInput!): SupportContact!
    }
`;
