// WarehouseUserService.managerProfile() sigue siendo la autoridad: exige SuperAdmin o UpdateSeller y el rol de gestor del canal.
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { WarehouseUserService } from '../services/warehouse-user.service';
import { WarehouseRole } from '../entities/warehouse-user.entity';

@Resolver()
export class WarehouseUserResolver {
    constructor(private users: WarehouseUserService) {}

    @Allow(Permission.UpdateSeller)
    @Query()
    warehouseUsers(@Ctx() ctx: RequestContext) { return this.users.list(ctx); }

    @Allow(Permission.UpdateSeller)
    @Transaction()
    @Mutation()
    saveWarehouseUser(@Ctx() ctx: RequestContext, @Args('input') input: { id?: ID; firstName: string; lastName: string; emailAddress: string; password?: string; role: WarehouseRole }) {
        return this.users.save(ctx, input);
    }

    @Allow(Permission.UpdateSeller)
    @Transaction()
    @Mutation()
    removeWarehouseUser(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.users.remove(ctx, id); }
}
