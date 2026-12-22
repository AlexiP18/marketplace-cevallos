import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {graphql} from '@/platform/vendure/graphql';

export const ActiveCustomerFragment = graphql(`
    fragment ActiveCustomer on Customer {
        id
        firstName
        lastName
        emailAddress
    }
`);

export const GetActiveCustomerQuery = graphql(`
    query GetActiveCustomer {
        activeCustomer {
            ...ActiveCustomer
        }
    }
`, [ActiveCustomerFragment]);

export const GetCustomerAddressesQuery = graphql(`
    query GetCustomerAddresses {
        activeCustomer {
            id
            addresses {
                id
                fullName
                company
                streetLine1
                streetLine2
                city
                province
                postalCode
                country {
                    id
                    code
                    name
                }
                phoneNumber
                defaultShippingAddress
                defaultBillingAddress
            }
        }
    }
`);

export const GetCustomerOrdersQuery = graphql(`
    query GetCustomerOrders($options: OrderListOptions) {
        activeCustomer {
            id
            orders(options: $options) {
                totalItems
                items {
                    id
                    code
                    state
                    totalWithTax
                    currencyCode
                    createdAt
                    updatedAt
                    lines {
                        id
                        productVariant {
                            id
                            name
                            product {
                                id
                                name
                                featuredAsset {
                                    id
                                    preview
                                }
                            }
                        }
                    }
                }
            }
        }
    }
`);

export const GetOrderDetailQuery = graphql(`
    query GetOrderDetail($code: String!) {
        orderByCode(code: $code) {
            id
            code
            state
            active
            createdAt
            updatedAt
            totalQuantity
            subTotal
            subTotalWithTax
            shipping
            shippingWithTax
            total
            totalWithTax
            currencyCode
            customer {
                id
                firstName
                lastName
                emailAddress
            }
            shippingAddress {
                fullName
                company
                streetLine1
                streetLine2
                city
                province
                postalCode
                country
                phoneNumber
            }
            billingAddress {
                fullName
                company
                streetLine1
                streetLine2
                city
                province
                postalCode
                country
                phoneNumber
            }
            shippingLines {
                shippingMethod {
                    id
                    name
                    description
                }
                priceWithTax
            }
            payments {
                id
                method
                amount
                state
                transactionId
                createdAt
            }
            lines {
                id
                productVariant {
                    id
                    name
                    sku
                    product {
                        id
                        name
                        slug
                        featuredAsset {
                            id
                            preview
                        }
                    }
                }
                unitPriceWithTax
                quantity
                linePriceWithTax
            }
            discounts {
                description
                amountWithTax
            }
        }
    }
`);

export const CreateCustomerAddressMutation = graphql(`
    mutation CreateCustomerAddress($input: CreateAddressInput!) {
        createCustomerAddress(input: $input) {
            id
            fullName
            company
            streetLine1
            streetLine2
            city
            province
            postalCode
            country {
                id
                code
                name
            }
            phoneNumber
            defaultShippingAddress
            defaultBillingAddress
        }
    }
`);

export const UpdateCustomerAddressMutation = graphql(`
    mutation UpdateCustomerAddress($input: UpdateAddressInput!) {
        updateCustomerAddress(input: $input) {
            id
            fullName
            company
            streetLine1
            streetLine2
            city
            province
            postalCode
            country {
                id
                code
                name
            }
            phoneNumber
            defaultShippingAddress
            defaultBillingAddress
        }
    }
`);

export const DeleteCustomerAddressMutation = graphql(`
    mutation DeleteCustomerAddress($id: ID!) {
        deleteCustomerAddress(id: $id) {
            success
        }
    }
`);

export const UpdateCustomerPasswordMutation = graphql(`
    mutation UpdateCustomerPassword($currentPassword: String!, $newPassword: String!) {
        updateCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword) {
            __typename
            ... on Success {
                success
            }
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`);

export const RequestUpdateCustomerEmailAddressMutation = graphql(`
    mutation RequestUpdateCustomerEmailAddress($password: String!, $newEmailAddress: String!) {
        requestUpdateCustomerEmailAddress(password: $password, newEmailAddress: $newEmailAddress) {
            __typename
            ... on Success {
                success
            }
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`);

export const UpdateCustomerEmailAddressMutation = graphql(`
    mutation UpdateCustomerEmailAddress($token: String!) {
        updateCustomerEmailAddress(token: $token) {
            __typename
            ... on Success {
                success
            }
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`);

/** ECOMM-140: datos del marketplace para el detalle del pedido: taller de cada línea y envío por taller. */
/** ECOMM-166: `slug` para enlazar la página del taller desde la cabecera. */
export type OrderLineWorkshop = {code: string; name: string; slug?: string | null} | null;
/** ECOMM-160: `consolidatorWhatsapp`, el WhatsApp del taller de turno del envío comunitario. */
export type OrderShippingDetail = {channelId: string; workshop: string; carrier: string; kind: string; logo: {preview: string} | null; price: number; community: boolean; consolidator: string | null; consolidatorWhatsapp: string | null};
export type {OrderProgress} from '@/features/orders/progress-actions';
/** ECOMM-189: WhatsApp público de cada taller del pedido, por código del taller. */
export type OrderWorkshopWhatsapp = {code: string; whatsapp: string | null};
export const GetOrderExtrasQuery = parse(`query GetOrderExtras($code: String!) {
    orderByCode(code: $code) {
        lines { id marketplaceWorkshop }
        marketplaceShippingDetails { channelId workshop carrier kind logo { preview } price community consolidator consolidatorWhatsapp }
        marketplaceProgress { stage workshops { orderCode workshop stage pairs scanned approvedAt
            rejection { reason reviewedAt workshopContact { slug whatsapp email phone } rebuy { productVariantId quantity } } logo { preview } } }
        marketplaceWorkshopWhatsapp { code whatsapp }
    }
}`) as unknown as TadaDocumentNode<{orderByCode: {lines: Array<{id: string; marketplaceWorkshop: OrderLineWorkshop}>; marketplaceShippingDetails: OrderShippingDetail[]; marketplaceProgress: import('@/features/orders/progress-actions').OrderProgress; marketplaceWorkshopWhatsapp: OrderWorkshopWhatsapp[]} | null}, {code: string}>;

/** ECOMM-172: estado para el comprador según el pedido de cada taller (el principal de varios talleres no avanza). */
export type OrderMarketplaceState = {state: string; cancelled: number; total: number};
export const GetOrderStatesQuery = parse(`query GetOrderStates($options: OrderListOptions) {
    activeCustomer { orders(options: $options) { items { id marketplaceState { state cancelled total } } } }
}`) as unknown as TadaDocumentNode<{activeCustomer: {orders: {items: Array<{id: string; marketplaceState: OrderMarketplaceState}>}} | null}, {options: {take: number; filter: {id: {in: string[]}}}}>;

/** ECOMM-247: taller de una compra y cómo quedó: pagado, pendiente, cancelado por el taller o por el cliente. */
export type OrderIndexWorkshop = {orderCode: string; name: string; pairs: number; outcome: 'CONFIRMED' | 'PENDING' | 'WORKSHOP' | 'CUSTOMER'};
export type OrderIndexEntry = {id: string; code: string; number: number; workshops: OrderIndexWorkshop[]};
/** ECOMM-247: compras del cliente con su número de orden, de la más reciente a la más antigua. */
export const GetOrderIndexQuery = parse(`query GetOrderIndex {
    activeCustomer { id }
    activeCustomerOrderIndex { id code number workshops { orderCode name pairs outcome } }
}`) as unknown as TadaDocumentNode<{activeCustomer: {id: string} | null; activeCustomerOrderIndex: OrderIndexEntry[]}, Record<string, never>>;

/** ECOMM-170: pedido que mantiene una compra en proceso; mientras exista, el perfil no se edita. */
export const PurchaseInProgressQuery = parse(`query PurchaseInProgress { activeCustomerPurchaseInProgress }`) as unknown as TadaDocumentNode<{activeCustomerPurchaseInProgress: string | null}, Record<string, never>>;
