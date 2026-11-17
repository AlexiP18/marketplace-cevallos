import { HistoryEntryType } from '@vendure/common/lib/generated-types';
import {
    AccountRegistrationEvent, AccountVerifiedEvent, HistoryEntryEvent, ID, IdentifierChangeRequestEvent,
    Injector, NativeAuthenticationMethod, OrderStateTransitionEvent, PasswordResetEvent, User,
} from '@vendure/core';
import { EmailEventListener } from '@vendure/email-plugin';
import { MarketplaceOrderReservedEvent } from '../marketplace/events/order-reserved.event';
import { PaymentProofSubmittedEvent } from '../warehouse/events/payment-proof-submitted.event';
import { orderCancelledVars, orderPlacedVars, orderShippedVars, paymentReceiptVars, sellerNewSaleVars, sellerProfileVars, sellerProofReviewVars } from './email-content';
import { SellerRegisteredEvent } from '../multivendor/events/seller-registered.event';
import { SellerProfileStatusChangedEvent } from '../multivendor/events/seller-profile-status-changed.event';
import { SellerProfileStatus } from '../multivendor/types';
import { emailLinks, firstName, formatDateTime } from './email-format';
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

export const sellerNewSaleHandler = new EmailEventListener('seller-new-sale')
    .on(OrderStateTransitionEvent)
    .filter(sellerOrderReached('PaymentSettled'))
    .loadData(({ event, injector }) => data(injector).sellerOrder(event.ctx, event.order.id))
    .setRecipient(event => event.data.workshop.adminEmail)
    .setFrom(FROM)
    .setSubject('Venta confirmada · pedido {{ orderCode }}')
    .setTemplateVars((event, globals) => sellerNewSaleVars(event.data, links(globals)));

// ECOMM-99: registro y estado de talleres. Van al correo de administración del perfil; el aviso de solicitud nueva va
// además al administrador del marketplace (MARKETPLACE_ADMIN_EMAIL), si está configurado.
const pendingRegistration = (event: SellerRegisteredEvent) => event.profile.status === SellerProfileStatus.PENDING_APPROVAL && !!event.profile.adminEmail;
const sellerReached = (status: SellerProfileStatus) => (event: SellerProfileStatusChangedEvent) => event.profile.status === status && !!event.profile.adminEmail;

export const sellerRegistrationReceivedHandler = new EmailEventListener('seller-registration-received')
    .on(SellerRegisteredEvent)
    .filter(pendingRegistration)
    .setRecipient(event => event.profile.adminEmail)
    .setFrom(FROM)
    .setSubject('Recibimos la solicitud de {{ workshop }}')
    .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).help }));

/** Sin dirección configurada no se envía: el filtro descarta el evento. */
export function sellerRegistrationAdminHandler(recipient?: string | null) {
    const to = recipient?.trim() || '';
    return new EmailEventListener('seller-registration-admin')
        .on(SellerRegisteredEvent)
        .filter(event => !!to && pendingRegistration(event))
        .setRecipient(() => to)
        .setFrom(FROM)
        .setSubject('Nueva solicitud de taller: {{ workshop }}')
        .setTemplateVars((event, globals) => ({ ...sellerProfileVars(event.profile, links(globals)), actionUrl: links(globals).sellerReview(event.profile.id) }));
}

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

export interface CalzarteEmailOptions {
    /** Correo del administrador del marketplace para los avisos de solicitudes de talleres (ECOMM-99). */
    adminNotificationEmail?: string | null;
}

export function createCalzarteEmailHandlers(options: CalzarteEmailOptions = {}) {
    return [
        emailVerificationHandler, accountWelcomeHandler, passwordResetHandler, passwordChangedHandler, emailAddressChangeHandler,
        orderPlacedHandler, paymentReceiptHandler, orderShippedHandler, orderCancelledHandler, sellerProofReviewHandler, sellerNewSaleHandler,
        sellerRegistrationReceivedHandler, sellerRegistrationAdminHandler(options.adminNotificationEmail), sellerApprovedHandler,
        sellerRejectedHandler, sellerSuspendedHandler,
    ];
}

/** Todos los manejadores, sin aviso al administrador (pruebas y referencia). */
export const calzarteEmailHandlers = createCalzarteEmailHandlers();
