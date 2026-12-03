'use server';

import {revalidatePath} from 'next/cache';
import {getLocale, getTranslations} from 'next-intl/server';
import {mutate} from '@/platform/vendure/api';
import {CLAIM_TEXT_LIMITS, SubmitReputationClaimMutation} from '@/features/account/reputation';

/** ECOMM-173: el cliente reclama al taller por un pedido; el servidor valida que el pedido sea suyo. */
export async function submitClaimAction(input: {orderCode: string; category: string; description: string; requestStrike: boolean}): Promise<{ok: true} | {ok: false; error: string}> {
    const t = await getTranslations('Account');
    const description = input.description.trim();
    if (!input.orderCode.trim()) return {ok: false, error: t('claimOrderRequired')};
    if (!input.category) return {ok: false, error: t('claimCategoryRequired')};
    if (description.length < CLAIM_TEXT_LIMITS.min) return {ok: false, error: t('claimDescriptionShort', {min: CLAIM_TEXT_LIMITS.min})};
    try {
        await mutate(SubmitReputationClaimMutation, {input: {orderCode: input.orderCode.trim(), category: input.category, description, requestStrike: input.requestStrike}}, {useAuthToken: true});
        revalidatePath(`/${await getLocale()}/account/reputation`);
        return {ok: true};
    } catch (error) {
        // El servidor responde en español con el motivo (pedido ajeno, reclamo ya abierto).
        return {ok: false, error: error instanceof Error && error.message ? error.message : t('claimFailed')};
    }
}
