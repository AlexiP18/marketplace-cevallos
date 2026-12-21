'use server';

import {mutate} from '@/platform/vendure/api';
import {RequestPasswordResetMutation} from '@/features/authentication/graphql';
import {getTranslations} from 'next-intl/server';
import {backTo, formError, sentBeforeLoad} from '@/features/authentication/early-submit';

type RequestResetState = {error?: string; success?: boolean};

export async function requestPasswordResetAction(prevState: RequestResetState | undefined, formData: FormData): Promise<RequestResetState> {
    const t = await getTranslations('Errors');
    const emailAddress = formData.get('emailAddress') as string;

    if (!emailAddress) {
        return formError('forgotPassword', 'emailRequired', t('emailRequired'));
    }

    let resetResult;
    try {
        resetResult = (await mutate(RequestPasswordResetMutation, {
            emailAddress,
        })).data.requestPasswordReset;
    } catch {
        return formError('forgotPassword', 'unexpectedError', t('unexpectedError'));
    }

    if (resetResult?.__typename !== 'Success') {
        return formError('forgotPassword', 'failedPasswordReset', resetResult?.message || t('failedPasswordReset'));
    }

    // ECOMM-245: antes de cargar, la carta se muestra en la página con `?sent=1` (ver `early-submit.ts`).
    if (await sentBeforeLoad()) await backTo('forgotPassword', {sent: '1'});
    return {success: true};
}
