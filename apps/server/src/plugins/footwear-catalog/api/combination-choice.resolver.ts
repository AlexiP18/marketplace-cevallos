import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { CombinationChoiceService, type SaveCombinationChoiceInput } from '../services/combination-choice.service';

/** ECOMM-220: combinaciones elegidas en «Gestionar variantes». */
@Resolver()
export class CombinationChoiceResolver {
    constructor(private choices: CombinationChoiceService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearCombinationChoice(@Ctx() ctx: RequestContext, @Args('productId') productId: ID) {
        return this.choices.find(ctx, productId);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct)
    saveFootwearCombinationChoice(@Ctx() ctx: RequestContext, @Args('input') input: SaveCombinationChoiceInput) {
        return this.choices.save(ctx, input);
    }
}
