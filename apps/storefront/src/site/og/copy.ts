import {sortSizeOptions} from '@/features/products/product-options';
import {isSizeOptionGroup} from '@/features/products/size-guide';
import {toIntlLocale} from '@/platform/i18n/locale-utils';

export type OgLocaleKey = 'es' | 'en' | 'de';

export interface OgCopy {
    brand: string;
    hub: string;
    homeEyebrow: string;
    homeHeadline: string;
    homeSubtitle: string;
    pillMakers: string;
    pillWholesale: string;
    pillPayments: string;
    productEyebrow: string;
    workshopPrefix: string;
    priceFrom: string;
    priceConsult: string;
    sizesPrefix: string;
    inStockLabel: string;
    noPhotoLabel: string;
    productFallbackName: string;
    workshopEyebrow: string;
    workshopLocationFallback: string;
    workshopAction: string;
    workshopFallbackName: string;
    footerOrigin: string;
}

const OG_DICTIONARY: Record<OgLocaleKey, OgCopy> = {
    es: {
        brand: 'CalzArte',
        hub: 'GAD Cevallos HUB',
        homeEyebrow: 'Marketplace oficial de calzado',
        homeHeadline: 'Calzado artesanal y directo de taller',
        homeSubtitle:
            'Compra al detal o cotiza al por mayor directamente con productores verificados de Cevallos, Ecuador.',
        pillMakers: 'Talleres locales',
        pillWholesale: 'Detal y Mayorista B2B',
        pillPayments: 'Pago seguro y local',
        productEyebrow: 'Ficha oficial de calzado',
        workshopPrefix: 'Taller',
        priceFrom: 'Desde',
        priceConsult: 'Precio según combinación',
        sizesPrefix: 'Tallas',
        inStockLabel: 'Stock verificado',
        noPhotoLabel: 'Catálogo verificado de Cevallos',
        productFallbackName: 'Calzado artesanal de Cevallos',
        workshopEyebrow: 'Taller productor verificado',
        workshopLocationFallback: 'Cantón Cevallos, Tungurahua, Ecuador',
        workshopAction: 'Catálogo directo al detal y Mayorista B2B',
        workshopFallbackName: 'Taller productor CalzArte',
        footerOrigin: 'Cevallos, Ecuador',
    },
    en: {
        brand: 'CalzArte',
        hub: 'GAD Cevallos HUB',
        homeEyebrow: 'Official footwear marketplace',
        homeHeadline: 'Workshop-direct footwear from Cevallos',
        homeSubtitle:
            'Shop retail pairs or request wholesale quotes directly from verified makers in Cevallos, Ecuador.',
        pillMakers: 'Local workshops',
        pillWholesale: 'Retail and Wholesale B2B',
        pillPayments: 'Verified local payment',
        productEyebrow: 'Official footwear sheet',
        workshopPrefix: 'Workshop',
        priceFrom: 'From',
        priceConsult: 'Request quote',
        sizesPrefix: 'Sizes',
        inStockLabel: 'Verified stock',
        noPhotoLabel: 'Verified Cevallos catalog',
        productFallbackName: 'Cevallos artisan footwear',
        workshopEyebrow: 'Verified maker workshop',
        workshopLocationFallback: 'Cevallos, Tungurahua, Ecuador',
        workshopAction: 'Direct retail and Wholesale B2B catalog',
        workshopFallbackName: 'CalzArte Maker Workshop',
        footerOrigin: 'Cevallos, Ecuador',
    },
    de: {
        brand: 'CalzArte',
        hub: 'GAD Cevallos HUB',
        homeEyebrow: 'Offizieller Schuhmarktplatz',
        homeHeadline: 'Schuhe direkt aus Werkstätten',
        homeSubtitle:
            'Einzelpaare kaufen oder Großhandelsangebote direkt bei verifizierten Betrieben in Cevallos anfragen.',
        pillMakers: 'Lokale Werkstätten',
        pillWholesale: 'Einzel- und B2B-Handel',
        pillPayments: 'Sichere Zahlung',
        productEyebrow: 'Offizielles Produktblatt',
        workshopPrefix: 'Werkstatt',
        priceFrom: 'Ab',
        priceConsult: 'Preis auf Anfrage',
        sizesPrefix: 'Größen',
        inStockLabel: 'Geprüfter Bestand',
        noPhotoLabel: 'Verifizierter Katalog aus Cevallos',
        productFallbackName: 'Handgefertigte Schuhe aus Cevallos',
        workshopEyebrow: 'Verifizierte Werkstatt',
        workshopLocationFallback: 'Cevallos, Tungurahua, Ecuador',
        workshopAction: 'Direkter Einzel- und B2B-Katalog',
        workshopFallbackName: 'CalzArte Werkstatt',
        footerOrigin: 'Cevallos, Ecuador',
    },
};

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);

export const OG_IMAGE_SIZE = {
    width: 1200,
    height: 630,
} as const;

export function getOgCopy(locale: string): OgCopy {
    if (locale === 'en' || locale === 'de') {
        return OG_DICTIONARY[locale];
    }
    return OG_DICTIONARY.es;
}

export function truncateOgText(value: string | null | undefined, maxLength: number): string {
    if (!value) return '';
    const normalized = value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxLength) return normalized;
    const slice = normalized.slice(0, maxLength);
    const lastSpace = slice.lastIndexOf(' ');
    return `${lastSpace > 12 ? slice.slice(0, lastSpace) : slice}...`;
}

export function formatOgPrice(minorUnits: number, currencyCode: string, locale: string): string {
    return new Intl.NumberFormat(toIntlLocale(locale), {
        style: 'currency',
        currency: currencyCode || 'USD',
    }).format(minorUnits / 100);
}

export function formatOgSizes(
    optionGroups: Array<{code: string; name: string; options: Array<{name: string}>}>,
    copy: OgCopy,
): string | null {
    const sizeGroup = optionGroups.find(group => isSizeOptionGroup(group.code));
    if (!sizeGroup || sizeGroup.options.length === 0) return null;
    const sorted = sortSizeOptions(sizeGroup.code, sizeGroup.options)
        .map(option => option.name.trim())
        .filter(Boolean);
    if (sorted.length === 0) return null;
    if (sorted.length <= 6) {
        return `${copy.sizesPrefix}: ${sorted.join(', ')}`;
    }
    return `${copy.sizesPrefix}: ${sorted[0]} a ${sorted[sorted.length - 1]}`;
}

export function preferredOgImageUrls(rawUrl: string): string[] {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return [];
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return [];
    }

    const candidates: string[] = [];
    if (parsed.pathname.includes('/assets/')) {
        const pngUrl = new URL(parsed.toString());
        pngUrl.searchParams.set('format', 'png');
        candidates.push(pngUrl.toString());
    } else if (
        parsed.hostname === 'res.cloudinary.com' &&
        parsed.pathname.includes('/image/upload/') &&
        !parsed.pathname.includes('/image/upload/f_png')
    ) {
        const cloudinaryUrl = new URL(parsed.toString());
        cloudinaryUrl.pathname = cloudinaryUrl.pathname.replace(
            '/image/upload/',
            '/image/upload/f_png,w_720,c_limit/',
        );
        candidates.push(cloudinaryUrl.toString());
    }

    candidates.push(parsed.toString());
    return [...new Set(candidates)];
}

export async function fetchSafeDataUri(url?: string | null): Promise<string | null> {
    if (!url) return null;
    const candidates = preferredOgImageUrls(url);
    for (const candidate of candidates) {
        try {
            const response = await fetch(candidate, {
                signal: AbortSignal.timeout(2500),
            });
            if (!response.ok) continue;
            const rawType = response.headers.get('content-type') || '';
            const mime = rawType.split(';')[0].trim().toLowerCase();
            if (!ALLOWED_IMAGE_MIME.has(mime)) continue;
            const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
            const arrayBuffer = await response.arrayBuffer();
            if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
                continue;
            }
            const base64 = Buffer.from(arrayBuffer).toString('base64');
            return `data:${normalizedMime};base64,${base64}`;
        } catch {
            // Try next candidate format.
        }
    }
    return null;
}
