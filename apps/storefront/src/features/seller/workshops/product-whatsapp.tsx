import {MessageCircle} from 'lucide-react';
import {useLocale, useTranslations} from 'next-intl';
import {buildCanonicalUrl} from '@/config/metadata';
import {curveLines, messageImageUrl, productWhatsappHref, type CurvePair, type ProductWhatsappContact} from './contact';

/**
 * Curva armada en el catálogo Mayorista B2B (ECOMM-83): tallas con pares, imagen y detalles. Sin precios: el precio
 * mayorista se negocia con el taller (ECOMM-93).
 */
export interface WholesaleWhatsappCurve {
    lines: readonly CurvePair[];
    image?: string | null;
    color?: string | null;
    material?: string | null;
    sole?: string | null;
}

/** «cuero» → «Cuero»; siglas de materiales («tr», «pu», «eva») en mayúsculas. */
const label = (value: string) => value.length <= 3 ? value.toLocaleUpperCase('es') : value.charAt(0).toLocaleUpperCase('es') + value.slice(1);

/**
 * Botón para pedir información de un producto al taller por WhatsApp (ECOMM-72). Sirve en componentes de servidor
 * y de cliente; va fuera del enlace de la tarjeta para no anidar enlaces. Con una curva mayorista armada, el mensaje
 * lleva la imagen, cada talla con sus pares y el total de pares, y pide el precio mayorista (ECOMM-83, ECOMM-93).
 * ECOMM-245: en una tarjeta angosta muestra solo «WhatsApp», en una línea; el nombre accesible no cambia.
 */
export function ProductWhatsappButton({contact, productName, productSlug, wholesale, className = ''}: {
    contact?: ProductWhatsappContact | null;
    productName: string;
    productSlug: string;
    wholesale?: WholesaleWhatsappCurve | null;
    className?: string;
}) {
    const t = useTranslations('Workshops');
    const locale = useLocale();
    if (!contact) return null;
    const url = buildCanonicalUrl(`/${locale}/product/${encodeURIComponent(productSlug)}`);
    const lines = wholesale ? curveLines(wholesale.lines) : [];
    let message: string;
    if (wholesale && lines.length) {
        const pairs = lines.reduce((sum, line) => sum + line.quantity, 0);
        const details = [
            wholesale.color && t('whatsappColor', {value: wholesale.color}),
            wholesale.material && t('whatsappUpper', {value: label(wholesale.material)}),
            wholesale.sole && t('whatsappSole', {value: label(wholesale.sole)}),
        ].filter(Boolean).join(' · ');
        const image = messageImageUrl(wholesale.image);
        // WhatsApp muestra la vista previa del primer enlace: la imagen va antes que la ficha.
        message = [
            t('whatsappWholesaleIntro', {workshop: contact.workshopName, product: productName}),
            details,
            image && t('whatsappWholesaleImage', {url: image}),
            t('whatsappWholesaleCurve', {count: pairs}),
            ...lines.map(line => t('whatsappWholesaleLine', {size: line.size, count: line.quantity})),
            t('whatsappWholesaleTotal', {count: pairs}),
            t('whatsappWholesaleAskPrice'),
            t('whatsappWholesaleLink', {url}),
        ].filter(Boolean).join('\n');
    } else {
        message = t('whatsappProductMessage', {workshop: contact.workshopName, product: productName, url});
    }
    const href = productWhatsappHref(contact.whatsapp, message);
    if (!href) return null;
    // Con una curva armada, Mayorista B2B cotiza (ECOMM-91): no hay compra al por mayor en la tienda.
    const quoting = Boolean(wholesale && lines.length);
    return <div className="@container w-full"><a href={href} target="_blank" rel="noopener noreferrer"
              aria-label={t(quoting ? 'quoteWhatsappLabel' : 'askWhatsappLabel', {product: productName, workshop: contact.workshopName})}
              className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0E6F3A] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0A562C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F3A] ${className}`}>
        <MessageCircle className="size-4 shrink-0" aria-hidden="true"/>
        <span className="@min-[13.5rem]:hidden">{t(quoting ? 'quoteWhatsappShort' : 'askWhatsappShort')}</span>
        <span className="hidden @min-[13.5rem]:inline">{t(quoting ? 'quoteWhatsapp' : 'askWhatsapp')}</span>
    </a></div>;
}
