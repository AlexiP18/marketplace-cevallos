import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { Ctx, ProductVariant, ProductVariantService, RequestContext } from '@vendure/core';
import { saleableQuantity } from '../services/saleable-quantity';

/**
 * ECOMM-225: pares de la variante que el comprador puede pedir ahora. La ficha del producto limita con esto el contador
 * de cantidad; el servidor sigue validando al agregar al carrito.
 */
@Resolver('ProductVariant')
export class VariantStockResolver {
    constructor(private variants: ProductVariantService) {}

    @ResolveField()
    async saleableQuantity(@Ctx() ctx: RequestContext, @Parent() variant: ProductVariant) {
        return saleableQuantity(await this.variants.getSaleableStockLevel(ctx, variant));
    }
}
