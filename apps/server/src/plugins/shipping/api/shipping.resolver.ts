import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, ID, Order, Permission, RequestContext, Transaction } from '@vendure/core';
import { CommunityShipmentService } from '../services/community-shipment.service';
import { WarehouseNoticeService } from '../services/warehouse-notice.service';
import { MarketplaceShippingService, type CarrierInput, type SettingsInput, type ShippingChoices, type ShippingQuote } from '../services/marketplace-shipping.service';

const present = (quote: ShippingQuote | null) => quote && { ...quote, hasDestination: Boolean(quote.destination) };

@Resolver()
export class AdminShippingResolver {
    constructor(private shipping: MarketplaceShippingService) {}

    @Query() @Allow(Permission.ReadSeller)
    warehouseShipping(@Ctx() ctx: RequestContext) { return this.shipping.overview(ctx); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    saveWarehouseShippingSettings(@Ctx() ctx: RequestContext, @Args('input') input: SettingsInput) { return this.shipping.saveSettings(ctx, input); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    saveShippingCarrier(@Ctx() ctx: RequestContext, @Args('input') input: CarrierInput) { return this.shipping.saveCarrier(ctx, input); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    deleteShippingCarrier(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.shipping.deleteCarrier(ctx, id); }

    // ECOMM-138: el almacén elige qué transportistas ofrece y el costo de su entrega propia; solo el superadministrador
    // edita la lista (lo comprueba el servicio).
    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    setCommunityShipping(@Ctx() ctx: RequestContext, @Args('enabled') enabled: boolean) { return this.shipping.setCommunityShipping(ctx, enabled); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    setShippingCarrierOffered(@Ctx() ctx: RequestContext, @Args('carrierId') carrierId: ID, @Args('offered') offered: boolean) { return this.shipping.setCarrierOffered(ctx, carrierId, offered); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    saveOwnDeliveryRates(@Ctx() ctx: RequestContext, @Args('carrierId') carrierId: ID, @Args('rates') rates: unknown) { return this.shipping.saveOwnDeliveryRates(ctx, carrierId, rates); }

    @Transaction() @Mutation() @Allow(Permission.UpdateSeller)
    saveOwnDeliveryCoverage(@Ctx() ctx: RequestContext, @Args('carrierId') carrierId: ID, @Args('coverage') coverage: unknown) { return this.shipping.saveOwnDeliveryCoverage(ctx, carrierId, coverage); }

    @Query() @Allow(Permission.ReadSeller)
    communityShippingRotation(@Ctx() ctx: RequestContext) { return this.shipping.rotation(ctx); }
}

/** Coordinación de envíos comunitarios y avisos del almacén (ECOMM-118). */
@Resolver()
export class AdminCommunityShipmentResolver {
    constructor(private community: CommunityShipmentService, private notices: WarehouseNoticeService) {}

    @Query() @Allow(Permission.ReadOrder)
    warehouseOrderNotices(@Ctx() ctx: RequestContext, @Args('afterId') afterId?: ID | null) { return this.notices.latest(ctx, afterId); }

    @Query() @Allow(Permission.ReadOrder)
    shippingNotifications(@Ctx() ctx: RequestContext) { return this.community.notifications(ctx); }

    @Query() @Allow(Permission.ReadOrder)
    unreadShippingNotifications(@Ctx() ctx: RequestContext) { return this.community.unreadCount(ctx); }

    @Query() @Allow(Permission.ReadOrder)
    communityShipments(@Ctx() ctx: RequestContext) { return this.community.shipments(ctx); }

    @Query() @Allow(Permission.ReadOrder)
    communityShipment(@Ctx() ctx: RequestContext, @Args('id') id: ID) { return this.community.shipment(ctx, id); }

    @Transaction() @Mutation() @Allow(Permission.ReadOrder)
    markShippingNotificationsRead(@Ctx() ctx: RequestContext, @Args('ids') ids: ID[] | null) { return this.community.markRead(ctx, ids); }

    @Transaction() @Mutation() @Allow(Permission.UpdateOrder)
    sendCommunityShipmentMessage(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('body') body: string) { return this.community.sendMessage(ctx, id, body); }

    @Transaction() @Mutation() @Allow(Permission.UpdateOrder)
    setCommunityShipmentHandover(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('handedOver') handedOver: boolean) { return this.community.setHandover(ctx, id, handedOver); }

    @Transaction() @Mutation() @Allow(Permission.UpdateOrder)
    markCommunityShipmentShipped(@Ctx() ctx: RequestContext, @Args('id') id: ID, @Args('trackingCode') trackingCode: string) { return this.community.markShipped(ctx, id, trackingCode); }
}

@Resolver()
export class ShopShippingResolver {
    constructor(private shipping: MarketplaceShippingService) {}

    @Query() @Allow(Permission.Owner)
    async marketplaceShippingOptions(@Ctx() ctx: RequestContext) { return present(await this.shipping.activeQuote(ctx)); }

    @Transaction() @Mutation() @Allow(Permission.Owner)
    async setMarketplaceShipping(@Ctx() ctx: RequestContext, @Args('input') input: ShippingChoices) { return present(await this.shipping.choose(ctx, input)); }
}

/** ECOMM-140: transportista y costo de cada taller en el detalle del pedido («Mis pedidos»). */
@Resolver('Order')
export class ShopOrderShippingResolver {
    constructor(private shipping: MarketplaceShippingService) {}

    @ResolveField()
    marketplaceShippingDetails(@Ctx() ctx: RequestContext, @Parent() order: Order) { return this.shipping.orderDetails(ctx, order); }
}

/** ECOMM-160: taller de turno del envío comunitario y WhatsApp del taller que hace la entrega propia. */
@Resolver('MarketplaceCommunityShipping')
export class ShopCommunityTurnResolver {
    constructor(private community: CommunityShipmentService) {}

    @ResolveField()
    turn(@Ctx() ctx: RequestContext) { return this.community.upcomingTurn(ctx); }
}

@Resolver('MarketplaceShippingOption')
export class ShopShippingOptionResolver {
    constructor(private community: CommunityShipmentService) {}

    @ResolveField()
    async consolidatorWhatsapp(@Ctx() ctx: RequestContext, @Parent() option: { consolidatorChannelId?: string | null }) {
        if (!option.consolidatorChannelId) return null;
        return (await this.community.contacts(ctx, [option.consolidatorChannelId])).get(String(option.consolidatorChannelId))?.whatsapp ?? null;
    }
}
