import { Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext } from '@vendure/core';
import { PriceTaxService } from '../services/price-tax.service';

/** ECOMM-208: IVA del almacén para mostrar el PVP en la ficha y fijar el precio de las variantes. */
@Resolver()
export class PriceTaxResolver {
    constructor(private priceTax: PriceTaxService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    footwearPriceTax(@Ctx() ctx: RequestContext) {
        return this.priceTax.forChannel(ctx);
    }
}
