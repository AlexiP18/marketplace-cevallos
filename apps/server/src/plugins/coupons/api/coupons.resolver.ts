import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { CouponService } from '../services/coupon.service';
import type { CouponInput } from '../coupon-rules';

/** Cupones del taller en el dashboard (ECOMM-157). El servicio limita cada taller a los suyos. */
@Resolver()
export class AdminCouponResolver {
    constructor(private coupons: CouponService) {}

    @Allow(Permission.UpdateSeller) @Query()
    marketplaceCoupons(@Ctx() ctx: RequestContext) { return this.coupons.list(ctx); }

    @Allow(Permission.UpdateSeller) @Query()
    marketplaceCouponProducts(@Ctx() ctx: RequestContext, @Args('search') search?: string | null) { return this.coupons.products(ctx, search); }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    createMarketplaceCoupon(@Ctx() ctx: RequestContext, @Args('input') input: CouponInput) { return this.coupons.create(ctx, input); }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    setMarketplaceCouponEnabled(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('enabled') enabled: boolean) { return this.coupons.setEnabled(ctx, id, enabled); }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    deleteMarketplaceCoupon(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.coupons.delete(ctx, id); }
}
