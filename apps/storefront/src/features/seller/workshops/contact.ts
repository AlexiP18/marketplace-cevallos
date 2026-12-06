/**
 * Enlaces de contacto de un taller, construidos solo con datos válidos (probado en tests/seller). Solo depende de
 * `lib/whatsapp-link.mjs`, que en desarrollo puede llevar WhatsApp a la bandeja local (ECOMM-194).
 */
import {whatsappHref} from '../../../lib/whatsapp-link.mjs';

export interface WorkshopSocialLinks {
    facebook?: string | null;
    instagram?: string | null;
    tiktok?: string | null;
    whatsapp?: string | null;
    website?: string | null;
    /** Enlace de Google Maps del local (ECOMM-76). */
    googleMaps?: string | null;
}

export type WorkshopContactKind = 'phone' | 'whatsapp' | 'facebook' | 'instagram' | 'tiktok' | 'website';
export interface WorkshopContactLink {
    kind: WorkshopContactKind;
    href: string;
    label: string;
}

/** Celular o fijo de Ecuador en formato internacional sin «+»: 09… → 5939…, 0X… → 593X…. */
export function ecuadorPhoneDigits(value: string | null | undefined): string | null {
    const raw = (value ?? '').trim();
    if (!raw || !/^[+\d\s().-]+$/.test(raw)) return null;
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('0') && (digits.length === 9 || digits.length === 10)) digits = `593${digits.slice(1)}`;
    return /^593\d{8,9}$/.test(digits) ? digits : null;
}

/** Solo URLs https: evita `javascript:`, `http:` u otros esquemas en enlaces públicos. */
export function safeHttpsUrl(value: string | null | undefined): string | null {
    const raw = (value ?? '').trim();
    if (!raw || raw.length > 500) return null;
    try {
        const url = new URL(raw);
        return url.protocol === 'https:' && url.hostname.includes('.') ? url.toString() : null;
    } catch {
        return null;
    }
}

export function workshopContactLinks(contactPhone: string | null | undefined, social: WorkshopSocialLinks | null | undefined): WorkshopContactLink[] {
    const links: WorkshopContactLink[] = [];
    const phone = ecuadorPhoneDigits(contactPhone);
    if (phone) links.push({kind: 'phone', href: `tel:+${phone}`, label: (contactPhone ?? '').trim()});
    const whatsapp = ecuadorPhoneDigits(social?.whatsapp);
    if (whatsapp) links.push({kind: 'whatsapp', href: whatsappHref(whatsapp), label: (social?.whatsapp ?? '').trim()});
    for (const kind of ['facebook', 'instagram', 'tiktok', 'website'] as const) {
        const href = safeHttpsUrl(social?.[kind]);
        if (href) links.push({kind, href, label: new URL(href).hostname.replace(/^www\./, '')});
    }
    return links;
}

/** WhatsApp del taller dueño de un producto (ECOMM-72): número internacional sin «+», por ejemplo 593962646958. */
export interface ProductWhatsappContact {
    whatsapp: string;
    workshopName: string;
    workshopSlug: string;
}

/** Enlace `wa.me` con el mensaje ya escrito; null si el número no es un celular de Ecuador en formato internacional. */
export function productWhatsappHref(whatsapp: string | null | undefined, message: string): string | null {
    if (!whatsapp || !/^5939\d{8}$/.test(whatsapp)) return null;
    return whatsappHref(whatsapp, message);
}

const MAPS_HOSTS = new Set(['maps.google.com', 'maps.google.com.ec', 'maps.app.goo.gl']);
const GOOGLE_HOSTS = new Set(['google.com', 'www.google.com', 'google.com.ec', 'www.google.com.ec']);

/** Enlace de Google Maps del taller (ECOMM-76): solo https y dominios de Google Maps, igual que valida el servidor. */
export function safeGoogleMapsUrl(value: string | null | undefined): string | null {
    const raw = (value ?? '').trim();
    if (!raw || raw.length > 500) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        const host = url.hostname.toLowerCase();
        const ok = MAPS_HOSTS.has(host)
            || (GOOGLE_HOSTS.has(host) && (url.pathname === '/maps' || url.pathname.startsWith('/maps/')))
            || (host === 'goo.gl' && url.pathname.startsWith('/maps'));
        return ok ? url.toString() : null;
    } catch {
        return null;
    }
}

/** Talla y pares de una curva mayorista (ECOMM-83). */
export interface CurvePair {
    size: string;
    quantity: number;
}

/** Tallas de la curva con pares, en orden de talla. */
export function curveLines(lines: readonly CurvePair[]): CurvePair[] {
    return lines.filter(line => Number.isInteger(line.quantity) && line.quantity > 0)
        .sort((a, b) => a.size.localeCompare(b.size, 'es', {numeric: true}));
}

/** Imagen que se puede enlazar en el mensaje: https o, en desarrollo, el servidor local. */
export function messageImageUrl(value: string | null | undefined): string | null {
    const raw = (value ?? '').trim();
    if (!raw || raw.length > 500) return null;
    try {
        const url = new URL(raw);
        if (url.username || url.password) return null;
        const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
        return url.protocol === 'https:' || local ? url.toString() : null;
    } catch {
        return null;
    }
}
