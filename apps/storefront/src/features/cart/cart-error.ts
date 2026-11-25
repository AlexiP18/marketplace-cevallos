import {getLocale, getTranslations} from 'next-intl/server';

/** Código de Vendure cuando el pedido ya no admite cambios (está reservado y espera el pago). */
export const PENDING_PAYMENT_ERROR = 'ORDER_MODIFICATION_ERROR';

/**
 * ECOMM-131: mensaje de un error del carrito. Si el carrito ya espera el pago, se explica qué hacer en lugar del
 * mensaje de Vendure en inglés («Order contents may only be modified when in the "AddingItems" state»).
 */
export async function cartErrorMessage(error: {errorCode?: string | null; message?: string | null}) {
    if (error.errorCode !== PENDING_PAYMENT_ERROR) return error.message ?? '';
    const t = await getTranslations({locale: await getLocale(), namespace: 'Errors'});
    return t('pendingPaymentCart');
}
