/**
 * Enlaces de los contactos de soporte técnico (ECOMM-85): correo, llamada y WhatsApp, construidos solo con datos
 * válidos (probado en tests/support). Solo depende de `lib/whatsapp-link.mjs` (bandeja local en desarrollo, ECOMM-194).
 */
import {whatsappHref} from '../../lib/whatsapp-link.mjs';

export interface SupportContact {
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    hours: string | null;
}

export type SupportLinkKind = 'email' | 'phone' | 'whatsapp';
export interface SupportLink { kind: SupportLinkKind; href: string; label: string }

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

/** Número de Ecuador en formato internacional sin «+»: 09… → 5939…, 03… → 5933…. */
function internationalDigits(value: string | null): string | null {
    const digits = (value ?? '').replace(/\D/g, '');
    return /^0\d{8,9}$/.test(digits) ? `593${digits.slice(1)}` : null;
}

export function supportContactLinks(contact: SupportContact | null | undefined): SupportLink[] {
    if (!contact) return [];
    const links: SupportLink[] = [];
    const email = contact.email?.trim();
    if (email && EMAIL.test(email)) links.push({kind: 'email', href: `mailto:${email}`, label: email});
    const phone = internationalDigits(contact.phone);
    if (phone) links.push({kind: 'phone', href: `tel:+${phone}`, label: contact.phone!.trim()});
    const whatsapp = internationalDigits(contact.whatsapp);
    if (whatsapp && /^5939\d{8}$/.test(whatsapp)) links.push({kind: 'whatsapp', href: whatsappHref(whatsapp), label: contact.whatsapp!.trim()});
    return links;
}

export interface FaqItem { id: string; category: string; question: string; answer: string }

/** Agrupa las preguntas por tema conservando el orden de aparición. */
export function groupFaqs(faqs: readonly FaqItem[]): Array<{category: string; items: FaqItem[]}> {
    const groups = new Map<string, FaqItem[]>();
    for (const faq of faqs) groups.set(faq.category, [...(groups.get(faq.category) ?? []), faq]);
    return [...groups].map(([category, items]) => ({category, items}));
}
