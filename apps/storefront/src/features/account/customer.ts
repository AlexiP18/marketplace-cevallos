import {cache} from 'react';
import {readFragment} from '@/platform/vendure/graphql';
import {getAuthToken} from '@/platform/vendure/auth-token';
import {query} from '@/platform/vendure/api';
import {isRejectedSession} from '@/platform/vendure/http-error';
import {ActiveCustomerFragment, GetActiveCustomerQuery} from './graphql';

/**
 * Cliente con sesión, o `null`. Un token vencido o revocado hace que la API responda 401: se trata como «sin
 * sesión» (ECOMM-115). Antes el error llegaba a la página y, al agregar al carrito, se veía «No pudimos mostrar esta
 * página» en lugar del aviso de iniciar sesión.
 */
export const getActiveCustomer = cache(async () => {
    const token = await getAuthToken();
    if (!token) return null;
    try {
        const result = await query(GetActiveCustomerQuery, undefined, {token});
        return readFragment(ActiveCustomerFragment, result.data.activeCustomer);
    } catch (error) {
        if (isRejectedSession(error)) return null;
        throw error;
    }
});
