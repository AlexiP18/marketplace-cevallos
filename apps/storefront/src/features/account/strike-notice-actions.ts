'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import type {MyReputationStrike} from '@/features/account/reputation';

type NoticeStrike = Pick<MyReputationStrike, 'id' | 'createdAt' | 'categoryLabel' | 'reason' | 'status' | 'orderCode' | 'workshopName'>;
export type StrikeNoticeData = {active: number; max: number; remaining: number; blocked: boolean; strikes: NoticeStrike[]};

const StrikeNoticeQuery = parse(`query StrikeNotice {
    myReputation { active max remaining blocked strikes { id createdAt categoryLabel reason status orderCode workshopName } }
}`) as unknown as TadaDocumentNode<{myReputation: StrikeNoticeData | null}, Record<string, never>>;

/** Revisión del 2026-12-04: reputación del cliente con sesión para el aviso de strike; `null` sin sesión o si falla. */
export async function strikeNoticeAction(): Promise<StrikeNoticeData | null> {
    try {
        const {data} = await query(StrikeNoticeQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}});
        const reputation = data.myReputation;
        return reputation ? {...reputation, strikes: reputation.strikes.filter(strike => strike.status === 'ACTIVE')} : null;
    } catch {
        return null;
    }
}
