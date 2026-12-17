import { Args, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext } from '@vendure/core';
import { VariantGridService } from '../services/variant-grid.service';

/** ECOMM-212: datos mínimos de las variantes para la tabla de «Gestionar variantes». */
@Resolver()
export class VariantGridResolver {
    constructor(private grid: VariantGridService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearVariantGrid(@Ctx() ctx: RequestContext, @Args('productId') productId: string) {
        return this.grid.forProduct(ctx, productId);
    }
}
