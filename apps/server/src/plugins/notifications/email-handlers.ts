import { HistoryEntryType } from '@vendure/common/lib/generated-types';
import {
    AccountRegistrationEvent, AccountVerifiedEvent, HistoryEntryEvent, ID, IdentifierChangeRequestEvent,
    Injector, NativeAuthenticationMethod, OrderStateTransitionEvent, PasswordResetEvent, User,
} from '@vendure/core';
import { EmailEventListener } from '@vendure/email-plugin';
import { MarketplaceOrderReservedEvent } from '../marketplace/events/order-reserved.event';
import { PaymentProofSubmittedEvent } from '../warehouse/events/payment-proof-submitted.event';
import { DispatchDocumentsSentEvent } from '../warehouse/events/dispatch-documents-sent.event';
import { PaymentProofRetryEvent } from '../warehouse/events/payment-proof-retry.event';
import { MarketplaceReservationExtendedEvent } from '../marketplace/events/reservation-extended.event';
import { dispatchDocumentsVars, orderCancelledVars, orderPlacedVars, paymentProofRetryVars, reservationExtendedVars, orderShippedVars, paymentReceiptVars, sellerNewSaleVars, sellerProfileVars, sellerProofReviewVars } from './email-content';
import { SellerRegisteredEvent } from '../multivendor/events/seller-registered.event';
import { SellerProfileStatusChangedEvent } from '../multivendor/events/seller-profile-status-changed.event';
import { SellerProfileStatus } from '../multivendor/types';
import { SellerRegistrationAdminNoticeEvent } from './events/seller-registration-admin-notice.event';
import { emailLinks, firstName, formatDateTime } from './email-format';
import { AdministratorPasswordResetEvent } from '../security/events/administrator-password-reset.event';
import { NotificationDataService } from './services/notification-data.service';

/**
 * Correos transaccionales de CalzArte (ECOMM-87). Cada `type` es una carpeta de `static/email/templates` con el HTML
 * diseñado en RGE Studio; el asunto coincide con el título de esa plantilla.
 *
 * Los pedidos se dividen por taller: el cliente recibe un aviso de compra por el pedido principal y, por cada taller,
 * el recibo, el envío o la cancelación de su parte. El pedido principal no envía esos correos para no duplicarlos.
 */

const FROM = '{{ fromAddress }}';
const links = (globals: Record<string, any>) => emailLinks({ storefrontUrl: globals.storefrontUrl, dashboardUrl: globals.dashboardUrl });
const data = (injector: Injector) => injector.get(NotificationDataService);
const nativeAuth = (user: User) => user.authenticationMethods?.find((method): method is NativeAuthenticationMethod => method instanceof NativeAuthenticationMethod);
const sellerOrderReached = (state: string) => (event: OrderStateTransitionEvent) =>
    event.toState === state && event.fromState !== 'Modifying' && event.order.type === 'Seller' && !!event.order.customerId;
const PASSWORD_CHANGES = new Set<string>([HistoryEntryType.CUSTOMER_PASSWORD_UPDATED, HistoryEntryType.CUSTOMER_PASSWORD_RESET_VERIFIED]);

export const emailVerificationHandler = new EmailEventListener('email-verification')
    .on(AccountRegistrationEvent)
    .filter(event => !!nativeAuth(event.user)?.verificationToken)
    .loadData(async ({ event, injector }) => ({ customer: await data(injector).customerOfUser(event.ctx, event.user.id) }))
    .setRecipient(event => event.user.identifier)
    .setFrom(FROM)
    .setSubject('Confirma tu correo en CalzArte')
    .setTemplateVars((event, globals) => ({ customerName: firstName(event.data.customer), actionUrl: links(globals).verify(nativeAuth(event.user)?.verificationToken) }));

export const accountWelcomeHandler = new EmailEventListener('account-welcome')
    .on(AccountVerifiedEvent)
    .filter(event => !!event.customer.emailAddress)
    .setRecipient(event => event.customer.emailAddress)
    .setFrom(FROM)
    .setSubject('Bienvenido a CalzArte')
    .setTemplateVars((event, globals) => ({ customerName: firstName(event.customer), email: event.customer.emailAddress, actionUrl: links(globals).catalog }));

export const passwordResetHandler = new EmailEventListener('password-reset')
    .on(PasswordResetEvent)
    .filter(event => !!nativeAuth(event.user)?.passwordResetToken)
    .loadData(async ({ event, injector }) => ({ customer: await data(injector).customerOfUser(event.ctx, event.user.id) }))
    .setRecipient(event => event.user.identifier)
    .setFrom(FROM)
    .setSubject('Restablece tu contraseña de CalzArte')
    .setTemplateVars((event, globals) => ({ customerName: firstName(event.data.customer), actionUrl: links(globals).resetPassword(nativeAuth(event.user)?.passwordResetToken) }));

/** ECOMM-132: «¿Olvidaste tu contraseña?» del dashboard; el enlace abre el inicio de sesión con «Nueva contraseña». */
export const administratorPasswordResetHandler = new EmailEventListener('administrator-password-reset')
    .on(AdministratorPasswordResetEvent)
    .filter(event => !!nativeAuth(event.user)?.passwordResetToken && !!event.administrator.emailAddress)
    .setRecipient(event => event.administrator.emailAddress)
    .setFrom(FROM)
    .setSubject('Restablece tu contraseña del panel de CalzArte')
    .setTemplateVars((event, globals) => ({
        administratorName: event.administrator.firstName?.trim() || 'administrador',
        email: event.administrator.emailAddress,
        actionUrl: links(globals).dashboardResetPassword(nativeAuth(event.user)?.passwordResetToken),
    }));

/** Aviso de seguridad tanto si cambió la contraseña desde «Mi cuenta» como si la restableció con el enlace. */
export const passwordChangedHandler = new EmailEventListener('password-changed')
    .on(HistoryEntryEvent)
    .filter(event => event.type === 'created' && event.historyType === 'customer' && typeof event.input === 'object' && PASSWORD_CHANGES.has(event.input.type))
    .loadData(async ({ event, injector }) => {
        const customerId = (event.entity as { customer?: { id: ID } }).customer?.id;
        const customer = customerId ? await data(injector).customer(event.ctx, customerId) : null;
        if (!customer?.emailAddress) throw new Error('El historial de contraseña no tiene un cliente con correo.');
        return { customer };
    })
    .setRecipient(event => event.data.customer.emailAddress)
    .setFrom(FROM)
    .setSubject('Tu contraseña de CalzArte cambió')
    .setTemplateVars((event, globals) => ({ customerName: firstName(event.data.customer), changedAt: formatDateTime(event.entity.createdAt ?? new Date()), actionUrl: links(globals).forgotPassword }));

export const emailAddressChangeHandler = new EmailEventListener('email-address-change')
    .on(IdentifierChangeRequestEvent)
    .filter(event => !!nativeAuth(event.user)?.pendingIdentifier)
    .setRecipient(event => nativeAuth(event.user)!.pendingIdentifier!)
    .setFrom(FROM)
    .setSubject('Confirma tu nuevo correo en CalzArte')
    .setTemplateVars((event, globals) => ({ newEmail: nativeAuth(event.user)!.pendingIdentifier, actionUrl: links(globals).changeEmail(nativeAuth(event.user)?.identifierChangeToken) }));

/** Notificación de compra: un solo correo por pedido principal, con lo que debe pagar a cada taller y el plazo. */
export const orderPlacedHandler = new EmailEventListener('order-placed')
    .on(MarketplaceOrderReservedEvent)
    .loadData(({ event, injector }) => data(injector).reservedOrder(event.ctx, event.aggregateOrderId))
    .setRecipient(event => event.data.order.customer!.emailAddress)
    .setFrom(FROM)
    .setSubject('Recibimos tu pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => orderPlacedVars(event.data.order, event.data.workshops, event.expiresAt, links(globals)));

export const paymentReceiptHandler = new EmailEventListener('payment-receipt')
    .on(OrderStateTransitionEvent)
    .filter(sellerOrderReached('PaymentSettled'))
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.order.id))
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Recibo de pago · pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => paymentReceiptVars(event.data, links(globals)));

export const orderShippedHandler = new EmailEventListener('order-shipped')
    .on(OrderStateTransitionEvent)
    .filter(sellerOrderReached('Shipped'))
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.order.id))
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Tu pedido {{ orderCode }} va en camino')
    .setTemplateVars((event, globals) => orderShippedVars(event.data, links(globals)));

/** ECOMM-141: el taller envía al comprador las guías (de remisión y de envío, ECOMM-146) y la factura electrónica, adjuntas. */
export const dispatchDocumentsHandler = new EmailEventListener('dispatch-documents')
    .on(DispatchDocumentsSentEvent)
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.orderId))
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Documentos del envío de tu pedido {{ orderCode }}')
    .setAttachments(event => event.documents.map(document => ({ filename: document.fileName, content: document.base64, encoding: 'base64', contentType: document.mimeType })))
    .setTemplateVars((event, globals) => dispatchDocumentsVars(event.data, event.dispatch, event.documents, links(globals)));

/** Comprobante rechazado, reserva vencida o pedido completo cancelado, con el motivo que quedó en el historial. */
export const orderCancelledHandler = new EmailEventListener('order-cancelled')
    .on(OrderStateTransitionEvent)
    .filter(sellerOrderReached('Cancelled'))
    .loadData(async ({ event, injector }) => {
        const service = data(injector);
        return { ...(await service.sellerOrder(event.ctx, event.order.id)), reason: await service.cancellationReason(event.ctx, event.order.id) };
    })
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Se canceló tu pedido {{ orderCode }} de {{ workshop }}')
    .setTemplateVars((event, globals) => orderCancelledVars(event.data, event.data.reason, links(globals)));

/** Aviso al taller (correo de administración de su perfil) para que revise el comprobante antes del vencimiento. */
export const sellerProofReviewHandler = new EmailEventListener('seller-proof-review')
    .on(PaymentProofSubmittedEvent)
    .loadData(({ event, injector }) => data(injector).proofReview(event.ctx, event.proof.orderId, event.proof.channelId))
    .setRecipient(event => event.data.workshop.adminEmail)
    .setFrom(FROM)
    .setSubject('Comprobante por revisar · pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => sellerProofReviewVars(event.data, event.proof, links(globals)));

/** ECOMM-127: al comprador, cuando el taller extiende el plazo de pago que acordaron. */
export const reservationExtendedHandler = new EmailEventListener('reservation-extended')
    .on(MarketplaceReservationExtendedEvent)
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.extension.orderId))
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Tienes más tiempo para pagar tu pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => reservationExtendedVars(event.data, event.extension, links(globals)));

/** ECOMM-164: al comprador, cuando el taller rechaza su comprobante pero retiene la reserva para que envíe otro. */
export const paymentProofRetryHandler = new EmailEventListener('payment-proof-retry')
    .on(PaymentProofRetryEvent)
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.retry.orderId))
    .setRecipient(event => event.data.recipient)
    .setFrom(FROM)
    .setSubject('Envía otro comprobante para tu pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => paymentProofRetryVars(event.data, event.retry, links(globals)));

export const sellerNewSaleHandler = new EmailEventListener('seller-new-sale')
    .on(OrderStateTransitionEvent)
    .filter(sellerOrderReached('PaymentSettled'))
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.order.id))
    .setRecipient(event => event.data.workshop.adminEmail)
    .setFrom(FROM)
    .setSubject('Venta confirmada · pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => sellerNewSaleVars(event.data, links(globals)));

// ECOMM-99: registro y estado de talleres, al correo de administración del perfil. El aviso de solicitud nueva va al
// correo de soporte técnico (ECOMM-100), que publica SellerRegistrationNotifier solo si está configurado.
const pendingRegistration = (event: SellerRegisteredEvent) => event.profile.status === SellerProfileStatus.PENDING_APPROVAL && !!event.profile.adminEmail;
const sellerReached = (status: SellerProfileStatus) => (event: SellerProfileStatusChangedEvent) => event.profile.status === status && !!event.profile.adminEmail;

export const sellerRegistrationReceivedHandler = new EmailEventListener('seller-registration-received')
    .on(SellerRegisteredEvent)
    .filter(pendingRegistration)
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('Recibimos la solicitud de {{ workshop }}')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).help }));

export const sellerRegistrationAdminHandler = new EmailEventListener('seller-registration-admin')
    .on(SellerRegistrationAdminNoticeEvent)
    .setRecipient(event => event.recipient)
    .setFrom(FROM)
    .setSubject('Nueva solicitud de taller: {{ workshop }}')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).sellerReview(event.profile.id) }));

/** También al reactivar un taller suspendido o rechazado: vuelve a estar activo. */
export const sellerApprovedHandler = new EmailEventListener('seller-approved')
    .on(SellerProfileStatusChangedEvent)
    .filter(sellerReached(SellerProfileStatus.ACTIVE))
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('{{ workshop }} ya vende en CalzArte')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).dashboardLogin }));

export const sellerRejectedHandler = new EmailEventListener('seller-rejected')
    .on(SellerProfileStatusChangedEvent)
    .filter(sellerReached(SellerProfileStatus.REJECTED))
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('Tu solicitud de {{ workshop }} no fue aprobada')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).help }));

export const sellerSuspendedHandler = new EmailEventListener('seller-suspended')
    .on(SellerProfileStatusChangedEvent)
    .filter(sellerReached(SellerProfileStatus.SUSPENDED))
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('Suspendimos la cuenta de {{ workshop }}')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).help }));

/** ECOMM-152: con el tercer strike el taller queda bloqueado; el motivo lista los strikes y le indica acudir al GAD Cevallos. */
export const sellerBlockedHandler = new EmailEventListener('seller-blocked')
    .on(SellerProfileStatusChangedEvent)
    .filter(sellerReached(SellerProfileStatus.BLOCKED))
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('Bloqueamos el acceso de {{ workshop }} por 3 strikes')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).help }));

export const calzarteEmailHandlers = [
    emailVerificationHandler, accountWelcomeHandler, passwordResetHandler, passwordChangedHandler, emailAddressChangeHandler, administratorPasswordResetHandler,
    orderPlacedHandler, paymentReceiptHandler, orderShippedHandler, dispatchDocumentsHandler, orderCancelledHandler, sellerProofReviewHandler, sellerNewSaleHandler, reservationExtendedHandler, paymentProofRetryHandler,
    sellerRegistrationReceivedHandler, sellerRegistrationAdminHandler, sellerApprovedHandler, sellerRejectedHandler, sellerSuspendedHandler, sellerBlockedHandler,
];
