import gql from 'graphql-tag';

export const labelingAdminApi = gql`
    type LabelTemplate {
        id: ID!
        name: String!
        widthMm: Float!
        heightMm: Float!
        design: String!
    }

    enum LabelBusinessLogoStatus { AVAILABLE MISSING AMBIGUOUS NO_SELLER }
    type LabelBusinessLogoCandidate { id: ID! name: String! hasLogo: Boolean! }
    "ECOMM-142: datos del negocio para las variables «Mi negocio» de la etiqueta."
    type LabelBusinessInfo { name: String! phone: String! email: String! website: String! storefrontUrl: String! instagram: String! facebook: String! tiktok: String! }
    type LabelBusinessLogo { status: LabelBusinessLogoStatus! logo: Asset candidates: [LabelBusinessLogoCandidate!]! business: LabelBusinessInfo }

    input SaveLabelTemplateInput {
        id: ID
        name: String!
        widthMm: Float!
        heightMm: Float!
        design: String!
    }

    extend type Query {
        labelTemplates: [LabelTemplate!]!
        labelTemplate(id: ID!): LabelTemplate
        labelProductBusinessLogo(productId: ID!, sellerProfileId: ID): LabelBusinessLogo!
        "ECOMM-199: datos y logo del almacén del canal activo, para la vista de ejemplo del editor aunque no haya productos."
        labelWarehouseBusiness: LabelBusinessLogo!
    }

    extend type Mutation {
        saveLabelTemplate(input: SaveLabelTemplateInput!): LabelTemplate!
        deleteLabelTemplate(id: ID!): DeletionResponse!
    }
`;
