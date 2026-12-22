import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { ReputationService } from '../services/reputation.service';
import { ReputationCaseService } from '../services/reputation-case.service';
import { CLAIM_CATEGORIES, strikeCategories, type CaseStatus, type StrikeTarget } from '../reputation-rules';

/** Reputación en el dashboard (ECOMM-152). El servicio distingue al GAD Cevallos (superadministrador) del taller. */
@Resolver()
export class AdminReputationResolver {
    constructor(private reputation: ReputationService, private cases: ReputationCaseService) {}

    @Allow(Permission.SuperAdmin) @Query()
    reputationCases(@Ctx() ctx: RequestContext, @Args('status') status?: CaseStatus | null) {
        return this.cases.cases(ctx, status);
    }

    @Allow(Permission.SuperAdmin) @Query()
    async reputationNotices(@Ctx() ctx: RequestContext, @Args('afterId') afterId?: ID | null) {
        const [notices, openCases] = await Promise.all([this.reputation.customerStrikeNotices(ctx, afterId), this.cases.openCount(ctx)]);
        return { ...notices, openCases };
    }

    /** ECOMM-247: para todo el personal del taller del canal activo; el servicio rechaza un canal sin taller. */
    @Allow(Permission.ReadOrder) @Query()
    workshopStrikeNotices(@Ctx() ctx: RequestContext, @Args('afterId') afterId?: ID | null) {
        return this.reputation.workshopStrikeNotices(ctx, afterId);
    }

    @Allow(Permission.SuperAdmin) @Query()
    reputationCaseProof(@Ctx() ctx: RequestContext, @Args('id') id: ID) {
        return this.cases.caseProof(ctx, id);
    }

    @Allow(Permission.SuperAdmin) @Query()
    reputationCaseOrder(@Ctx() ctx: RequestContext, @Args('id') id: ID) {
        return this.cases.caseOrder(ctx, id);
    }

    /** ECOMM-175 (B2): solo el administrador del taller; el servicio comprueba que sea el dueño del canal. */
    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    reportCustomerFromPayment(@Ctx() ctx: RequestContext, @Args('input') input: { orderCode: string; category: string; reason: string }) {
        return this.cases.reportCustomer(ctx, input);
    }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    decideReputationCase(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('decision') decision: string, @Args('note') note: string, @Args('annulCustomerStrike') annulCustomerStrike?: boolean | null) {
        return this.cases.decide(ctx, id, decision, note, Boolean(annulCustomerStrike));
    }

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
    constructor(private reputation: ReputationService, private cases: ReputationCaseService) {}

    @Allow(Permission.Owner) @Query()
    myReputation(@Ctx() ctx: RequestContext) {
        return this.reputation.myReputation(ctx);
    }

    @Allow(Permission.Owner) @Query()
    myReputationClaims(@Ctx() ctx: RequestContext) {
        return this.cases.myClaims(ctx);
    }

    @Allow(Permission.Public) @Query()
    reputationClaimCategories() {
        return Object.entries(CLAIM_CATEGORIES).map(([code, label]) => ({ code, label }));
    }

    @Allow(Permission.Owner) @Transaction() @Mutation()
    submitReputationClaim(@Ctx() ctx: RequestContext, @Args('input') input: { orderCode: string; category: string; description: string; requestStrike?: boolean | null }) {
        return this.cases.submitClaim(ctx, input);
    }
}
