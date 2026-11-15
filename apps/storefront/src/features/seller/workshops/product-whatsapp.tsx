import {MessageCircle} from 'lucide-react';
import {useLocale, useTranslations} from 'next-intl';
import {buildCanonicalUrl} from '@/config/metadata';
import {productWhatsappHref, type ProductWhatsappContact} from './contact';

/**
 * Botón para pedir información de un producto al taller por WhatsApp (ECOMM-72). Sirve en componentes de servidor
 * y de cliente; va fuera del enlace de la tarjeta para no anidar enlaces.
 */
export function ProductWhatsappButton({contact, productName, productSlug, className = ''}: {
    contact?: ProductWhatsappContact | null;
    productName: string;
    productSlug: string;
    className?: string;
}) {
    const t = useTranslations('Workshops');
    const locale = useLocale();
    if (!contact) return null;
    const message = t('whatsappProductMessage', {
        workshop: contact.workshopName,
        product: productName,
        url: buildCanonicalUrl(`/${locale}/product/${encodeURIComponent(productSlug)}`),
    });
    const href = productWhatsappHref(contact.whatsapp, message);
    if (!href) return null;
    return <a href={href} target="_blank" rel="noopener noreferrer"
              aria-label={t('askWhatsappLabel', {product: productName, workshop: contact.workshopName})}
              className={`inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#128C4A] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0E6F3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C4A] ${className}`}>
        <MessageCircle className="size-4 shrink-0" aria-hidden="true"/>
        <span>{t('askWhatsapp')}</span>
    </a>;
}
