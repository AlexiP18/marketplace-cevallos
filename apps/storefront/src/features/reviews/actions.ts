'use server';

import {updateTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {mutate} from '@/platform/vendure/api';
import {getReviews, type MyReview} from './data';
import {reviewTag, type ReviewKind} from './rating';

const SubmitProductReview = parse(`mutation StorefrontSubmitProductReview($input: SubmitProductReviewInput!) {
    review: submitProductReview(input: $input) { id rating title body status hiddenReason }
}`) as TadaDocumentNode<{review: MyReview}, {input: {productId: string; rating: number; title: string; body: string}}>;
const SubmitWorkshopReview = parse(`mutation StorefrontSubmitWorkshopReview($input: SubmitWorkshopReviewInput!) {
    review: submitWorkshopReview(input: $input) { id rating title body status hiddenReason }
}`) as TadaDocumentNode<{review: MyReview}, {input: {workshopSlug: string; rating: number; body: string}}>;
const DeleteMyReview = parse(`mutation StorefrontDeleteMyReview($id: ID!) { deleteMyReview(id: $id) }`) as TadaDocumentNode<{deleteMyReview: boolean}, {id: string}>;

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : '');

/** Publica o edita la reseña propia; el servidor valida la sesión, la compra y los textos. */
export async function submitReviewAction(kind: ReviewKind, key: string, input: {rating: number; title: string; body: string}): Promise<{review?: MyReview; error?: string}> {
    try {
        const result = kind === 'PRODUCT'
            ? await mutate(SubmitProductReview, {input: {productId: key, ...input}}, {useAuthToken: true})
            : await mutate(SubmitWorkshopReview, {input: {workshopSlug: key, rating: input.rating, body: input.body}}, {useAuthToken: true});
        updateTag(reviewTag(kind, key));
        return {review: result.data.review};
    } catch (error) {
        return {error: errorMessage(error)};
    }
}

export async function deleteReviewAction(kind: ReviewKind, key: string, id: string): Promise<{ok: boolean; error?: string}> {
    try {
        await mutate(DeleteMyReview, {id}, {useAuthToken: true});
        updateTag(reviewTag(kind, key));
        return {ok: true};
    } catch (error) {
        return {ok: false, error: errorMessage(error)};
    }
}

/** Página siguiente de reseñas publicadas para «Ver más opiniones». */
export async function loadMoreReviewsAction(kind: ReviewKind, key: string, skip: number) {
    const safeSkip = Math.max(0, Math.min(10_000, Math.floor(Number(skip) || 0)));
    return (await getReviews(kind, key, safeSkip)).list.items;
}
