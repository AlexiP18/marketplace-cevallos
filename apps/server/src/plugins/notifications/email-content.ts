import { declaredWallets, digitalWalletName } from '../multivendor/digital-wallets';
import { cancellationReason, emailLinks, firstName, formatAddress, formatDateTime, formatMoney, fullName, paymentMethodLabel } from './email-format';

/**
 * Variables de cada correo de pedidos (ECOMM-87) a partir de los datos que carga NotificationDataService. Son
 * funciones puras sobre la forma de las entidades para probarlas sin base de datos.
 */

type Links = ReturnType<typeof emailLinks>;
type Translated = { languageCode: string; name: string };
type Customer = { firstName?: string | null; lastName?: string | null; emailAddress: string };
type Payment = { id: number | string; method: string; state: string; transactionId?: string | null; metadata?: Record<string, unknown> | null; updatedAt?: Date };
type Line = { quantity: number; proratedLinePriceWithTax: number; productVariant?: { sku: string; name?: string; translations?: Translated[] } };
type Fulfillment = { id: number | string; method: string; trackingCode?: string | null };
type Address = { streetLine1?: string | null; streetLine2?: string | null; city?: string | null; province?: string | null };

export type EmailOrder = {
    code: string;
    currencyCode: string;
    customer?: Customer | null;
    lines: Line[];
    payments?: Payment[];
    fulfillments?: Fulfillment[];
    shippingAddress?: Address | null;
    subTotalWithTax: number;
    shippingWithTax: number;
    totalWithTax: number;
};
export type EmailAggregate = Pick<EmailOrder, 'code' | 'payments' | 'shippingAddress'> & {
    shippingLines?: Array<{ shippingMethod?: { name?: string; translations?: Translated[] } | null }>;
};
export type EmailWorkshop = { businessName: string; adminEmail: string };
/** Pedido de un taller con su pedido principal (el código que conoce el cliente) y el perfil del taller. */
export type SellerOrderData = { order: EmailOrder; aggregate?: EmailAggregate | null; workshop: EmailWorkshop };

const translatedName = (item?: { name?: string; translations?: Translated[] } | null) =>
    item?.name || item?.translations?.find(translation => translation.languageCode === 'es')?.name || item?.translations?.[0]?.name || '';
const lineName = (line: Line) => translatedName(line.productVariant) || line.productVariant?.sku || 'Producto';
const pairs = (lines: Line[]) => lines.reduce((sum, line) => sum + line.quantity, 0);
const byId = <T extends { id: number | string }>(items: T[] = []) => [...items].sort((a, b) => Number(a.id) - Number(b.id));
const last = <T>(items: T[]): T | undefined => items[items.length - 1];
/** Código que ve el cliente: el del pedido principal, no el de la parte de cada taller. */
const customerCode = ({ order, aggregate }: SellerOrderData) => aggregate?.code ?? order.code;

/** Pago confirmado del taller; si se cobró el carrito completo, el pago real está en el pedido principal. */
export function settledPayment(order: Pick<EmailOrder, 'payments'>, aggregate?: Pick<EmailOrder, 'payments'> | null) {
    const own = last(byId(order.payments).filter(payment => payment.state === 'Settled'));
    if (own?.method !== 'aggregate-payment-share') return own;
    return last(byId(aggregate?.payments).filter(payment => payment.state === 'Settled')) ?? own;
}

export function orderPlacedVars(order: Pick<EmailOrder, 'code' | 'currencyCode' | 'customer'>, workshops: Array<{ name: string; lines: Line[]; totalWithTax: number }>, expiresAt: Date, links: Links) {
    return {
        customerName: firstName(order.customer),
        orderCode: order.code,
        deadline: formatDateTime(expiresAt),
        workshops: workshops.map(workshop => ({ name: workshop.name, pairs: pairs(workshop.lines), amount: formatMoney(workshop.totalWithTax, order.currencyCode) })),
        totalPairs: workshops.reduce((sum, workshop) => sum + pairs(workshop.lines), 0),
        total: formatMoney(workshops.reduce((sum, workshop) => sum + workshop.totalWithTax, 0), order.currencyCode),
        actionUrl: links.checkout,
    };
}

export function paymentReceiptVars(data: SellerOrderData, links: Links) {
    const { order } = data;
    const payment = settledPayment(order, data.aggregate);
    const money = (value: number) => formatMoney(value, order.currencyCode);
    return {
        customerName: firstName(order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        paidAt: formatDateTime(payment?.updatedAt ?? new Date()),
        paymentMethod: payment ? paymentMethodLabel(payment.method, payment.metadata) : 'Pago registrado',
        reference: payment?.transactionId || 'Sin referencia',
        lines: order.lines.map(line => ({ name: lineName(line), quantity: line.quantity, lineTotal: money(line.proratedLinePriceWithTax) })),
        subtotal: money(order.subTotalWithTax),
        shipping: money(order.shippingWithTax),
        total: money(order.totalWithTax),
        totalPairs: pairs(order.lines),
        actionUrl: links.order(customerCode(data)),
    };
}

export function orderShippedVars(data: SellerOrderData, links: Links) {
    const { order } = data;
    const fulfillment = last(byId(order.fulfillments));
    return {
        customerName: firstName(order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        carrier: fulfillment?.method || 'Por confirmar',
        trackingCode: fulfillment?.trackingCode || 'Por confirmar',
        address: formatAddress(order.shippingAddress ?? data.aggregate?.shippingAddress),
        lines: order.lines.map(line => ({ name: lineName(line), quantity: line.quantity })),
        actionUrl: links.order(customerCode(data)),
    };
}

/** ECOMM-141: documentos del despacho (guías de remisión y factura electrónica) que el taller envía al comprador. */
export function dispatchDocumentsVars(data: SellerOrderData, dispatch: { carrier: string; trackingCode: string }, documents: Array<{ fileName: string }>, links: Links) {
    return {
        customerName: firstName(data.order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        carrier: dispatch.carrier || 'Por confirmar',
        trackingCode: dispatch.trackingCode || 'Por confirmar',
        documentsSummary: documents.length ? documents.map(document => document.fileName).join(', ') : 'Sin documentos adjuntos',
        lines: data.order.lines.map(line => ({ name: lineName(line), quantity: line.quantity })),
        actionUrl: links.order(customerCode(data)),
    };
}

export function orderCancelledVars(data: SellerOrderData, reason: string | undefined, links: Links) {
    return {
        customerName: firstName(data.order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        reason: cancellationReason(reason),
        actionUrl: links.catalog,
    };
}

/** ECOMM-127: el taller extendió el plazo de pago por acuerdo con el comprador. */
export function reservationExtendedVars(data: SellerOrderData, extension: { expiresAt: Date; reason: string }, links: Links) {
    return {
        customerName: firstName(data.order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        deadline: formatDateTime(extension.expiresAt),
        reason: extension.reason,
        actionUrl: links.checkout,
    };
}

/**
 * ECOMM-164: el taller rechazó el comprobante y retuvo la reserva. El enlace abre el pedido en «Mis pedidos», donde el
 * comprador ve el motivo y envía otro comprobante.
 */
export function paymentProofRetryVars(data: SellerOrderData, retry: { expiresAt: Date | null; reason: string }, links: Links) {
    return {
        customerName: firstName(data.order.customer),
        workshop: data.workshop.businessName,
        orderCode: customerCode(data),
        deadline: retry.expiresAt ? formatDateTime(retry.expiresAt) : 'el plazo de tu reserva',
        reason: retry.reason,
        actionUrl: links.order(customerCode(data)),
    };
}

/** Aviso al taller: usa el código de su pedido, que es el que muestra «Pagos y despacho». */
export function sellerNewSaleVars(data: SellerOrderData, links: Links) {
    const { order } = data;
    const payment = settledPayment(order, data.aggregate);
    return {
        workshop: data.workshop.businessName,
        orderCode: order.code,
        customer: fullName(order.customer),
        total: formatMoney(order.totalWithTax, order.currencyCode),
        paymentMethod: payment ? paymentMethodLabel(payment.method, payment.metadata) : 'Pago registrado',
        lines: order.lines.map(line => ({ sku: line.productVariant?.sku ?? '', name: lineName(line), quantity: line.quantity })),
        totalPairs: pairs(order.lines),
        address: formatAddress(order.shippingAddress ?? data.aggregate?.shippingAddress),
        shippingMethod: translatedName(data.aggregate?.shippingLines?.[0]?.shippingMethod) || 'Por coordinar',
        actionUrl: links.dispatch,
    };
}

export function sellerProofReviewVars(data: { workshop: EmailWorkshop; orderCode: string; customer?: Customer | null }, proof: { orderId: string | number; amount: number; currencyCode: string; reference: string; institution: string; expiresAt: Date }, links: Links) {
    return {
        workshop: data.workshop.businessName,
        customer: fullName(data.customer),
        orderCode: data.orderCode,
        amount: formatMoney(proof.amount, proof.currencyCode),
        institution: proof.institution,
        reference: proof.reference,
        deadline: formatDateTime(proof.expiresAt),
        actionUrl: links.dispatchOrder(proof.orderId),
    };
}

/** Datos del perfil de taller que usan los correos de registro y de estado (ECOMM-99). */
export interface EmailSellerProfile {
    id: string | number;
    businessName: string;
    slug: string;
    ruc: string;
    adminEmail: string;
    adminFirstName?: string | null;
    adminLastName?: string | null;
    adminPhone?: string | null;
    paymentModalities?: { paypal?: boolean; transferenciaBancaria?: boolean; pagoEnLocal?: boolean; billeterasDigitales?: string[] } | null;
    rejectionReason?: string | null;
}

/** Modalidades declaradas en el registro, en el orden del formulario. */
export function sellerPaymentMethods(modalities: EmailSellerProfile['paymentModalities']) {
    const wallets = declaredWallets(modalities?.billeterasDigitales).map(code => digitalWalletName(code) ?? code);
    const methods = [
        modalities?.transferenciaBancaria && 'Transferencia bancaria',
        modalities?.pagoEnLocal && 'Pago en local',
        modalities?.paypal && 'PayPal',
        ...wallets,
    ].filter(Boolean);
    return methods.length ? methods.join(' · ') : 'Sin modalidades declaradas';
}

export function sellerProfileVars(profile: EmailSellerProfile, links: Links) {
    return {
        workshop: profile.businessName,
        adminName: profile.adminFirstName?.trim() || profile.businessName,
        responsible: [profile.adminFirstName, profile.adminLastName].map(part => part?.trim()).filter(Boolean).join(' ') || profile.businessName,
        email: profile.adminEmail,
        phone: profile.adminPhone?.trim() || '—',
        ruc: profile.ruc,
        paymentMethods: sellerPaymentMethods(profile.paymentModalities),
        reason: profile.rejectionReason?.trim() || 'Sin motivo indicado.',
        storefrontPage: links.workshop(profile.slug),
    };
}
