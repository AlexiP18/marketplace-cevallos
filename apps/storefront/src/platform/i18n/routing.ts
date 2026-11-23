import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
    locales: ['es', 'en', 'de'],
    defaultLocale: 'es',
    localeDetection: false,
    // ECOMM-110: sin cabeceras `Link` de idiomas. Next guarda las cabeceras en la caché de cada página y el middleware
    // las volvía a añadir en cada regeneración: en producción `/es` llegó a 72 copias (21 KB) y nginx respondía 502
    // («upstream sent too big header»). Los idiomas alternativos ya se declaran en `alternates.languages` de los metadatos.
    alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];

export const localeNames: Record<Locale, string> = {
    es: 'Español',
    en: 'English',
    de: 'Deutsch',
};
