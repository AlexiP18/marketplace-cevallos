import { WarehouseService } from '../warehouse/services/warehouse.service';
import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Controller, Get, Param, Res } from '@nestjs/common';
import { Allow, Ctx, Order, OrderLine, Permission, RequestContext, UserInputError } from '@vendure/core';
import { Response } from 'express';
import { createReadStream } from 'node:fs';
import { ReservationService } from './reservation.service';
import { MarketplaceFileService } from './marketplace-file.service';

@Resolver('Order')
export class MarketplaceOrderResolver {
    constructor(private reservations: ReservationService) {}
    @ResolveField()
    marketplaceReservations(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.reservations.forOrder(ctx, order.id); }
}

@Resolver()
export class MarketplaceCheckoutResolver {
    constructor(private reservations: ReservationService, private warehouse: WarehouseService) {}
    @Allow(Permission.Owner) @Mutation()
    async submitActiveOrderPaymentProof(@Ctx() ctx: RequestContext, @Args('reference') reference: string, @Args('institution') institution: string, @Args('amount') amount: number, @Args('file') file: string) {
        const id = ctx.session?.activeOrderId;
        if (!id) throw new UserInputError('No existe carrito activo.');
        const reservations = await this.reservations.forOrder(ctx, id);
        if (!reservations.length || reservations.some(r => r.status !== 'PENDING' || new Date(r.expiresAt) <= new Date())) throw new UserInputError('La reserva no está vigente.');
        const expiresAt = new Date(Math.min(...reservations.map(r => new Date(r.expiresAt).getTime())));
        return this.warehouse.saveCustomerProof(ctx, {reference, institution, amount, file}, expiresAt);
    }
    @Allow(Permission.Owner) @Mutation()
    reserveMarketplaceCheckout(@Ctx() ctx: RequestContext) { return this.reservations.enqueue(ctx); }
    @Allow(Permission.Owner) @Query()
    marketplaceCheckoutJob(@Ctx() ctx: RequestContext, @Args('id') id: string, @Args('wait') wait: boolean) { return this.reservations.status(ctx, id, wait); }
}
@Resolver()
export class MarketplaceAdminResolver {
    constructor(private files: MarketplaceFileService) {}
    @Allow(Permission.ReadCatalog) @Mutation()
    generateMarketplaceLabels(@Ctx() ctx: RequestContext, @Args('input') input: any) { return this.files.labels(ctx, input); }
    @Allow(Permission.ReadOrder) @Mutation()
    generateMarketplaceReport(@Ctx() ctx: RequestContext, @Args('startDate') startDate: Date, @Args('endDate') endDate: Date) { return this.files.report(ctx, startDate, endDate); }
    @Allow(Permission.Authenticated) @Query()
    marketplaceFileJob(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.files.status(ctx, id); }
}

@Controller('admin-api/marketplace-files')
export class MarketplaceFilesController {
    constructor(private files: MarketplaceFileService) {}
    @Allow(Permission.Authenticated) @Get(':id')
    async download(@Ctx() ctx: RequestContext, @Param('id') id: string, @Res() res: Response) {
        const file = await this.files.download(ctx, id);
        res.setHeader('Content-Type', file.type);
        res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        const stream = createReadStream(file.path);
        res.on('close', () => stream.destroy());
        stream.on('error', () => { if (!res.headersSent) res.status(404).end(); else res.destroy(); });
        stream.pipe(res);
    }
}

@Resolver('OrderLine')
export class MarketplaceLineWorkshopResolver {
    constructor(private reservations: ReservationService) {}
    @ResolveField()
    marketplaceWorkshop(@Ctx() ctx: RequestContext, @Parent() line: OrderLine) { return this.reservations.workshopForLine(ctx, line); }
}
