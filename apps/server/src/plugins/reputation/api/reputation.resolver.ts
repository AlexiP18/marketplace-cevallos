import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { ReputationService } from '../services/reputation.service';
import { strikeCategories, type StrikeTarget } from '../reputation-rules';

/** Reputación en el dashboard (ECOMM-152). El servicio distingue al GAD Cevallos (superadministrador) del taller. */
@Resolver()
export class AdminReputationResolver {
    constructor(private reputation: ReputationService) {}

    @Allow(Permission.UpdateSeller) @Query()
    reputationCategories(@Args('target') target: StrikeTarget) {
        return strikeCategories(target);
    }

    @Allow(Permission.SuperAdmin) @Query()
    sellerReputations(@Ctx() ctx: RequestContext, @Args('search') search?: string | null, @Args('onlyWithStrikes') onlyWithStrikes?: boolean | null) {
        return this.reputation.sellerReputations(ctx, { search, onlyWithStrikes });
    }

    @Allow(Permission.SuperAdmin) @Query()
    customerReputations(@Ctx() ctx: RequestContext, @Args('search') search?: string | null) {
        return this.reputation.customerReputations(ctx, { search });
    }

    @Allow(Permission.UpdateSeller) @Query()
    reputationStrikes(@Ctx() ctx: RequestContext, @Args('target') target: StrikeTarget, @Args('sellerProfileId') sellerProfileId?: ID | null, @Args('customerId') customerId?: ID | null) {
        return this.reputation.strikes(ctx, target, { sellerProfileId, customerId });
    }

    @Allow(Permission.UpdateSeller) @Query()
    myWorkshopReputation(@Ctx() ctx: RequestContext) {
        return this.reputation.myWorkshopReputation(ctx);
    }

    @Allow(Permission.UpdateSeller) @Query()
    reputationOrderPreview(@Ctx() ctx: RequestContext, @Args('orderCode') orderCode: string) {
        return this.reputation.orderPreview(ctx, orderCode);
    }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    issueSellerStrike(@Ctx() ctx: RequestContext, @Args('input') input: { sellerProfileId: ID; category: string; reason: string; orderCode?: string | null }) {
        return this.reputation.issueSellerStrike(ctx, input);
    }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    issueCustomerStrike(@Ctx() ctx: RequestContext, @Args('input') input: { orderCode: string; category: string; reason: string }) {
        return this.reputation.issueCustomerStrike(ctx, input);
    }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    annulReputationStrike(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('reason') reason: string) {
        return this.reputation.annulStrike(ctx, id, reason);
    }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    restoreSellerAccess(@Ctx() ctx: RequestContext, @Args('sellerProfileId') sellerProfileId: ID, @Args('note') note: string) {
        return this.reputation.restoreSeller(ctx, sellerProfileId, note);
    }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    restoreCustomerAccess(@Ctx() ctx: RequestContext, @Args('customerId') customerId: ID, @Args('note') note: string) {
        return this.reputation.restoreCustomer(ctx, customerId, note);
    }
}

/** Reputación del cliente en «Mi cuenta». */
@Resolver()
export class ShopReputationResolver {
    constructor(private reputation: ReputationService) {}

    @Allow(Permission.Owner) @Query()
    myReputation(@Ctx() ctx: RequestContext) {
        return this.reputation.myReputation(ctx);
    }
}
