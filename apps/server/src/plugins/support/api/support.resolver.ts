import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { SupportService } from '../services/support.service';

/** Tienda: preguntas publicadas y contactos de soporte, públicos (ECOMM-85). */
@Resolver()
export class ShopSupportResolver {
    constructor(private support: SupportService) {}

    @Query() @Allow(Permission.Public)
    supportFaqs(@Ctx() ctx: RequestContext, @Args('audience') audience: string) { return this.support.publishedFaqs(ctx, audience); }

    @Query() @Allow(Permission.Public)
    supportContact(@Ctx() ctx: RequestContext) { return this.support.publicContact(ctx); }
}

/** Dashboard: cualquier administrador lee la ayuda; solo el superadministrador la modifica (ECOMM-85). */
@Resolver()
export class AdminSupportResolver {
    constructor(private support: SupportService) {}

    @Query() @Allow(Permission.Authenticated)
    supportFaqs(@Ctx() ctx: RequestContext, @Args('audience') audience: string) { return this.support.publishedFaqs(ctx, audience); }

    @Query() @Allow(Permission.SuperAdmin)
    supportFaqList(@Ctx() ctx: RequestContext) { return this.support.allFaqs(ctx); }

    @Query() @Allow(Permission.Authenticated)
    supportContact(@Ctx() ctx: RequestContext) { return this.support.contact(ctx); }

    @Transaction() @Mutation() @Allow(Permission.SuperAdmin)
    createSupportFaq(@Ctx() ctx: RequestContext, @Args('input') input: Record<string, unknown>) { return this.support.createFaq(ctx, input); }

    @Transaction() @Mutation() @Allow(Permission.SuperAdmin)
    updateSupportFaq(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('input') input: Record<string, unknown>) { return this.support.updateFaq(ctx, id, input); }

    @Transaction() @Mutation() @Allow(Permission.SuperAdmin)
    deleteSupportFaq(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.support.deleteFaq(ctx, id); }

    @Transaction() @Mutation() @Allow(Permission.SuperAdmin)
    moveSupportFaq(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('direction') direction: 'UP' | 'DOWN') { return this.support.moveFaq(ctx, id, direction); }

    @Transaction() @Mutation() @Allow(Permission.SuperAdmin)
    updateSupportContact(@Ctx() ctx: RequestContext, @Args('input') input: Record<string, unknown>) { return this.support.updateContact(ctx, input); }
}
