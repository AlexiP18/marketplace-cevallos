import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { VariantPricingService } from '../services/variant-pricing.service';

/** ECOMM-239: revisa y aplica los precios de la tabla de la ficha a las variantes existentes. */
@Resolver()
export class VariantPricingResolver {
    constructor(private pricing: VariantPricingService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearVariantPricePreview(@Ctx() ctx: RequestContext, @Args('productId') productId: string) {
        return this.pricing.preview(ctx, productId);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct)
    applyFootwearVariantPrices(@Ctx() ctx: RequestContext, @Args('productId') productId: string) {
        return this.pricing.apply(ctx, productId);
    }
}
