import {getLocale, getTranslations} from 'next-intl/server';

/** Código de Vendure cuando el pedido ya no admite cambios (está reservado y espera el pago). */
export const PENDING_PAYMENT_ERROR = 'ORDER_MODIFICATION_ERROR';

/**
 * ECOMM-131: mensaje de un error del carrito. Si el carrito ya espera el pago, se explica qué hacer en lugar del
 * mensaje de Vendure en inglés («Order contents may only be modified when in the "AddingItems" state»).
 */
/** Código de Vendure cuando no quedan pares suficientes de la variante. */
export const INSUFFICIENT_STOCK_ERROR = 'INSUFFICIENT_STOCK_ERROR';

export async function cartErrorMessage(error: {errorCode?: string | null; message?: string | null}) {
    if (error.errorCode !== PENDING_PAYMENT_ERROR && error.errorCode !== INSUFFICIENT_STOCK_ERROR) return error.message ?? '';
    const t = await getTranslations({locale: await getLocale(), namespace: 'Errors'});
    // ECOMM-171: «No items were added to the order due to insufficient stock» se explica en el idioma de la tienda.
    return error.errorCode === INSUFFICIENT_STOCK_ERROR ? t('insufficientStock') : t('pendingPaymentCart');
}
