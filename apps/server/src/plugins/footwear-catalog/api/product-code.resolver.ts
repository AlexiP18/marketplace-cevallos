import { Args, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext } from '@vendure/core';
import { ProductCodeService } from '../services/product-code.service';

/** ECOMM-219: la ficha avisa del código repetido mientras se escribe. Al guardar, el servidor lo vuelve a revisar. */
@Resolver()
export class ProductCodeResolver {
    constructor(private codes: ProductCodeService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearProductCodeConflict(@Ctx() ctx: RequestContext, @Args() args: { code: string; productId?: ID }) {
        return this.codes.conflict(ctx, args.code, args.productId);
    }
}
