'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {revalidatePath} from 'next/cache';
import {getTranslations} from 'next-intl/server';
import {mutate, query} from '@/platform/vendure/api';

// ECOMM-228: foto de perfil del cliente (Shop API propia, fuera del esquema tipado de ejemplo).
const avatarQuery = parse('query ActiveCustomerAvatar { activeCustomerAvatar }') as unknown as TadaDocumentNode<{activeCustomerAvatar: string | null}, Record<string, never>>;
const updateAvatar = parse('mutation UpdateActiveCustomerAvatar($image: String!) { updateActiveCustomerAvatar(image: $image) }') as unknown as TadaDocumentNode<{updateActiveCustomerAvatar: string}, {image: string}>;
const removeAvatar = parse('mutation RemoveActiveCustomerAvatar { removeActiveCustomerAvatar }') as unknown as TadaDocumentNode<{removeActiveCustomerAvatar: boolean}, Record<string, never>>;

export async function getCustomerAvatar(): Promise<string | null> {
    try {
        return (await query(avatarQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.activeCustomerAvatar;
    } catch {
        return null;
    }
}

/** El servidor valida el tipo, el tamaño y las medidas; su mensaje en español llega tal cual. */
export async function saveCustomerAvatarAction(image: string): Promise<{ok: true; image: string} | {ok: false; error: string}> {
    try {
        const saved = (await mutate(updateAvatar, {image}, {useAuthToken: true})).data.updateActiveCustomerAvatar;
        revalidatePath('/[locale]/account/profile', 'page');
        return {ok: true, image: saved};
    } catch (error) {
        const t = await getTranslations('Errors');
        return {ok: false, error: error instanceof Error && error.message ? error.message : t('unexpectedError')};
    }
}

export async function removeCustomerAvatarAction(): Promise<{ok: boolean; error?: string}> {
    try {
        await mutate(removeAvatar, {}, {useAuthToken: true});
        revalidatePath('/[locale]/account/profile', 'page');
        return {ok: true};
    } catch {
        const t = await getTranslations('Errors');
        return {ok: false, error: t('unexpectedError')};
    }
}
