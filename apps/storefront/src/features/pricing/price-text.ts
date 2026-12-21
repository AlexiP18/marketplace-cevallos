import {toIntlLocale} from '@/platform/i18n/locale-utils';

/** El precio como texto, en el servidor y en el navegador: el mismo formato en toda la tienda. */
export function priceText(locale: string, value: number, currencyCode = 'USD') {
    return new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency: currencyCode}).format(value / 100);
}
