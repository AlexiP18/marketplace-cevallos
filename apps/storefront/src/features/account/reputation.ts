import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';

/** ECOMM-152: strikes del cliente, de uno o varios talleres. Con 3 vigentes su cuenta queda bloqueada. */
export type ReputationStrikeStatus = 'ACTIVE' | 'ANNULLED' | 'RESOLVED';
export interface MyReputationStrike {
    id: string;
    createdAt: string;
    categoryLabel: string;
    reason: string;
    status: ReputationStrikeStatus;
    orderCode: string | null;
    workshopName: string;
    closedAt: string | null;
    closedReason: string | null;
}
export interface MyReputation {
    active: number;
    max: number;
    remaining: number;
    blocked: boolean;
    strikes: MyReputationStrike[];
}

export const GetMyReputationQuery = parse(`query GetMyReputation {
    myReputation { active max remaining blocked strikes { id createdAt categoryLabel reason status orderCode workshopName closedAt closedReason } }
}`) as unknown as TadaDocumentNode<{myReputation: MyReputation | null}, Record<string, never>>;

/** Código que devuelve el inicio de sesión de la tienda a un cliente bloqueado (servidor: `CUSTOMER_BLOCKED_CODE`). */
export const CUSTOMER_BLOCKED_CODE = 'CUSTOMER_BLOCKED';

/** Mensaje principal de la reputación según los strikes vigentes. */
export function reputationMessageKey(level: Pick<MyReputation, 'active' | 'max' | 'blocked'>): 'reputationClean' | 'reputationRemaining' | 'reputationLastOne' | 'reputationBlocked' {
    if (level.blocked) return 'reputationBlocked';
    if (level.active === 0) return 'reputationClean';
    return level.max - level.active === 1 ? 'reputationLastOne' : 'reputationRemaining';
}
