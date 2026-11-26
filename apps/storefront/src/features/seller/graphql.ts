export const REGISTER_SELLER_MUTATION = `
  mutation RegisterSeller($input: RegisterSellerInput!) {
    registerSeller(input: $input) {
      success
      message
      profile {
        id
        businessName
        slug
        address
        contactPhone
        status
        paymentModalities {
          paypal
          transferenciaBancaria
          pagoEnLocal
          billeterasDigitales
        }
      }
      consents {
        documentCode
        documentTitle
        acceptedAt
        evidenceHash
      }
    }
  }
`;
