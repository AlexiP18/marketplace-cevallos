/**
 * Personalización pública de un taller (ECOMM-68). El servidor valida y arma estos valores; aquí se vuelven a
 * comprobar antes de usarlos en `style`, como defensa en profundidad (sin dependencias, probado en tests/seller).
 */
import type {WorkshopContactLink} from './contact';

export interface WorkshopStorefront {
    backgroundType: 'PRESET' | 'GRADIENT' | 'SOLID' | 'IMAGE';
    backgroundCss: string | null;
    backgroundImage: {preview: string} | null;
    overlayOpacity: number;
    textColor: string;
    primaryColor: string;
    primaryForeground: string;
    accentColor: string;
    accentForeground: string;
    tagline: string;
    about: string;
    schedule: string;
    showAddress: boolean;
    showPhone: boolean;
    showEmail: boolean;
    showWhatsapp: boolean;
    showSocial: boolean;
    showWholesaleLink: boolean;
}

export interface WorkshopHeaderTheme {
    backgroundCss: string | null;
    image: string | null;
    overlay: number;
    text: string;
    primary: string;
    primaryForeground: string;
    accent: string;
    accentForeground: string;
}

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (value: string, fallback: string) => (HEX.test(value) ? value : fallback);

/** Gradientes, colores y patrones SVG en `data:`; nada que pueda cerrar la declaración o cargar recursos externos. */
export function safeBackgroundCss(css: string | null | undefined): string | null {
    if (!css || css.length > 2000 || /[;{}<>\\]|expression\(|javascript:/i.test(css)) return null;
    const urls = css.match(/url\(([^)]*)\)/gi) ?? [];
    if (urls.some(url => !/^url\("data:image\/svg\+xml,[^"]*"\)$/i.test(url))) return null;
    return css;
}

/** Tema de la cabecera; nulo si el taller no personalizó su página (se usa el diseño por defecto). */
export function workshopHeaderTheme(storefront: WorkshopStorefront | null | undefined): WorkshopHeaderTheme | null {
    if (!storefront) return null;
    const image = storefront.backgroundType === 'IMAGE' ? storefront.backgroundImage?.preview ?? null : null;
    const backgroundCss = image ? null : safeBackgroundCss(storefront.backgroundCss);
    if (!image && !backgroundCss) return null;
    return {
        backgroundCss,
        image,
        overlay: Math.min(80, Math.max(20, Math.round(storefront.overlayOpacity))) / 100,
        text: hex(storefront.textColor, '#111827'),
        primary: hex(storefront.primaryColor, '#111827'),
        primaryForeground: hex(storefront.primaryForeground, '#ffffff'),
        accent: hex(storefront.accentColor, '#111827'),
        accentForeground: hex(storefront.accentForeground, '#ffffff'),
    };
}

/** Enlaces de contacto que el taller decidió mostrar (sin personalización se muestran todos). */
export function visibleContactLinks(links: WorkshopContactLink[], storefront: WorkshopStorefront | null | undefined): WorkshopContactLink[] {
    if (!storefront) return links;
    return links.filter(link => link.kind === 'phone' ? storefront.showPhone : link.kind === 'whatsapp' ? storefront.showWhatsapp : storefront.showSocial);
}
