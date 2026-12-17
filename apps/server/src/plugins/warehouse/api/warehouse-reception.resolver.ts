import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { WarehouseReceptionService, type MergeInput, type RejectInput, type SimilarReceiptInput } from '../services/warehouse-reception.service';

// Misma defensa en profundidad que WarehouseResolver: WarehouseService.actor() sigue siendo la autoridad (rol y canal).
const ADMIN_OR_STOCK = Permission.ReadProduct; // ADMINISTRADOR, BODEGUERO
const ADMIN_ONLY = Permission.UpdateSeller; // ADMINISTRADOR

/** ECOMM-212: pares sin percha (en recepción o stock anterior sin QR). */
@Resolver()
export class WarehouseReceptionResolver {
    constructor(private reception: WarehouseReceptionService) {}

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehousePendingReception(@Ctx() ctx: RequestContext) { return this.reception.pending(ctx); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseSimilarReceipts(@Ctx() ctx: RequestContext, @Args('items') items: SimilarReceiptInput[]) { return this.reception.similar(ctx, items); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    rejectWarehousePending(@Ctx() ctx: RequestContext, @Args('input') input: RejectInput) { return this.reception.reject(ctx, input); }

    // El stock anterior sin QR exige además el rol ADMINISTRADOR (lo comprueba el servicio).
    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    mergeWarehouseReceipts(@Ctx() ctx: RequestContext, @Args('input') input: MergeInput) { return this.reception.merge(ctx, input); }
}
