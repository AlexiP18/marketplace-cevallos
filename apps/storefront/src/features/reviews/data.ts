import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {REVIEW_LIMITS, reviewTag, type ReviewKind} from './rating';

// El esquema tipado de la tienda viene de la demo de Vendure: las reseñas son una extensión propia (ECOMM-78).
export interface PublicReview {
    id: string; rating: number; title: string; body: string; authorName: string; response: string | null;
    respondedAt: string | null; createdAt: string; updatedAt: string; workshopName: string;
}
export interface ReviewSummary {average: number; count: number; distribution: number[]}
export interface MyReview {id: string; rating: number; title: string; body: string; status: 'PUBLISHED' | 'HIDDEN'; hiddenReason: string | null}
export interface ReviewEligibility {canReview: boolean; reason: 'LOGIN_REQUIRED' | 'NOT_PURCHASED' | 'UNAVAILABLE' | null; myReview: MyReview | null}

const REVIEW_FIELDS = 'id rating title body authorName response respondedAt createdAt updatedAt workshopName';

const ProductReviewsQuery = parse(`query StorefrontProductReviews($key: ID!, $skip: Int, $take: Int) {
    summary: productReviewSummary(productId: $key) { average count distribution }
    list: productReviews(productId: $key, options: {skip: $skip, take: $take}) { totalItems items { ${REVIEW_FIELDS} } }
}`) as TadaDocumentNode<{summary: ReviewSummary; list: {totalItems: number; items: PublicReview[]}}, {key: string; skip: number; take: number}>;

const WorkshopReviewsQuery = parse(`query StorefrontWorkshopReviews($key: String!, $skip: Int, $take: Int) {
    summary: workshopReviewSummary(workshopSlug: $key) { average count distribution }
    list: workshopReviews(workshopSlug: $key, options: {skip: $skip, take: $take}) { totalItems items { ${REVIEW_FIELDS} } }
}`) as TadaDocumentNode<{summary: ReviewSummary; list: {totalItems: number; items: PublicReview[]}}, {key: string; skip: number; take: number}>;

const MY_REVIEW = 'myReview { id rating title body status hiddenReason }';
const ProductEligibilityQuery = parse(`query StorefrontProductReviewEligibility($key: ID!) { eligibility: productReviewEligibility(productId: $key) { canReview reason ${MY_REVIEW} } }`) as TadaDocumentNode<{eligibility: ReviewEligibility}, {key: string}>;
const WorkshopEligibilityQuery = parse(`query StorefrontWorkshopReviewEligibility($key: String!) { eligibility: workshopReviewEligibility(workshopSlug: $key) { canReview reason ${MY_REVIEW} } }`) as TadaDocumentNode<{eligibility: ReviewEligibility}, {key: string}>;

/** Resumen y una página de reseñas publicadas; caché de minutos que la propia reseña invalida al publicarse. */
export async function getReviews(kind: ReviewKind, key: string, skip = 0, take: number = REVIEW_LIMITS.pageSize) {
    'use cache';
    cacheLife('minutes');
    cacheTag('reviews');
    cacheTag(reviewTag(kind, key));
    try {
        const document = kind === 'PRODUCT' ? ProductReviewsQuery : WorkshopReviewsQuery;
        return (await query(document, {key, skip, take})).data;
    } catch (error) {
        console.error('Reseñas no disponibles:', error instanceof Error ? error.message : String(error));
        return {summary: {average: 0, count: 0, distribution: [0, 0, 0, 0, 0]}, list: {totalItems: 0, items: []}};
    }
}

/** Si el cliente con sesión puede opinar y su reseña propia. Usa la sesión: no se guarda en caché. */
export async function getReviewEligibility(kind: ReviewKind, key: string): Promise<ReviewEligibility> {
    try {
        const document = kind === 'PRODUCT' ? ProductEligibilityQuery : WorkshopEligibilityQuery;
        return (await query(document, {key}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.eligibility;
    } catch {
        return {canReview: false, reason: 'UNAVAILABLE', myReview: null};
    }
}
