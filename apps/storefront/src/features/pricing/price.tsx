'use client';

import {useLocale} from 'next-intl';
import {priceText} from './price-text';

interface PriceProps {
    value: number;
    currencyCode?: string;
}

/** El precio como texto, para los componentes que animan sus cifras (ECOMM-213). */
export function usePriceText() {
    const locale = useLocale();
    return (value: number, currencyCode = 'USD') => priceText(locale, value, currencyCode);
}

export function Price({value, currencyCode = 'USD'}: PriceProps) {
    const text = usePriceText();
    return <>{text(value, currencyCode)}</>;
}
