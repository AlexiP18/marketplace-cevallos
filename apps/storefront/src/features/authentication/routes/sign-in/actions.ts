'use server';

import {mutate} from '@/platform/vendure/api';
import {LoginMutation} from '@/features/authentication/graphql';
import {CUSTOMER_BLOCKED_CODE, CUSTOMER_SUSPENDED_CODE} from '@/features/account/reputation';
import {setAuthToken} from '@/platform/vendure/auth-token';
import {redirect} from '@/platform/i18n/navigation';
import {revalidatePath} from "next/cache";
import {getLocale, getTranslations} from 'next-intl/server';
import {formError} from '@/features/authentication/early-submit';
import type {EarlyError} from '@/features/authentication/early-errors';

export async function loginAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;
    const redirectTo = formData.get('redirectTo') as string | null;
    // Validate redirectTo is a safe internal path
    const safeRedirect = redirectTo?.startsWith('/') && !redirectTo.startsWith('//')
        ? redirectTo
        : '/';
    const fail = (code: EarlyError<'signIn'>) => formError('signIn', code, t(code), {redirectTo: safeRedirect === '/' ? null : safeRedirect});

    let result;
    try {
        result = await mutate(LoginMutation, {
            username,
            password,
        }, { useAuthToken: true });
    } catch {
        return fail('unexpectedError');
    }

    const loginResult = result.data.login;

    if (loginResult.__typename !== 'CurrentUser') {
        if (loginResult.__typename === 'NotVerifiedError') {
            return fail('verifyEmailFirst');
        }
        // ECOMM-152: con 3 strikes la cuenta está bloqueada; la contraseña era correcta.
        if (loginResult.__typename === 'InvalidCredentialsError' && loginResult.authenticationError === CUSTOMER_BLOCKED_CODE) {
            return fail('accountBlocked');
        }
        // ECOMM-173: el GAD Cevallos suspendió la cuenta al decidir un reporte de un taller.
        if (loginResult.__typename === 'InvalidCredentialsError' && loginResult.authenticationError === CUSTOMER_SUSPENDED_CODE) {
            return fail('accountSuspended');
        }
        return fail('invalidCredentials');
    }

    // Store the token in a cookie if returned
    if (result.token) {
        await setAuthToken(result.token);
    }

    const locale = await getLocale();
    revalidatePath(`/${locale}`, 'layout');

    redirect({href: safeRedirect, locale});
}
