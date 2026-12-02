'use server';

import {mutate} from '@/platform/vendure/api';
import {LogoutMutation, ResetPasswordMutation} from '@/features/authentication/graphql';
import {redirect} from '@/platform/i18n/navigation';
import {getLocale, getTranslations} from 'next-intl/server';
import {authErrorKey} from '@/features/account/auth-errors.mjs';

export async function resetPasswordAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const token = formData.get('token') as string;
    const password = formData.get('password') as string;
    const confirmPassword = formData.get('confirmPassword') as string;

    if (!token || !password || !confirmPassword) {
        return {error: t('fieldsRequired')};
    }

    if (password !== confirmPassword) {
        return {error: t('passwordsMismatch')};
    }


    let result;
    try {
        result = await mutate(ResetPasswordMutation, {
            token,
            password,
        });
    } catch {
        return {error: t('unexpectedError')};
    }

    const resetResult = result.data.resetPassword;

    if (resetResult.__typename !== 'CurrentUser') {
        return {error: t(authErrorKey(resetResult.errorCode))};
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
