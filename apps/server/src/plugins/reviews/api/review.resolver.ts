import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { ReviewService } from '../services/review.service';
import type { ReviewKind, ReviewStatus } from '../review-rules';

type Page = { skip?: number | null; take?: number | null };

/** Reseñas en la tienda: lectura pública; escribir exige sesión de cliente (y la compra, que valida el servicio). */
@Resolver()
export class ShopReviewResolver {
    constructor(private reviews: ReviewService) {}

    @Allow(Permission.Public) @Query()
    productReviews(@Ctx() ctx: RequestContext, @Args('productId') productId: ID, @Args('options') options?: Page) {
        return this.reviews.publicList(ctx, 'PRODUCT', productId, options);
    }

    @Allow(Permission.Public) @Query()
    productReviewSummary(@Ctx() ctx: RequestContext, @Args('productId') productId: ID) {
        return this.reviews.summary(ctx, 'PRODUCT', productId);
    }

    @Allow(Permission.Public) @Query()
    productReviewEligibility(@Ctx() ctx: RequestContext, @Args('productId') productId: ID) {
        return this.reviews.eligibility(ctx, 'PRODUCT', productId);
    }

    @Allow(Permission.Public) @Query()
    workshopReviews(@Ctx() ctx: RequestContext, @Args('workshopSlug') slug: string, @Args('options') options?: Page) {
        return this.reviews.publicList(ctx, 'WORKSHOP', slug, options);
    }

    @Allow(Permission.Public) @Query()
    workshopReviewSummary(@Ctx() ctx: RequestContext, @Args('workshopSlug') slug: string) {
        return this.reviews.summary(ctx, 'WORKSHOP', slug);
    }

    @Allow(Permission.Public) @Query()
    workshopReviewEligibility(@Ctx() ctx: RequestContext, @Args('workshopSlug') slug: string) {
        return this.reviews.eligibility(ctx, 'WORKSHOP', slug);
    }

    @Allow(Permission.Authenticated) @Transaction() @Mutation()
    submitProductReview(@Ctx() ctx: RequestContext, @Args('input') input: { productId: ID; rating: number; title?: string; body: string }) {
        return this.reviews.submit(ctx, 'PRODUCT', input.productId, input);
    }

    @Allow(Permission.Authenticated) @Transaction() @Mutation()
    submitWorkshopReview(@Ctx() ctx: RequestContext, @Args('input') input: { workshopSlug: string; rating: number; body: string }) {
        return this.reviews.submit(ctx, 'WORKSHOP', input.workshopSlug, input);
    }

    @Allow(Permission.Authenticated) @Transaction() @Mutation()
    deleteMyReview(@Ctx() ctx: RequestContext, @Args('id') id: ID) {
        return this.reviews.deleteOwn(ctx, id);
    }
}

/** Reseñas en el dashboard: el almacén ve, responde y modera las suyas; el superadministrador modera todas. */
@Resolver()
export class AdminReviewResolver {
    constructor(private reviews: ReviewService) {}

    @Allow(Permission.UpdateSeller) @Query()
    marketplaceReviews(@Ctx() ctx: RequestContext, @Args('options') options?: Page & { kind?: ReviewKind | null; status?: ReviewStatus | null }) {
        return this.reviews.adminList(ctx, options);
    }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    respondToReview(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('response') response: string) {
        return this.reviews.respond(ctx, id, response);
    }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    setReviewStatus(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('status') status: ReviewStatus, @Args('reason') reason?: string | null) {
        return this.reviews.setStatus(ctx, id, status, reason);
    }
}
