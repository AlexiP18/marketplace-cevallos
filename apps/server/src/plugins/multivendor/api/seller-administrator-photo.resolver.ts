import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { Ctx, Permission, RequestContext } from '@vendure/core';
import { SellerProfile } from '../entities/seller-profile.entity';
import { AdministratorPersonalProfileService } from '../services/administrator-personal-profile.service';
import { SellerProfileService } from '../services/seller-profile.service';

@Resolver('SellerProfile')
export class SellerAdministratorPhotoResolver {
    constructor(private personalProfiles: AdministratorPersonalProfileService, private profiles: SellerProfileService) {}

    @ResolveField()
    async administratorPhoto(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin]) && String(profile.channel?.id) !== String(ctx.channelId)) return null;
        return profile.administrator ? (await this.personalProfiles.find(ctx, profile.administrator.id))?.photo ?? null : null;
    }

    /** ECOMM-162: ventas en curso del taller; solo para el superadministrador o el propio taller. */
    @ResolveField()
    async activeSales(@Ctx() ctx: RequestContext, @Parent() profile: SellerProfile) {
        if (!ctx.userHasAllPermissions([Permission.SuperAdmin]) && String(profile.channel?.id) !== String(ctx.channelId)) return 0;
        return profile.channel?.id ? this.profiles.activeSales(ctx, profile.channel.id) : 0;
    }
}
