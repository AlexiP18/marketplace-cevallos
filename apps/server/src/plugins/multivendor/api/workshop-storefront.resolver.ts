import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { SellerProfile } from '../entities/seller-profile.entity';
import { WorkshopStorefrontService } from '../services/workshop-storefront.service';
import type { WorkshopStorefrontInput } from '../workshop-theme';

/** Personalización de la página del taller desde «Mi almacén». El servicio limita al almacén del canal activo. */
@Resolver()
export class AdminWorkshopStorefrontResolver {
    constructor(private workshopStorefronts: WorkshopStorefrontService) {}

    @Allow(Permission.UpdateSeller)
    @Query()
    workshopBackgroundPresets() {
        return this.workshopStorefronts.backgroundPresets();
    }

    @Allow(Permission.UpdateSeller)
    @Query()
    currentWorkshopStorefront(@Ctx() ctx: RequestContext) {
        return this.workshopStorefronts.current(ctx);
    }

    @Allow(Permission.UpdateSeller)
    @Transaction()
    @Mutation()
    updateCurrentWorkshopStorefront(@Ctx() ctx: RequestContext, @Args('input') input: WorkshopStorefrontInput) {
        return this.workshopStorefronts.update(ctx, input);
    }
}

/** Página pública del taller en la Shop API (los perfiles públicos ya están limitados a talleres activos). */
@Resolver('PublicSellerProfile')
export class ShopWorkshopStorefrontResolver {
    constructor(private workshopStorefronts: WorkshopStorefrontService) {}

    @ResolveField()
    storefront(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        return this.workshopStorefronts.publicView(ctx, profile.id);
    }

    /** Auditoría S6: la dirección, el teléfono y las redes ocultos no salen de la API pública (vacíos o nulos). */
    @ResolveField()
    async address(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        return (await this.workshopStorefronts.visibility(ctx, profile.id)).showAddress ? profile.address : '';
    }

    @ResolveField()
    async contactPhone(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        return (await this.workshopStorefronts.visibility(ctx, profile.id)).showPhone ? profile.contactPhone : '';
    }

    @ResolveField()
    socialLinks(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        return this.workshopStorefronts.publicSocialLinks(ctx, profile);
    }

    /** Correo de administración del perfil, visible por defecto salvo que el taller lo oculte (ECOMM-121). */
    @ResolveField()
    contactEmail(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        return this.workshopStorefronts.publicEmail(ctx, profile);
    }
}
