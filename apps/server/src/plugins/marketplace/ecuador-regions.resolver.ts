import { Query, Resolver } from '@nestjs/graphql';
import { Ctx, RequestContext } from '@vendure/core';
import { EcuadorRegionsService } from './ecuador-regions.service';

/** Provincias de Ecuador con sus cantones para el formulario de dirección (ECOMM-122). Público: también para invitados. */
@Resolver()
export class EcuadorRegionsResolver {
    constructor(private regions: EcuadorRegionsService) {}

    @Query()
    ecuadorProvinces(@Ctx() ctx: RequestContext) {
        return this.regions.provinces(ctx);
    }
}
