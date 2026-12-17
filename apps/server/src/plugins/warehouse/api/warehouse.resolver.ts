import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import { WarehouseService, type DispatchDetailsInput } from '../services/warehouse.service';
import { CommunityDispatchService } from '../services/community-dispatch.service';

// Capa de defensa en profundidad: WarehouseService.actor() sigue siendo la autoridad (rol y canal).
// Cada constante refleja los roles que ese servicio acepta para la misma operación.
const DISPATCH = 'ManageWarehouseDispatch' as Permission; // ADMINISTRADOR, DESPACHADOR
const ANY_STAFF = Permission.ReadOrder; // ADMINISTRADOR, BODEGUERO, DESPACHADOR
const ADMIN_OR_STOCK = Permission.ReadProduct; // ADMINISTRADOR, BODEGUERO
const ADMIN_ONLY = Permission.UpdateSeller; // ADMINISTRADOR
const ADMIN_OR_DISPATCH = DISPATCH;

@Resolver()
export class WarehouseResolver {
    constructor(private warehouse: WarehouseService, private communityDispatch: CommunityDispatchService) {}

    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehouseDispatchOrders(@Ctx() ctx: RequestContext) { return this.warehouse.dispatchOrders(ctx); }

    @Allow(ANY_STAFF)
    @Query()
    warehousePendingWork(@Ctx() ctx: RequestContext) { return this.warehouse.pendingWork(ctx); }

    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehousePendingProofCount(@Ctx() ctx: RequestContext) { return this.warehouse.pendingProofCount(ctx); }

    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehousePaymentProof(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string) { return this.warehouse.paymentProof(ctx, orderId); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    saveWarehousePaymentProof(@Ctx() ctx: RequestContext, @Args() input: { orderId: string; reference: string; institution: string; amount: number; file: string }) { return this.warehouse.saveProof(ctx, input); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    reviewWarehousePayment(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string, @Args('approve') approve: boolean, @Args('reason') reason?: string, @Args('keepReservation') keepReservation?: boolean | null) { return this.warehouse.reviewPayment(ctx, orderId, approve, reason, Boolean(keepReservation)); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    dispatchWarehouseOrder(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string, @Args('carrier') carrier: string, @Args('trackingCode') trackingCode: string, @Args('details') details?: DispatchDetailsInput | null) { return this.warehouse.dispatch(ctx, orderId, carrier, trackingCode, details ?? {}); }

    // ECOMM-141: documentos del despacho y envío al comprador.
    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehouseDispatchDetails(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string) { return this.warehouse.dispatchDetails(ctx, orderId); }

    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehouseDispatchDocument(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.warehouse.dispatchDocument(ctx, id); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    addWarehouseDispatchDocument(@Ctx() ctx: RequestContext, @Args() input: { orderId: string; kind: string; fileName: string; file: string }) { return this.warehouse.addDispatchDocument(ctx, input); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    removeWarehouseDispatchDocument(@Ctx() ctx: RequestContext, @Args('id') id: string) { return this.warehouse.removeDispatchDocument(ctx, id); }

    // ECOMM-190: envío comunitario. Cada taller entrega al almacén de turno; el almacén de turno despacha el envío.
    @Allow(ADMIN_OR_DISPATCH)
    @Query()
    warehouseCommunityDispatch(@Ctx() ctx: RequestContext) { return this.communityDispatch.board(ctx); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    handOverWarehouseCommunityOrder(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string, @Args('handedOver') handedOver: boolean) { return this.communityDispatch.handOver(ctx, orderId, handedOver); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    addWarehouseCommunityDocument(@Ctx() ctx: RequestContext, @Args() input: { shipmentId: string; kind: string; fileName: string; file: string }) { return this.communityDispatch.addDocument(ctx, input); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    dispatchWarehouseCommunityShipment(@Ctx() ctx: RequestContext, @Args('shipmentId') shipmentId: string, @Args('trackingCode') trackingCode: string, @Args('sendToCustomer') sendToCustomer?: boolean | null) { return this.communityDispatch.dispatch(ctx, shipmentId, trackingCode, sendToCustomer !== false); }

    @Allow(ADMIN_OR_DISPATCH)
    @Transaction()
    @Mutation()
    sendWarehouseDispatchDocuments(@Ctx() ctx: RequestContext, @Args('orderId') orderId: string) { return this.warehouse.sendDispatchDocuments(ctx, orderId); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseShelves(@Ctx() ctx: RequestContext) { return this.warehouse.shelves(ctx); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseInventory(@Ctx() ctx: RequestContext, @Args('search') search?: string) { return this.warehouse.inventory(ctx, search); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseScanLookup(@Ctx() ctx: RequestContext, @Args('code') code: string) { return this.warehouse.scanLookup(ctx, code); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseUnlocatedStock(@Ctx() ctx: RequestContext) { return this.warehouse.unlocated(ctx); }

    @Allow(ANY_STAFF)
    @Query()
    warehousePickOrders(@Ctx() ctx: RequestContext) { return this.warehouse.orders(ctx); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseKardex(@Ctx() ctx: RequestContext, @Args('filter') filter?: Record<string, unknown>) { return this.warehouse.kardex(ctx, filter || {}); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseKardexActors(@Ctx() ctx: RequestContext) { return this.warehouse.kardexActors(ctx); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    createWarehouseShelf(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; description?: string; sourceLocationId?: string; levels?: number | null; columnsPerLevel?: number[] | null }) { return this.warehouse.createShelf(ctx, input); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    updateWarehouseShelf(@Ctx() ctx: RequestContext, @Args('input') input: { id: string; description?: string | null; levels: number; columnsPerLevel?: number[] | null }) { return this.warehouse.updateShelf(ctx, input); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseShelfMap(@Ctx() ctx: RequestContext) { return this.warehouse.shelfMap(ctx); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseShelfProducts(@Ctx() ctx: RequestContext, @Args('shelfId') shelfId: string) { return this.warehouse.shelfProducts(ctx, shelfId); }

    @Allow(ANY_STAFF)
    @Query()
    warehousePairs(@Ctx() ctx: RequestContext, @Args('filter') filter?: { shelfId?: string | null; level?: number | null; column?: number | null; state?: string | null; search?: string | null; skip?: number | null; take?: number | null }) { return this.warehouse.pairList(ctx, filter ?? {}); }

    @Allow(ANY_STAFF)
    @Query()
    warehouseRelocationTasks(@Ctx() ctx: RequestContext) { return this.warehouse.relocationTasks(ctx); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    receiveWarehouseStock(@Ctx() ctx: RequestContext, @Args('input') input: { variantId: string; quantity: number; reason?: string; requestKey?: string | null; orderKey?: string | null }) { return this.warehouse.receive(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    serializeWarehouseStock(@Ctx() ctx: RequestContext, @Args('input') input: { variantId: string; shelfId: string; quantity: number; requestKey?: string | null }) { return this.warehouse.serialize(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    placeWarehousePair(@Ctx() ctx: RequestContext, @Args('input') input: { code: string; shelf: string; level?: number | null; column?: number | null }) { return this.warehouse.placePair(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseSerializationPending(@Ctx() ctx: RequestContext) { return this.warehouse.pendingSerialization(ctx); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseReceivedVariants(@Ctx() ctx: RequestContext, @Args('productId') productId: string) { return this.warehouse.receivedVariants(ctx, productId); }

    @Allow(ADMIN_OR_STOCK)
    @Query()
    warehouseReceipts(@Ctx() ctx: RequestContext, @Args('take') take?: number | null) { return this.warehouse.receipts(ctx, take ?? undefined); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    placeWarehouseStock(@Ctx() ctx: RequestContext, @Args('input') input: { variantId: string; sourceLocationId: string; shelfId: string; quantity: number }) { return this.warehouse.place(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    moveWarehouseStock(@Ctx() ctx: RequestContext, @Args('input') input: { variantId: string; fromShelfId: string; toShelfId: string; quantity: number; reason: string }) { return this.warehouse.move(ctx, input); }

    @Allow(ADMIN_ONLY)
    @Transaction()
    @Mutation()
    adjustWarehouseStock(@Ctx() ctx: RequestContext, @Args('input') input: { variantId: string; shelfId: string; quantity: number; reason?: string; reasonCode?: string }) { return this.warehouse.adjust(ctx, input); }

    @Allow(ADMIN_OR_STOCK)
    @Transaction()
    @Mutation()
    scanWarehousePair(@Ctx() ctx: RequestContext, @Args('input') input: { orderLineId: string; shelfId?: string | null; code: string }) { return this.warehouse.scan(ctx, input); }
}
