import { WarehouseService } from '../warehouse/services/warehouse.service';
import type { ProofRejection } from '../warehouse/services/order-progress';
import { WorkshopStorefrontService } from '../multivendor/services/workshop-storefront.service';
import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Controller, Get, Param, Res } from '@nestjs/common';
import { Allow, Ctx, ID, Logger, Order, OrderLine, Permission, RequestContext, Transaction, UserInputError } from '@vendure/core';
import { Response } from 'express';
import { createReadStream } from 'node:fs';
import { ReservationService } from './reservation.service';
import { MarketplaceFileService } from './marketplace-file.service';
import { SellerPayPalService } from './seller-paypal.service';
import { WholesalePurchaseService } from './wholesale-purchase.service';
import { CouponService } from '../coupons/services/coupon.service';
import type { CurveLine } from './wholesale-rules';
import { PurchaseStateService } from './purchase-state.service';

@Resolver('Order')
export class MarketplaceOrderResolver {
    constructor(private reservations: ReservationService, private warehouseProgress: WarehouseService, private purchases: PurchaseStateService, private storefronts: WorkshopStorefrontService) {}
    @ResolveField()
    marketplaceReservations(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.reservations.forOrder(ctx, order.id); }
    /** ECOMM-143: avance del pedido para el comprador (Shop API), por taller. */
    @ResolveField()
    marketplaceProgress(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.warehouseProgress.customerProgress(ctx, order); }
    /** ECOMM-172: el principal de varios talleres se queda en «ArrangingPayment»; vale el de cada taller. */
    @ResolveField()
    marketplaceState(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.purchases.effectiveState(ctx, order); }
    /** ECOMM-189: el pedido ya viene autorizado por la Shop API; el número es el que el taller publica en su página. */
    @ResolveField()
    marketplaceWorkshopWhatsapp(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.storefronts.orderWorkshopWhatsapp(ctx, order.id); }
}

/** ECOMM-147: contacto del taller que rechazó el comprobante; solo se consulta si hubo rechazo. */
@Resolver('MarketplaceProofRejection')
export class MarketplaceProofRejectionResolver {
    constructor(private storefronts: WorkshopStorefrontService) {}
    @ResolveField()
    workshopContact(@Ctx() ctx: RequestContext, @Parent() rejection: ProofRejection) {
        return rejection.sellerChannelId == null ? null : this.storefronts.publicContact(ctx, rejection.sellerChannelId);
    }
}

@Resolver()
export class MarketplaceCheckoutResolver {
    constructor(private reservations: ReservationService, private warehouse: WarehouseService, private paypal: SellerPayPalService, private wholesale: WholesalePurchaseService, private coupons: CouponService, private purchases: PurchaseStateService) {}

    /**
     * ECOMM-157: la parte de un taller a la que se aplica o quita un cupón: debe seguir con la reserva vigente, sin pagar
     * y sin comprobante en revisión o aprobado.
     */
    private async couponTarget(ctx: RequestContext, channelCode: string, orderCode?: string | null) {
        const orderId = await this.reservations.customerCheckoutOrderId(ctx, orderCode);
        await this.activeReservationDeadline(ctx, orderId, channelCode);
        const part = (await this.warehouse.paymentInstructions(ctx, orderId)).find(item => item.channelCode === channelCode);
        if (!part) throw new UserInputError('Tu pedido no tiene productos de este taller.');
        if (part.paid || part.proofStatus === 'PENDING' || part.proofStatus === 'APPROVED') {
            throw new UserInputError(`Ya pagaste o enviaste el comprobante a ${part.workshop}: el cupón ya no se puede cambiar.`);
        }
        return { orderId, part };
    }
    @Transaction() @Allow(Permission.Owner) @Mutation()
    async applyWorkshopCoupon(@Ctx() ctx: RequestContext, @Args('channelCode') channelCode: string, @Args('couponCode') couponCode: string, @Args('orderCode') orderCode?: string | null) {
        const { orderId, part } = await this.couponTarget(ctx, channelCode, orderCode);
        const customerId = (await this.reservations.customerIdOfOrder(ctx, orderId)) ?? undefined;
        return this.coupons.applyToOrder(ctx, { aggregateId: orderId, channelId: part.channelId, workshop: part.workshop, code: couponCode, customerId });
    }
    @Transaction() @Allow(Permission.Owner) @Mutation()
    async removeWorkshopCoupon(@Ctx() ctx: RequestContext, @Args('channelCode') channelCode: string, @Args('couponCode') couponCode: string, @Args('orderCode') orderCode?: string | null) {
        const { orderId, part } = await this.couponTarget(ctx, channelCode, orderCode);
        return this.coupons.removeFromOrder(ctx, { aggregateId: orderId, channelId: part.channelId, code: couponCode });
    }
    /** Curva del catálogo Mayorista B2B (ECOMM-82): solo con cédula o RUC válidos. */
    @Transaction() @Allow(Permission.UpdateOrder, Permission.Owner) @Mutation()
    addWholesaleItemsToOrder(@Ctx() ctx: RequestContext, @Args('inputs') inputs: CurveLine[]) { return this.wholesale.addCurve(ctx, inputs); }
    @Allow(Permission.Owner) @Mutation()
    async createSellerPayPalOrder(@Ctx() ctx: RequestContext, @Args('channelCode') channelCode: string, @Args('orderCode') orderCode?: string | null) {
        const orderId = await this.reservations.customerCheckoutOrderId(ctx, orderCode);
        await this.activeReservationDeadline(ctx, orderId, channelCode);
        return this.paypal.createOrder(ctx, channelCode, orderId);
    }
    /** La reserva debe seguir vigente antes de capturar: así no se cobra un pedido ya liberado. */
    @Allow(Permission.Owner) @Mutation()
    async captureSellerPayPalOrder(@Ctx() ctx: RequestContext, @Args('channelCode') channelCode: string, @Args('paypalOrderId') paypalOrderId: string, @Args('orderCode') orderCode?: string | null) {
        const orderId = await this.reservations.customerCheckoutOrderId(ctx, orderCode);
        await this.activeReservationDeadline(ctx, orderId, channelCode);
        const result = await this.paypal.capture(ctx, channelCode, paypalOrderId, orderId);
        await this.releaseSubmittedCart(ctx, orderId);
        return result;
    }
    @Allow(Permission.Owner) @Mutation()
    async submitActiveOrderPaymentProof(@Ctx() ctx: RequestContext, @Args('channelCode') channelCode: string, @Args('reference') reference: string, @Args('institution') institution: string, @Args('amount') amount: number, @Args('file') file: string, @Args('orderCode') orderCode?: string | null) {
        const orderId = await this.reservations.customerCheckoutOrderId(ctx, orderCode);
        const expiresAt = await this.activeReservationDeadline(ctx, orderId, channelCode);
        const result = await this.warehouse.saveCustomerProof(ctx, {channelCode, reference, institution, amount, file}, expiresAt, orderId);
        await this.releaseSubmittedCart(ctx, orderId);
        return result;
    }
    @Allow(Permission.Owner) @Query()
    async activeOrderPaymentInstructions(@Ctx() ctx: RequestContext, @Args('orderCode') orderCode?: string | null) {
        const orderId = await this.reservations.customerCheckoutOrderId(ctx, orderCode);
        // ECOMM-140: con todas las reservas pagadas ya no hay plazo vigente, pero «Mis pedidos» sigue mostrando el estado
        // del pago de cada taller (sin opciones para pagar).
        const reservations = await this.reservations.forOrder(ctx, orderId);
        const settled = reservations.length > 0 && reservations.every(reservation => reservation.status === 'PAID');
        if (!settled) await this.activeReservationDeadline(ctx, orderId);
        return this.warehouse.paymentInstructions(ctx, orderId);
    }
    /**
     * ECOMM-131: cuando cada parte está pagada o tiene su comprobante enviado, el pedido deja de ser el carrito y el
     * comprador puede seguir comprando mientras el taller revisa. Un comprobante rechazado se reenvía desde «Mis pedidos».
     */
    private async releaseSubmittedCart(ctx: RequestContext, orderId: ID) {
        // Revisión de la MR: el pago ya quedó guardado. Si liberar el carrito falla (p. ej. el pedido ya avanzó de
        // estado), no se informa como error del pago; el carrito se cierra con la sincronización de reservas.
        try {
            if (await this.warehouse.allPartsSubmitted(ctx, orderId)) await this.reservations.releaseCart(ctx, orderId);
        } catch (error) {
            Logger.warn(`No se liberó el carrito del pedido ${orderId}: ${error instanceof Error ? error.message : String(error)}`, 'MarketplaceCheckoutResolver');
        }
    }
    /**
     * Plazo vigente del pedido. Con `channelCode`, el de la reserva de ese taller, que debe estar pendiente y vigente
     * (ECOMM-127: un taller pudo extender la suya aunque la de otro venciera). Sin él, el más próximo de las vigentes.
     */
    private async activeReservationDeadline(ctx: RequestContext, id: ID, channelCode?: string) {
        const now = new Date();
        const live = (await this.reservations.forOrder(ctx, id)).filter(r => r.status === 'PENDING' && new Date(r.expiresAt) > now);
        if (!live.length) throw new UserInputError('La reserva no está vigente.');
        if (channelCode) {
            const channelId = await this.reservations.channelIdForCode(ctx, channelCode);
            const mine = live.find(r => 'channelId' in r && channelId !== null && Number(r.channelId) === channelId);
            if (!mine) throw new UserInputError('La reserva de este taller no está vigente.');
            return new Date(mine.expiresAt);
        }
        return new Date(Math.min(...live.map(r => new Date(r.expiresAt).getTime())));
    }
    @Allow(Permission.Owner) @Mutation()
    async reserveMarketplaceCheckout(@Ctx() ctx: RequestContext) {
        await this.wholesale.assertCheckoutAllowed(ctx);
        return this.reservations.enqueue(ctx);
    }
    @Allow(Permission.Owner) @Query()
    activeCustomerPurchaseInProgress(@Ctx() ctx: RequestContext) { return this.purchases.inProgressOrderCode(ctx, ctx.activeUserId); }
    @Allow(Permission.Owner) @Query()
    activeCustomerOrderIndex(@Ctx() ctx: RequestContext) { return this.purchases.orderIndex(ctx); }
    @Allow(Permission.Owner) @Query()
    marketplaceCheckoutJob(@Ctx() ctx: RequestContext, @Args('id') id: string, @Args('wait') wait: boolean) { return this.reservations.status(ctx, id, wait); }
}
@Resolver()
export class MarketplaceAdminResolver {
    constructor(private files: MarketplaceFileService, private paypal: SellerPayPalService, private reservations: ReservationService, private warehouse: WarehouseService) {}
    /** ECOMM-127: el administrador o despachador del taller extiende el plazo de pago acordado con el comprador. */
    @Allow('ManageWarehouseDispatch' as Permission) @Mutation()
    async extendWarehouseReservation(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string, @Args('hours') hours: number, @Args('reason') reason: string) {
        await this.warehouse.assertDispatchOrder(ctx, orderId);
        return this.reservations.extend(ctx, orderId, hours, reason);
    }
    /** ECOMM-154: +10 min, +30 min o +1 h desde el contador del despacho. */
    @Allow('ManageWarehouseDispatch' as Permission) @Mutation()
    async addWarehouseReservationTime(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string, @Args('minutes') minutes: number) {
        await this.warehouse.assertDispatchOrder(ctx, orderId);
        return this.reservations.addTime(ctx, orderId, minutes);
    }
    @Allow(Permission.UpdateSeller) @Query()
    currentSellerPayPal(@Ctx() ctx: RequestContext) { return this.paypal.status(ctx); }
    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    setCurrentSellerPayPal(@Ctx() ctx: RequestContext, @Args('input') input: { clientId: string; clientSecret: string; environment: string }) { return this.paypal.save(ctx, input); }
    @Allow(Permission.UpdateSeller) @Transaction() @Mutation()
    removeCurrentSellerPayPal(@Ctx() ctx: RequestContext) { return this.paypal.remove(ctx); }
    @Allow(Permission.ReadCatalog) @Mutation()
    generateMarketplaceLabels(@Ctx() ctx: RequestContext, @Args('input') input: any) { return this.files.labels(ctx, input); }
    @Allow(Permission.ReadCatalog) @Transaction() @Mutation()
    confirmMarketplaceLabels(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.files.confirmLabels(ctx, id); }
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

@Resolver('SellerPaymentInstruction')
export class SellerPaymentInstructionResolver {
    constructor(private sellerPayPal: SellerPayPalService) {}
    @ResolveField()
    paypal(@Ctx() ctx: RequestContext, @Parent() instruction: { channelId: number }) { return this.sellerPayPal.publicConfig(ctx, instruction.channelId); }
}
