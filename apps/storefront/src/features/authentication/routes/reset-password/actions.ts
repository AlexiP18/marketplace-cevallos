'use server';

import {mutate} from '@/platform/vendure/api';
import {LogoutMutation, ResetPasswordMutation} from '@/features/authentication/graphql';
import {redirect} from '@/platform/i18n/navigation';
import {getLocale, getTranslations} from 'next-intl/server';
import {authErrorKey} from '@/features/account/auth-errors.mjs';
import {formError} from '@/features/authentication/early-submit';
import {earlyError, type EarlyError} from '@/features/authentication/early-errors';

export async function resetPasswordAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const token = formData.get('token') as string;
    const password = formData.get('password') as string;
    const confirmPassword = formData.get('confirmPassword') as string;
    const fail = (code: EarlyError<'resetPassword'>) => formError('resetPassword', code, t(code), {token});

    if (!token || !password || !confirmPassword) {
        return fail('fieldsRequired');
    }

    if (password !== confirmPassword) {
        return fail('passwordsMismatch');
    }


    let result;
    try {
        result = await mutate(ResetPasswordMutation, {
            token,
            password,
        });
    } catch {
        return fail('unexpectedError');
    }

    const resetResult = result.data.resetPassword;

    if (resetResult.__typename !== 'CurrentUser') {
        return fail(earlyError('resetPassword', authErrorKey(resetResult.errorCode)) ?? 'unexpectedError');
    }

    // ECOMM-170: Vendure abre una sesión al cambiar la contraseña. La tienda la cierra y lleva a «Ingresar», para que
    // el cliente entre con su contraseña nueva (y el gestor de contraseñas la guarde). ECOMM-175: el servidor ya cerró
    // todas sus sesiones; si la cuenta está bloqueada o suspendida, «Ingresar» explica por qué.
    if (result.token) {
        await mutate(LogoutMutation, {}, {token: result.token}).catch(() => undefined);
    }

    const locale = await getLocale();
    redirect({href: '/sign-in?reset=1', locale});
}
