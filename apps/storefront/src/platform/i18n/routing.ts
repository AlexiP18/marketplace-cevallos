import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
    locales: ['es', 'en', 'de'],
    defaultLocale: 'es',
    localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];

export const localeNames: Record<Locale, string> = {
    es: 'Español',
    en: 'English',
    de: 'Deutsch',
};
