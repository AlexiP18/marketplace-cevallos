import type {Locale} from './routing';

const OG_LOCALE_MAP: Record<Locale, string> = { es: 'es_EC', en: 'en_US', de: 'de_DE' };
const INTL_LOCALE_MAP: Record<Locale, string> = { es: 'es-EC', en: 'en-US', de: 'de-DE' };

export function toOgLocale(locale: string): string {
    return OG_LOCALE_MAP[locale as Locale] || 'es_EC';
}

export function toIntlLocale(locale: string): string {
    return INTL_LOCALE_MAP[locale as Locale] || 'es-EC';
}
