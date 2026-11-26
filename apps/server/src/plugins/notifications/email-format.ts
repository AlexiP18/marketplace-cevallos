import { AGGREGATE_CANCELLED_REASON, RESERVATION_EXPIRED_REASON } from '../marketplace/order-cancellation';

/**
 * Formato, enlaces y preparación de las plantillas de los correos transaccionales (ECOMM-87). Módulo puro: no usa
 * servicios de Vendure ni la base de datos.
 */

const LOCALE = 'es-EC';
const TIME_ZONE = 'America/Guayaquil';

/** Marcadores que se usan al diseñar en RGE Studio, donde los enlaces deben ser URL completas. */
const LINK_PLACEHOLDER = /https:\/\/calzarte\.invalid\/var\/([A-Za-z][A-Za-z0-9]*)/g;
const EACH_ROW = /<tr([^>]*)>((?:(?!<\/?tr[\s>])[\s\S])*?)\[\[each ([A-Za-z][A-Za-z0-9]*)\]\]((?:(?!<\/?tr[\s>])[\s\S])*?)<\/tr>/g;

/**
 * Convierte el HTML exportado de RGE Studio en una plantilla Handlebars: `https://calzarte.invalid/var/x` pasa a
 * `{{x}}` y la fila de tabla marcada con `[[each lista]]` se repite por cada elemento de la lista.
 */
export function prepareRgeTemplate(html: string) {
    const prepared = html
        .replace(LINK_PLACEHOLDER, '{{$1}}')
        .replace(EACH_ROW, (_, attributes: string, before: string, list: string, after: string) => `{{#each ${list}}}<tr${attributes}>${before}${after}</tr>{{/each}}`);
    if (/calzarte\.invalid|\[\[each /.test(prepared)) throw new Error('La plantilla de RGE tiene marcadores sin convertir.');
    return prepared;
}

export function formatMoney(minorUnits: number, currencyCode = 'USD') {
    return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: currencyCode }).format(minorUnits / 100);
}

export function formatDateTime(value: Date | string) {
    // Formato de 24 horas: «p. m.» terminaría en doble punto al final de una oración.
    return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23', timeZone: TIME_ZONE }).format(new Date(value));
}

type Person = { firstName?: string | null; lastName?: string | null } | null | undefined;

export function firstName(person: Person) {
    return person?.firstName?.trim() || 'cliente';
}

export function fullName(person: Person) {
    return [person?.firstName, person?.lastName].map(part => part?.trim()).filter(Boolean).join(' ') || 'Cliente';
}

type Address = { streetLine1?: string | null; streetLine2?: string | null; city?: string | null; province?: string | null } | null | undefined;

export function formatAddress(address: Address) {
    return [address?.streetLine1, address?.streetLine2, address?.city, address?.province].map(part => part?.trim()).filter(Boolean).join(', ') || 'Sin dirección registrada';
}

/** Métodos de pago que registran el checkout y la revisión de comprobantes. */
const PAYMENT_METHODS: Record<string, string> = {
    'paypal-taller': 'PayPal',
    'paypal-payment-handler': 'PayPal',
    'transferencia-validada': 'Transferencia o billetera digital',
    'dummy-payment-handler': 'Pago de prueba',
};

export function paymentMethodLabel(method: string, metadata?: Record<string, unknown> | null) {
    const label = PAYMENT_METHODS[method] ?? method;
    const institution = typeof metadata?.institution === 'string' ? metadata.institution.trim() : '';
    return institution ? `${label} · ${institution}` : label;
}

/** Texto para el cliente a partir del motivo que quedó en el historial del pedido. */
export function cancellationReason(reason?: string | null) {
    const text = reason?.trim();
    if (!text) return 'El taller canceló esta parte del pedido.';
    if (text === RESERVATION_EXPIRED_REASON) return 'La reserva venció antes de que se confirmara el pago.';
    if (text === AGGREGATE_CANCELLED_REASON) return 'Se canceló el pedido completo.';
    return text;
}

export interface EmailUrls {
    /** Origen público de la tienda, sin barra final. */
    storefrontUrl: string;
    /** Dirección del dashboard de Vendure, sin barra final. */
    dashboardUrl: string;
}

/** Enlaces de la tienda (en español) y del dashboard que usan los correos. */
export function emailLinks({ storefrontUrl, dashboardUrl }: EmailUrls) {
    const shop = (path: string) => `${storefrontUrl}/es${path}`;
    const withToken = (path: string, token?: string | null) => `${shop(path)}?token=${encodeURIComponent(token ?? '')}`;
    return {
        verify: (token?: string | null) => withToken('/verify', token),
        resetPassword: (token?: string | null) => withToken('/reset-password', token),
        changeEmail: (token?: string | null) => withToken('/account/verify-email', token),
        forgotPassword: shop('/forgot-password'),
        checkout: shop('/checkout'),
        catalog: shop('/search'),
        help: shop('/help'),
        order: (code: string) => shop(`/account/orders/${encodeURIComponent(code)}`),
        dispatch: `${dashboardUrl}/warehouse/dispatch`,
        // ECOMM-120: abre el pedido en Pagos y despacho.
        dispatchOrder: (id: string | number) => `${dashboardUrl}/warehouse/dispatch?pedido=${encodeURIComponent(String(id))}`,
        // ECOMM-99: registro y estado de talleres.
        workshop: (slug: string) => shop(`/workshops/${encodeURIComponent(slug)}`),
        dashboardLogin: `${dashboardUrl}/login`,
        // ECOMM-132: el token va en el fragmento (#), que el navegador no envía al servidor ni en el Referer.
        dashboardResetPassword: (token?: string | null) => `${dashboardUrl}/login#restablecer=${encodeURIComponent(token ?? '')}`,
        sellerReview: (id: string | number) => `${dashboardUrl}/seller-profiles/${encodeURIComponent(String(id))}`,
    };
}

/** Variables comunes de todas las plantillas: remitente, direcciones base y el enlace de ayuda del pie. */
export function emailGlobals(urls: EmailUrls & { fromAddress: string }) {
    const clean = (url: string) => url.trim().replace(/\/+$/, '');
    const base = { storefrontUrl: clean(urls.storefrontUrl), dashboardUrl: clean(urls.dashboardUrl) };
    return {
        fromAddress: urls.fromAddress,
        ...base,
        helpUrl: emailLinks(base).help,
        // ECOMM-97: logos de la tienda en PNG (los clientes de correo no muestran SVG); ver scripts/email-logos.mjs.
        emailLogoUrl: `${base.storefrontUrl}/brand/email/calzarte-header.png`,
        emailIconUrl: `${base.storefrontUrl}/brand/email/calzarte-icon.png`,
    };
}
