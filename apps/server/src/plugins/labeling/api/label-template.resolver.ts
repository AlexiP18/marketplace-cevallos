import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext } from '@vendure/core';
import { LabelTemplateService, SaveLabelTemplateInput } from '../services/label-template.service';
import { LabelCodeService } from '../services/label-code.service';

@Resolver()
export class LabelTemplateResolver {
    constructor(private templates: LabelTemplateService, private labelCodes: LabelCodeService) {}

    @Allow(Permission.ReadCatalog)
    @Query()
    labelPairStock(@Ctx() ctx: RequestContext, @Args('productId') productId: ID) {
        return this.labelCodes.pairStock(ctx, productId);
    }

    @Allow(Permission.ReadCatalog)
    @Query()
    async labelBatchPrints(@Ctx() ctx: RequestContext, @Args('batchId') batchId: string) {
        if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(batchId)) return [];
        return this.labelCodes.prints(ctx, [batchId]);
    }

    @Allow(Permission.ReadCatalog)
    @Query()
    async labelProductBusinessLogo(@Ctx() ctx: RequestContext, @Args('productId') productId: ID, @Args('sellerProfileId') sellerProfileId?: ID) {
        return this.templates.businessLogo(ctx, productId, sellerProfileId);
    }

    @Allow(Permission.ReadCatalog)
    @Query()
    labelWarehouseBusiness(@Ctx() ctx: RequestContext) {
        return this.templates.warehouseBusiness(ctx);
    }

    @Allow(Permission.ReadCatalog)
    @Query()
    labelTemplates(@Ctx() ctx: RequestContext) {
        return this.templates.findAll(ctx);
    }

    @Allow(Permission.ReadCatalog)
    @Query()
    labelTemplate(@Ctx() ctx: RequestContext, @Args('id') id: ID) {
        return this.templates.findOne(ctx, id);
    }

    @Allow(Permission.UpdateCatalog)
    @Mutation()
    saveLabelTemplate(@Ctx() ctx: RequestContext, @Args('input') input: SaveLabelTemplateInput) {
        return this.templates.save(ctx, input);
    }

    @Allow(Permission.UpdateCatalog)
    @Mutation()
    deleteLabelTemplate(@Ctx() ctx: RequestContext, @Args('id') id: ID) {
        return this.templates.delete(ctx, id);
    }
}
