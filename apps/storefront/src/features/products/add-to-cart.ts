'use server';

import {getLocale, getTranslations} from 'next-intl/server';
import {updateTag} from 'next/cache';
import {AddToCartMutation} from '@/features/cart/graphql';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {mutate} from '@/platform/vendure/api';
import {setAuthToken} from '@/platform/vendure/auth-token';
import {getActiveCustomer} from '@/features/account/customer';
import {cartErrorMessage, INSUFFICIENT_STOCK_ERROR} from '@/features/cart/cart-error';

export type AddToCartResult =
    | {success: true; order: unknown}
    | {success: false; error?: string; requiresLogin?: true; soldOut?: true};

/** Solo los clientes registrados compran (ECOMM-69): sin sesión no se toca el carrito y la tienda pide iniciar sesión. */
export async function addToCart(variantId: string, quantity = 1): Promise<AddToCartResult> {
    if (!await getActiveCustomer()) return {success: false, requiresLogin: true};
    const locale = await getLocale();
    const currencyCode = await getActiveCurrencyCode();
    const t = await getTranslations({locale, namespace: 'Errors'});

    try {
        const result = await mutate(
            AddToCartMutation,
            {variantId, quantity},
            {useAuthToken: true, currencyCode},
        );

        if (result.token) await setAuthToken(result.token);

        if (result.data.addItemToOrder.__typename === 'Order') {
            updateTag('cart');
            updateTag('active-order');
            return {success: true, order: result.data.addItemToOrder};
        }
        const error = result.data.addItemToOrder;
        return {success: false, error: await cartErrorMessage(error), ...('errorCode' in error && error.errorCode === INSUFFICIENT_STOCK_ERROR && {soldOut: true as const})};
    } catch {
        return {success: false, error: t('failedAddToCart')};
    }
}
