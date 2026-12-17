'use client';

import {useLocale} from 'next-intl';
import {toIntlLocale} from '@/platform/i18n/locale-utils';

interface PriceProps {
    value: number;
    currencyCode?: string;
}

/** El precio como texto, para los componentes que animan sus cifras (ECOMM-213). */
export function usePriceText() {
    const intlLocale = toIntlLocale(useLocale());
    return (value: number, currencyCode = 'USD') => new Intl.NumberFormat(intlLocale, {
        style: 'currency',
        currency: currencyCode,
    }).format(value / 100);
}

export function Price({value, currencyCode = 'USD'}: PriceProps) {
    const priceText = usePriceText();
    return <>{priceText(value, currencyCode)}</>;
}
