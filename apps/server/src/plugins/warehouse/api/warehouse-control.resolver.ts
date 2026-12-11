import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { WarehouseControlService } from '../services/warehouse-control.service';
import { WarehouseRelabelService } from '../services/warehouse-relabel.service';

// Misma defensa en profundidad que WarehouseResolver: WarehouseService.actor() sigue siendo la autoridad (rol y canal).
const ANY_STAFF = Permission.ReadOrder; // ADMINISTRADOR, BODEGUERO, DESPACHADOR
const ADMIN_OR_STOCK = Permission.ReadProduct; // ADMINISTRADOR, BODEGUERO
const ADMIN_ONLY = Permission.UpdateSeller; // ADMINISTRADOR

/** ECOMM-201: control de pares (incidencias, devoluciones y conteo cíclico). ECOMM-202: reemplazo de QR dañados. */
@Resolver()
export class WarehouseControlResolver {
    constructor(private control: WarehouseControlService, private relabel: WarehouseRelabelService) {}

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseShelfPairs(@Ctx() ctx: RequestContext, @Args('shelf') shelf: string, @Args('variantId') variantId: string) { return this.relabel.shelfPairs(ctx, shelf, variantId); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    replaceWarehousePairLabel(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; reason: string; requestKey: string }) { return this.relabel.replace(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    replaceUnreadableWarehouseLabels(@Ctx() ctx: RequestContext, @Args('input') input: { shelf: string; variantId: string; readableCodes: string[]; damaged: number; reason: string; requestKey: string }) { return this.relabel.replaceUnreadable(ctx, input); }

    @Allow(ANY_STAFF)
    @Query()
    warehousePair(@Ctx() ctx: RequestContext, @Args('code') code: string) { return this.control.pairInfo(ctx, code); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseIsolatedPairs(@Ctx() ctx: RequestContext) { return this.control.isolatedPairs(ctx); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseCounts(@Ctx() ctx: RequestContext) { return this.control.counts(ctx); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseCount(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.control.count(ctx, id); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    isolateWarehousePair(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; state: string; reason: string }) { return this.control.isolate(ctx, input); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    writeOffWarehousePair(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; state: string; reason: string; reasonCode: string }) { return this.control.writeOff(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    returnWarehousePair(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; shelf?: string | null; level?: number | null; column?: number | null; isolateAs?: string | null; reason: string; replacementCode?: string | null }) { return this.control.returnPair(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    startWarehouseCount(@Ctx() ctx: RequestContext, @Args('shelfId') shelfId: string) { return this.control.startCount(ctx, shelfId); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    scanWarehouseCount(@Ctx() ctx: RequestContext, @Args('countId') countId: string, @Args('code') code: string) { return this.control.scanCount(ctx, countId, code); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    cancelWarehouseCount(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.control.cancelCount(ctx, id); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    applyWarehouseCount(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.control.applyCount(ctx, id); }
}
