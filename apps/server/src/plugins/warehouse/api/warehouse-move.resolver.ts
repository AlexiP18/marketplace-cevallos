import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { WarehouseMoveService, type MoveBoxesInput } from '../services/warehouse-move.service';

// Misma defensa en profundidad que WarehouseResolver: WarehouseService.actor() sigue siendo la autoridad (rol y canal).
const ADMIN_OR_STOCK = Permission.ReadProduct; // ADMINISTRADOR, BODEGUERO

/** ECOMM-216: traslado de cajas con QR entre perchas. */
@Resolver()
export class WarehouseMoveResolver {
    constructor(private moves: WarehouseMoveService) {}

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseMovableStock(@Ctx() ctx: RequestContext, @Args('shelfId') shelfId: string) { return this.moves.movable(ctx, shelfId); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    moveWarehouseBoxes(@Ctx() ctx: RequestContext, @Args('input') input: MoveBoxesInput) { return this.moves.move(ctx, input); }
}
