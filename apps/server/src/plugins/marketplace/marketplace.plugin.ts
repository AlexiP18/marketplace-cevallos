import { PluginCommonModule, VendurePlugin } from '@vendure/core';
import gql from 'graphql-tag';
import { ReservationService } from './reservation.service';
import { MarketplaceReservation } from './marketplace-reservation.entity';
import { MarketplaceLineWorkshopResolver, MarketplaceCheckoutResolver, MarketplaceAdminResolver, MarketplaceFilesController, MarketplaceOrderResolver, MarketplaceProofRejectionResolver, SellerPaymentInstructionResolver } from './marketplace.resolver';
import { MarketplaceFileService } from './marketplace-file.service';
import { LabelingPlugin } from '../labeling/labeling.plugin';
import { CouponsPlugin } from '../coupons/coupons.plugin';
import { StatisticsPlugin } from '../statistics/statistics.plugin';
import { MARKETPLACE_OPTIONS, MarketplaceOptions } from './marketplace.options';
import { CheckoutStockService } from './checkout-stock.service';
import { SellerPayPalService } from './seller-paypal.service';
import { SellerPayPalAccount } from './seller-paypal-account.entity';
import { MarketplaceCheckoutHold } from './marketplace-checkout-hold.entity';
import { WarehousePlugin } from '../warehouse/warehouse.plugin';
import { MultivendorPlugin } from '../multivendor/multivendor.plugin';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CheckoutHoldInterceptor } from './checkout-hold.interceptor';
import { CustomerPhoneInterceptor } from './customer-phone.interceptor';
import { CustomerProfileLockInterceptor } from './customer-profile-lock.interceptor';
import { PurchaseStateService } from './purchase-state.service';
import { customerIdentityFields } from './customer-identity';
import { WholesalePurchaseService } from './wholesale-purchase.service';
import { EcuadorRegionsResolver } from './ecuador-regions.resolver';
import { EcuadorRegionsService } from './ecuador-regions.service';
import { CustomerAvatar } from './customer-avatar.entity';
import { CustomerAvatarService } from './customer-avatar.service';
import { CustomerAvatarResolver, customerAvatarShopSchema } from './customer-avatar.resolver';

export type { MarketplaceOptions } from './marketplace.options';
const reservationSchema = gql`
    "startedAt: cuándo empezó el plazo de pago, para la barra del contador del despacho (ECOMM-154)."
    type MarketplaceOrderReservation { id: ID! orderCode: String! expiresAt: DateTime! status: String! serverTime: DateTime! startedAt: DateTime "Taller de la reserva (ECOMM-155)." workshop: String "Estado del pedido del taller (ECOMM-166): con el pago confirmado y el pedido despachado, la tienda deja de mostrar su plazo." orderState: String }
    extend type OrderLine { marketplaceWorkshop: JSON }
    extend type Order { marketplaceReservations: [MarketplaceOrderReservation!]! }
    "Contacto público del taller (ECOMM-147), según lo que publica en su página."
    type MarketplaceWorkshopContact { slug: String! whatsapp: String email: String phone: String }
    type MarketplaceRebuyLine { productVariantId: ID! quantity: Int! }
    "Comprobante rechazado por el taller (ECOMM-147): motivo, contacto y pares para volver a comprar."
    type MarketplaceProofRejection { reason: String! reviewedAt: DateTime workshopContact: MarketplaceWorkshopContact rebuy: [MarketplaceRebuyLine!]! }
    "Avance de un taller del pedido (ECOMM-143): PENDING_PAYMENT, PAYMENT_REVIEW, PAYMENT_APPROVED, PICKING, SHIPPED, DELIVERED o CANCELLED."
    type MarketplaceWorkshopProgress { orderCode: String! workshop: String! stage: String! pairs: Int! scanned: Int! "ECOMM-247: logo del taller." logo: Asset rejection: MarketplaceProofRejection "ECOMM-189: cuándo aprobó el taller el comprobante." approvedAt: DateTime }
    type MarketplaceOrderProgress { stage: String! workshops: [MarketplaceWorkshopProgress!]! }
    extend type Order { marketplaceProgress: MarketplaceOrderProgress! }
    "ECOMM-172: estado para el comprador según los pedidos de cada taller, y cuántos talleres se cancelaron."
    type MarketplaceOrderState { state: String! cancelled: Int! total: Int! }
    extend type Order { marketplaceState: MarketplaceOrderState! }
    "ECOMM-189: WhatsApp público de cada taller del pedido, para escribirle desde «Productos del pedido»."
    type MarketplaceOrderWorkshopWhatsapp { code: String! whatsapp: String }
    extend type Order { marketplaceWorkshopWhatsapp: [MarketplaceOrderWorkshopWhatsapp!]! }
`;
@VendurePlugin({
    imports: [PluginCommonModule, LabelingPlugin, StatisticsPlugin, WarehousePlugin, MultivendorPlugin, CouponsPlugin],
    entities: [MarketplaceReservation, MarketplaceCheckoutHold, SellerPayPalAccount, CustomerAvatar],
    providers: [CustomerAvatarService, ReservationService, EcuadorRegionsService, MarketplaceFileService, SellerPayPalService, WholesalePurchaseService, { provide: MARKETPLACE_OPTIONS, useFactory: () => MarketplacePlugin.options }, CheckoutStockService, {provide:APP_INTERCEPTOR,useClass:CheckoutHoldInterceptor}, { provide: APP_INTERCEPTOR, useClass: CustomerPhoneInterceptor }, PurchaseStateService, { provide: APP_INTERCEPTOR, useClass: CustomerProfileLockInterceptor }],
    exports: [PurchaseStateService],
    controllers: [MarketplaceFilesController],
    shopApiExtensions: { schema: gql`
        ${reservationSchema}
        ${customerAvatarShopSchema}
        type MarketplaceCheckoutJob { id: String! state: String! result: JSON errorCode: String message: String }
        extend type Mutation {
            "Agrega una curva del catálogo Mayorista B2B (6 o 12 pares); exige cédula o RUC válidos (ECOMM-82)."
            addWholesaleItemsToOrder(inputs: [AddItemInput!]!): UpdateMultipleOrderItemsResult!
        }
        # ECOMM-131: con orderCode, el pago se hace sobre un pedido del comprador que ya no es su carrito (desde «Mis pedidos»).
        extend type Mutation { createSellerPayPalOrder(channelCode: String!, orderCode: String): String! captureSellerPayPalOrder(channelCode: String!, paypalOrderId: String!, orderCode: String): Boolean! submitActiveOrderPaymentProof(channelCode: String!, reference: String!, institution: String!, amount: Int!, file: String!, orderCode: String): Boolean! reserveMarketplaceCheckout: MarketplaceCheckoutJob! }
        type SellerPaymentBankAccount { bankName: String! accountType: String! accountNumber: String! accountHolderName: String accountHolderId: String }
        type SellerPaymentWallet { wallet: String! name: String! qr: Asset paymentUrl: String }
        type SellerPaymentInstruction { channelCode: String! workshop: String! amount: Money! currencyCode: CurrencyCode! acceptsManualPayment: Boolean! bankAccount: SellerPaymentBankAccount wallets: [SellerPaymentWallet!]! proofStatus: String "ECOMM-164: motivo y fecha (ISO) del comprobante rechazado con la reserva retenida." proofReason: String proofReviewedAt: String paid: Boolean! paypal: SellerPaymentPayPal "WhatsApp del taller (5939…) para coordinar el pago (ECOMM-123)." whatsapp: String "Cupones aplicados a la parte del taller (ECOMM-157)." couponCodes: [String!]! "Descuento de esos cupones, en negativo (ECOMM-157)." discount: Money! }
        "Resultado de aplicar o quitar un cupón del taller (ECOMM-157)."
        type WorkshopCouponResult { applied: Boolean! code: String! }
        extend type Mutation { applyWorkshopCoupon(channelCode: String!, couponCode: String!, orderCode: String): WorkshopCouponResult! removeWorkshopCoupon(channelCode: String!, couponCode: String!, orderCode: String): WorkshopCouponResult! }
        type SellerPaymentPayPal { clientId: String! environment: String! }
        extend type Query { marketplaceCheckoutJob(id: String!, wait: Boolean = false): MarketplaceCheckoutJob! activeOrderPaymentInstructions(orderCode: String): [SellerPaymentInstruction!]! }
        "Provincia de Ecuador (código ISO 3166-2) con sus cantones, para el formulario de dirección (ECOMM-122)."
        type EcuadorProvince { code: String! name: String! cities: [String!]! }
        extend type Query { ecuadorProvinces: [EcuadorProvince!]! }
        extend type Query {
            "ECOMM-170: código del pedido que mantiene una compra en proceso (los datos personales no se pueden cambiar), o null."
            activeCustomerPurchaseInProgress: String
            "ECOMM-247: compras del cliente con sesión, de la más reciente a la más antigua."
            activeCustomerOrderIndex: [MarketplaceOrderIndexEntry!]!
        }
        "ECOMM-247: taller de una compra. outcome: CONFIRMED (pagado), PENDING, WORKSHOP (cancelado por el taller) o CUSTOMER (cancelado por el cliente)."
        type MarketplaceOrderIndexWorkshop { orderCode: String! name: String! pairs: Int! outcome: String! }
        "ECOMM-247: number es el número de orden del cliente: su primera compra es la 1."
        type MarketplaceOrderIndexEntry { id: ID! code: String! number: Int! workshops: [MarketplaceOrderIndexWorkshop!]! }
    `, resolvers: [MarketplaceCheckoutResolver, MarketplaceOrderResolver, MarketplaceProofRejectionResolver, MarketplaceLineWorkshopResolver, SellerPaymentInstructionResolver, EcuadorRegionsResolver, CustomerAvatarResolver] },
    adminApiExtensions: { schema: gql`
        ${reservationSchema}
        type MarketplaceLabelPrint { labels: Int! reprint: Boolean! }
        type MarketplaceFileJob { id: ID! state: String! "Avance de 0 a 100 (ECOMM-142)." progress: Int message: String result: JSON downloadUrl: String }
        extend type Mutation {
            generateMarketplaceLabels(input: JSON!): MarketplaceFileJob!
            "ECOMM-223: anota como impresas las etiquetas de un PDF ya generado, al descargarlo o imprimirlo. Una sola vez por PDF."
            confirmMarketplaceLabels(id: ID!): MarketplaceLabelPrint!
            generateMarketplaceReport(startDate: DateTime!, endDate: DateTime!): MarketplaceFileJob!
            "Extiende el plazo de pago de un pedido del almacén activo por acuerdo con el comprador (1 a 72 horas, ECOMM-127)."
            extendWarehouseReservation(orderId: ID!, hours: Int!, reason: String!): DateTime!
            "ECOMM-154: suma 10, 30 o 60 minutos al plazo actual desde el contador del despacho, sin correo al comprador."
            addWarehouseReservationTime(orderId: ID!, minutes: Int!): DateTime!
        }
        extend type Query { marketplaceFileJob(id: ID!): MarketplaceFileJob! currentSellerPayPal: SellerPayPalStatus! }
        type SellerPayPalStatus { available: Boolean! configured: Boolean! clientId: String environment: String verifiedAt: DateTime }
        input SellerPayPalInput { clientId: String! clientSecret: String! environment: String! }
        extend type Mutation { setCurrentSellerPayPal(input: SellerPayPalInput!): SellerPayPalStatus! removeCurrentSellerPayPal: SellerPayPalStatus! }
    `, resolvers: [MarketplaceAdminResolver, MarketplaceOrderResolver, MarketplaceProofRejectionResolver, MarketplaceLineWorkshopResolver] },
    configuration: config => {
        // ECOMM-82: cédula o RUC del cliente y marca de las líneas que vienen de una curva mayorista.
        for (const entity of ['Customer', 'OrderLine'] as const) {
            config.customFields[entity] = [...(config.customFields[entity] || []), ...(customerIdentityFields[entity] || [])];
        }
        return config;
    },
    compatibility: '^3.7.0',
})
export class MarketplacePlugin {
    static options: MarketplaceOptions;
    static init(options: Omit<MarketplaceOptions, 'reservationTtlMinutes'> & { reservationTtlMinutes?: number }) {
        const reservationTtlMinutes = options.reservationTtlMinutes ?? 45;
        if (options.workerRole && !['all','admission','general'].includes(options.workerRole)) throw new Error('MARKETPLACE_WORKER_ROLE debe ser all, admission o general.');
        if (!Number.isInteger(reservationTtlMinutes) || reservationTtlMinutes < 1 || reservationTtlMinutes > 1440) throw new Error('RESERVATION_TTL_MINUTES debe ser un entero entre 1 y 1440.');
        this.options = { ...options, reservationTtlMinutes };
        return MarketplacePlugin;
    }
}
