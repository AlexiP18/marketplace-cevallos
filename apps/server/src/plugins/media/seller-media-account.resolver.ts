import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';

import { SellerMediaAccountService } from './seller-media-account.service';

/** Transporte de la cuenta de Cloudinary propia del taller activo (ECOMM-103); las reglas viven en el servicio. */
@Resolver()
export class SellerMediaAccountResolver {
    constructor(private accounts: SellerMediaAccountService) {}

    @Query()
    @Allow(Permission.UpdateSeller)
    currentSellerCloudinary(@Ctx() ctx: RequestContext) { return this.accounts.status(ctx); }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateSeller)
    setCurrentSellerCloudinary(@Ctx() ctx: RequestContext, @Args('input') input: { cloudName: string; apiKey: string; apiSecret: string }) {
        return this.accounts.save(ctx, input);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateSeller)
    removeCurrentSellerCloudinary(@Ctx() ctx: RequestContext) { return this.accounts.remove(ctx); }
}
