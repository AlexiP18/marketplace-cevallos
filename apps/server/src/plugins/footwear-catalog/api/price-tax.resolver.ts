import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { PriceTaxService, type UpdatePriceTaxInput } from '../services/price-tax.service';

/** ECOMM-208: IVA del almacén para mostrar el PVP en la ficha y fijar el precio de las variantes. */
@Resolver()
export class PriceTaxResolver {
    constructor(private priceTax: PriceTaxService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearPriceTax(@Ctx() ctx: RequestContext) {
        return this.priceTax.forChannel(ctx);
    }

    /** ECOMM-219: la tasa es una sola para todos los almacenes, así que la cambia solo el superadministrador. */
    @Query()
    @Allow(Permission.SuperAdmin)
    footwearPriceTaxUsage(@Ctx() ctx: RequestContext) {
        return this.priceTax.usage(ctx);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.SuperAdmin)
    updateFootwearPriceTax(@Ctx() ctx: RequestContext, @Args('input') input: UpdatePriceTaxInput) {
        return this.priceTax.update(ctx, input);
    }
}
