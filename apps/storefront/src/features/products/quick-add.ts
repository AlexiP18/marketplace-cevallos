'use server';

import {getLocale} from 'next-intl/server';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {getLiveStock, getProductData} from '@/features/products/product-data';
import {getDisplayOptionGroups, withLiveStock} from '@/features/products/product-options';

/** Lo que el panel de la tarjeta necesita para elegir una combinación (ECOMM-233). */
export interface QuickAddProduct {
    id: string;
    name: string;
    currencyCode: string;
    variants: Array<{
        id: string;
        priceWithTax: number;
        stockLevel: string;
        saleableQuantity?: number | null;
        options: Array<{id: string}>;
    }>;
    optionGroups: Array<{id: string; code: string; name: string; options: Array<{id: string; code: string; name: string}>}>;
}

/**
 * ECOMM-233: variantes de un producto para el panel «Elegir talla» de la tarjeta. Usa los mismos datos que la ficha:
 * el producto en caché y las existencias al momento. Se pide al abrir el panel, así el buscador no espera esta consulta.
 * El servidor vuelve a validar las existencias al agregar al carrito.
 */
export async function getQuickAddProduct(slug: string): Promise<QuickAddProduct | null> {
    const [locale, currencyCode] = await Promise.all([getLocale(), getActiveCurrencyCode()]);
    const [result, liveStock] = await Promise.all([getProductData(slug, currencyCode, locale), getLiveStock(slug)]);
    const cached = result.data.product;
    if (!cached) return null;
    const product = {...cached, variants: withLiveStock(cached.variants, liveStock)};
    return {
        id: String(product.id),
        name: product.name,
        currencyCode,
        variants: product.variants.map(variant => ({
            id: String(variant.id),
            priceWithTax: variant.priceWithTax,
            stockLevel: variant.stockLevel,
            saleableQuantity: variant.saleableQuantity,
            options: variant.options.map(option => ({id: String(option.id)})),
        })),
        optionGroups: getDisplayOptionGroups(product).map(group => ({
            id: String(group.id),
            code: group.code,
            name: group.name,
            options: group.options.map(option => ({id: String(option.id), code: option.code, name: option.name})),
        })),
    };
}
