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
    /** ECOMM-173: el GAD Cevallos suspendió la cuenta. */
    suspended: boolean;
    strikes: MyReputationStrike[];
}

/** ECOMM-173: reclamo del cliente a un taller, que decide el GAD Cevallos. */
export interface MyReputationClaim {
    id: string;
    createdAt: string;
    orderCode: string;
    workshopName: string;
    categoryLabel: string;
    description: string;
    requestStrike: boolean;
    status: 'OPEN' | 'DECIDED';
    decision: 'SELLER_STRIKE' | 'DISMISS' | null;
    decisionLabel: string | null;
    decisionNote: string | null;
    decidedAt: string | null;
}
export type ClaimCategory = {code: string; label: string};

export const GetMyReputationQuery = parse(`query GetMyReputation {
    myReputation { active max remaining blocked suspended strikes { id createdAt categoryLabel reason status orderCode workshopName closedAt closedReason } }
    myReputationClaims { id createdAt orderCode workshopName categoryLabel description requestStrike status decision decisionLabel decisionNote decidedAt }
    reputationClaimCategories { code label }
}`) as unknown as TadaDocumentNode<{myReputation: MyReputation | null; myReputationClaims: MyReputationClaim[]; reputationClaimCategories: ClaimCategory[]}, Record<string, never>>;

export const SubmitReputationClaimMutation = parse(`mutation SubmitReputationClaim($input: SubmitReputationClaimInput!) {
    submitReputationClaim(input: $input) { id }
}`) as unknown as TadaDocumentNode<{submitReputationClaim: {id: string}}, {input: {orderCode: string; category: string; description: string; requestStrike: boolean}}>;

/** ECOMM-173: el texto del reclamo tiene entre 10 y 1000 caracteres, como el motivo de un strike. */
export const CLAIM_TEXT_LIMITS = {min: 10, max: 1000} as const;

/** Código que devuelve el inicio de sesión de la tienda a un cliente bloqueado (servidor: `CUSTOMER_BLOCKED_CODE`). */
export const CUSTOMER_BLOCKED_CODE = 'CUSTOMER_BLOCKED';
/** ECOMM-173: el GAD Cevallos suspendió la cuenta (servidor: `CUSTOMER_SUSPENDED_CODE`). */
export const CUSTOMER_SUSPENDED_CODE = 'CUSTOMER_SUSPENDED';

/** Mensaje principal de la reputación según los strikes vigentes. */
type ReputationLevelInput = Pick<MyReputation, 'active' | 'max' | 'blocked'> & Partial<Pick<MyReputation, 'suspended'>>;
type ReputationMessageKey = 'reputationClean' | 'reputationRemaining' | 'reputationLastOne' | 'reputationBlocked' | 'reputationSuspended';
export function reputationMessageKey(level: ReputationLevelInput): ReputationMessageKey {
    if (level.suspended) return 'reputationSuspended';
    if (level.blocked) return 'reputationBlocked';
    if (level.active === 0) return 'reputationClean';
    return level.max - level.active === 1 ? 'reputationLastOne' : 'reputationRemaining';
}
