import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import type { CampaignInput } from '../campaign-rules';
import { CampaignService } from '../services/campaign.service';

/** Campañas en el dashboard (ECOMM-235): el superadministrador las administra y cada taller decide si se suma. */
@Resolver()
export class AdminCampaignResolver {
    constructor(private campaigns: CampaignService) {}

    @Allow(Permission.UpdateSeller) @Query()
    seasonCampaigns(@Ctx() ctx: RequestContext) { return this.campaigns.list(ctx); }

    @Allow(Permission.UpdateSeller) @Query()
    pendingSeasonCampaigns(@Ctx() ctx: RequestContext) { return this.campaigns.pending(ctx); }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    createSeasonCampaign(@Ctx() ctx: RequestContext, @Args('input') input: CampaignInput) { return this.campaigns.create(ctx, input); }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    updateSeasonCampaign(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('input') input: CampaignInput) { return this.campaigns.update(ctx, id, input); }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    setSeasonCampaignEnabled(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('enabled') enabled: boolean) { return this.campaigns.setEnabled(ctx, id, enabled); }

    @Allow(Permission.SuperAdmin) @Transaction() @Mutation()
    deleteSeasonCampaign(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.campaigns.delete(ctx, id); }

    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    decideSeasonCampaign(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('joined') joined: boolean) { return this.campaigns.decide(ctx, id, joined); }
}

/** Campañas vigentes para la tienda: avisos y precio con descuento en las tarjetas. */
@Resolver()
export class ShopCampaignResolver {
    constructor(private campaigns: CampaignService) {}

    @Query()
    activeSeasonCampaigns(@Ctx() ctx: RequestContext) { return this.campaigns.activeOffers(ctx); }
}
