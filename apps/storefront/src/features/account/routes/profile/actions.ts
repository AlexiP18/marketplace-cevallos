'use server';

import {mutate} from '@/platform/vendure/api';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {UpdateCustomerPasswordMutation, RequestUpdateCustomerEmailAddressMutation} from '@/features/account/graphql';
import {ECUADOR_MOBILE, formatEcuadorianMobile} from '@/lib/ecuador-mobile';
import {validateEcuadorId} from '@/lib/ecuador-id';
import {authErrorKey, isProfileLockedError} from '@/features/account/auth-errors.mjs';

// Con celular y cédula o RUC (campo personalizado del cliente, ECOMM-82), que el esquema tipado no incluye.
const UpdateCustomerMutation = parse(`mutation UpdateCustomer($input: UpdateCustomerInput!) {
    updateCustomer(input: $input) { id firstName lastName phoneNumber customFields { identificacion } }
}`) as unknown as TadaDocumentNode<{updateCustomer: {id: string} | null}, {
    input: {firstName: string; lastName: string; phoneNumber: string; customFields: {identificacion: string}};
}>;
import {revalidatePath} from 'next/cache';
import {getLocale, getTranslations} from 'next-intl/server';

export async function updatePasswordAction(prevState: { error?: string; success?: boolean } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const currentPassword = formData.get('currentPassword') as string;
    const newPassword = formData.get('newPassword') as string;
    const confirmPassword = formData.get('confirmPassword') as string;

    if (!currentPassword || !newPassword || !confirmPassword) {
        return {error: t('fieldsRequired')};
    }

    if (newPassword !== confirmPassword) {
        return {error: t('passwordsMismatch')};
    }

    if (currentPassword === newPassword) {
        return {error: t('newPasswordMustDiffer')};
    }

    try {
        const result = await mutate(UpdateCustomerPasswordMutation, {
            currentPassword,
            newPassword,
        }, {useAuthToken: true});

        const updateResult = result.data.updateCustomerPassword;

        if (updateResult.__typename !== 'Success') {
            return {error: t(authErrorKey(updateResult.errorCode))};
        }

        return {success: true};
    } catch {
        return {error: t('unexpectedError')};
    }
}

export async function updateCustomerAction(prevState: { error?: string; success?: boolean } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const firstName = formData.get('firstName') as string;
    const lastName = formData.get('lastName') as string;
    const phoneNumber = formatEcuadorianMobile(String(formData.get('phoneNumber') ?? ''));
    const identificacion = String(formData.get('identificacion') ?? '').trim();

    if (!firstName || !lastName) {
        return {error: t('firstLastNameRequired')};
    }
    // ECOMM-82: el celular es obligatorio y la cédula o el RUC opcional; el servidor los vuelve a validar.
    if (!phoneNumber) {
        return {error: t('phoneRequired')};
    }
    if (!ECUADOR_MOBILE.test(phoneNumber)) {
        return {error: (await getTranslations('Account'))('phoneNumberValidation')};
    }
    const id = identificacion ? validateEcuadorId(identificacion) : null;
    if (id && !id.valid) {
        return {error: t(`ecuadorId.${id.error}`)};
    }

    try {
        const result = await mutate(UpdateCustomerMutation, {
            input: {
                firstName,
                lastName,
                phoneNumber,
                customFields: {identificacion: id?.valid ? id.value : ''},
            },
        }, {useAuthToken: true});

        const updateResult = result.data.updateCustomer;

        if (!updateResult || !updateResult.id) {
            return {error: t('failedUpdateCustomer')};
        }

        const locale = await getLocale();
        revalidatePath(`/${locale}/account/profile`);
        return {success: true};
    } catch (error) {
        if (error instanceof Error && isProfileLockedError(error.message)) return {error: t('profileLocked')};
        return {error: error instanceof Error && error.message ? error.message : t('unexpectedError')};
    }
}

export async function requestEmailUpdateAction(prevState: { error?: string; success?: boolean } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const password = formData.get('password') as string;
    const newEmailAddress = formData.get('newEmailAddress') as string;

    if (!password || !newEmailAddress) {
        return {error: t('passwordEmailRequired')};
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmailAddress)) {
        return {error: t('invalidEmail')};
    }

    try {
        const result = await mutate(RequestUpdateCustomerEmailAddressMutation, {
            password,
            newEmailAddress,
        }, {useAuthToken: true});

        const updateResult = result.data.requestUpdateCustomerEmailAddress;

        if (updateResult.__typename !== 'Success') {
            return {error: t(authErrorKey(updateResult.errorCode))};
        }

        return {success: true};
    } catch (error) {
        return {error: t(error instanceof Error && isProfileLockedError(error.message) ? 'profileLocked' : 'unexpectedError')};
    }
}
