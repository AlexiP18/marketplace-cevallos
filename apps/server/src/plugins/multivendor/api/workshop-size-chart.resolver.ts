import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { WorkshopSizeChartService } from '../services/workshop-size-chart.service';
import { REFERENCE_SIZE_CHART } from '../size-chart';

/** Tabla de tallas del almacén del canal activo (dashboard). El servicio limita al almacén propio. */
@Resolver()
export class AdminWorkshopSizeChartResolver {
    constructor(private sizeCharts: WorkshopSizeChartService) {}

    @Allow(Permission.UpdateSeller)
    @Query()
    currentWorkshopSizeChart(@Ctx() ctx: RequestContext) {
        return this.sizeCharts.current(ctx);
    }

    @Allow(Permission.UpdateSeller)
    @Transaction()
    @Mutation()
    updateCurrentWorkshopSizeChart(@Ctx() ctx: RequestContext, @Args('sizes') sizes: Array<{ size: string; lengthMm: number }>) {
        return this.sizeCharts.update(ctx, sizes);
    }

    @Allow(Permission.UpdateSeller)
    @Transaction()
    @Mutation()
    resetCurrentWorkshopSizeChart(@Ctx() ctx: RequestContext) {
        return this.sizeCharts.reset(ctx);
    }
}

/** Tablas de tallas públicas de los talleres de varios productos (tienda). */
@Resolver()
export class ShopWorkshopSizeChartResolver {
    constructor(private sizeCharts: WorkshopSizeChartService) {}

    @Allow(Permission.Public)
    @Query()
    productSizeCharts(@Ctx() ctx: RequestContext, @Args('productIds') productIds: string[]) {
        return this.sizeCharts.forProducts(ctx, productIds);
    }

    /** Tabla de referencia general (20 al 45), para la ayuda «Medir mi pie» del catálogo. */
    @Allow(Permission.Public)
    @Query()
    referenceSizeChart() {
        return REFERENCE_SIZE_CHART;
    }
}
