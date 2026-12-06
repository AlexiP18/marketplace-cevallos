'use server';

import {mutate} from '@/platform/vendure/api';
import {RefreshCustomerVerificationMutation} from '@/features/authentication/graphql';
import {getTranslations} from 'next-intl/server';

/** Mensaje del límite de intentos del servidor (`plugins/security/rate-limit.ts`). */
const RATE_LIMITED = 'Demasiados intentos';

/**
 * ECOMM-189: pide otro enlace de verificación. La respuesta es la misma exista o no la cuenta, para no revelar qué
 * correos están registrados; solo el límite de intentos se informa aparte.
 */
export async function resendVerificationAction(emailAddress: string): Promise<{sent?: true; error?: string}> {
    const t = await getTranslations('Verify');
    const email = typeof emailAddress === 'string' ? emailAddress.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return {error: t('resend.invalidEmail')};
    try {
        await mutate(RefreshCustomerVerificationMutation, {emailAddress: email});
        return {sent: true};
    } catch (error) {
        if (error instanceof Error && error.message.includes(RATE_LIMITED)) return {error: t('resend.limited')};
        return {error: t('resend.failed')};
    }
}
