'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {mutate} from '@/platform/vendure/api';
import {redirect} from '@/platform/i18n/navigation';
import {getLocale, getTranslations} from 'next-intl/server';
import {ECUADOR_MOBILE, formatEcuadorianMobile} from '@/lib/ecuador-mobile';
import {validateEcuadorId} from '@/lib/ecuador-id';

// Con la cédula o el RUC (campo personalizado del cliente, ECOMM-82), que el esquema tipado de la tienda no incluye.
const RegisterCustomerAccountMutation = parse(`mutation RegisterCustomerAccount($input: RegisterCustomerInput!) {
    registerCustomerAccount(input: $input) { __typename ... on Success { success } ... on ErrorResult { errorCode message } }
}`) as unknown as TadaDocumentNode<{registerCustomerAccount: {__typename: string; success?: boolean; errorCode?: string; message?: string}}, {
    input: {emailAddress: string; firstName?: string; lastName?: string; phoneNumber: string; password: string; customFields?: {identificacion: string}};
}>;

export async function registerAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const emailAddress = formData.get('emailAddress') as string;
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;
    // Celular de Ecuador obligatorio (ECOMM-70, ECOMM-82) y cédula o RUC opcional; el servidor los vuelve a validar.
    const phoneNumber = formatEcuadorianMobile(String(formData.get('phoneNumber') ?? ''));
    const identificacion = String(formData.get('identificacion') ?? '').trim();
    const password = formData.get('password') as string;
    const redirectTo = formData.get('redirectTo') as string | null;

    if (!emailAddress || !password) {
        return {error: t('emailPasswordRequired')};
    }
    if (!phoneNumber) {
        return {error: t('phoneRequired')};
    }
    if (!ECUADOR_MOBILE.test(phoneNumber)) {
        return {error: (await getTranslations('Auth'))('phoneNumberValidation')};
    }
    const id = identificacion ? validateEcuadorId(identificacion) : null;
    if (id && !id.valid) {
        return {error: t(`ecuadorId.${id.error}`)};
    }


    let registerResult;
    try {
        registerResult = (await mutate(RegisterCustomerAccountMutation, {
            input: {
                emailAddress,
                firstName: firstName || undefined,
                lastName: lastName || undefined,
                phoneNumber,
                password,
                ...(id?.valid ? {customFields: {identificacion: id.value}} : {}),
            }
        })).data.registerCustomerAccount;
    } catch (error) {
        // El servidor rechaza un celular o una cédula inválidos con un error de GraphQL que ya trae el motivo.
        return {error: error instanceof Error ? error.message : t('unexpectedError')};
    }

    if (registerResult.__typename !== 'Success') {
        return {error: registerResult.message || t('unexpectedError')};
    }

    // Redirect to verification pending page, preserving redirectTo if present
    const verifyUrl = redirectTo
        ? `/verify-pending?redirectTo=${encodeURIComponent(redirectTo)}`
        : '/verify-pending';

    const locale = await getLocale();
    redirect({href: verifyUrl, locale});

}
