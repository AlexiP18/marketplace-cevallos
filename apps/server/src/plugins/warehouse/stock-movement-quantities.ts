import {
    Cancellation, ID, idsAreEqual, OrderLine, ProductVariant, Release, RequestContext, Sale, StockMovementEvent, StockMovementService,
} from '@vendure/core';
import { In } from 'typeorm';

type LineInput = { orderLineId: ID; quantity: number };
type Located = { location: { id: ID }; quantity: number };
/** Miembros privados de StockMovementService que usan sus propios métodos. */
type Internals = {
    connection: any; globalSettingsService: any; stockLevelService: any; eventBus: any; stockLocationService: any;
    trackInventoryForVariant(variant: ProductVariant, globalTrackInventory: boolean): boolean;
};

/**
 * ECOMM-188: en Vendure 3.7.3, cuando una línea se reparte entre varias perchas, la liberación, la venta y la
 * cancelación actualizan `stock_level` con la cantidad de cada percha, pero guardan en cada asiento de `stock_movement`
 * la cantidad completa de la línea. Un pedido de 3 pares repartido 2 + 1 dejaba dos asientos de 3 y el kardex dejaba de
 * cuadrar con los saldos. Estos métodos son los de Vendure 3.7.3 con una sola diferencia: cada asiento lleva la
 * cantidad de su percha. `test/partial-cancellation-ecomm188.test.cjs` avisa si Vendure corrige el error y esto sobra.
 */
export function useLocationQuantitiesInStockMovements() {
    const service = StockMovementService.prototype as unknown as Record<string, unknown>;
    if (service.__locationQuantities) return;
    service.__locationQuantities = true;

    service.createReleasesForOrderLines = async function (this: Internals, ctx: RequestContext, lineInputs: LineInput[]) {
        const releases: Release[] = [];
        const orderLines: OrderLine[] = await this.connection.getRepository(ctx, OrderLine).find({
            where: { id: In(lineInputs.map(l => l.orderLineId)) }, relations: ['productVariant'],
        });
        const globalTrackInventory = (await this.globalSettingsService.getSettings(ctx)).trackInventory;
        for (const orderLine of orderLines) {
            const lineInput = lineInputs.find(l => idsAreEqual(l.orderLineId, orderLine.id));
            if (!lineInput) continue;
            const locations: Located[] = await this.stockLocationService.getReleaseLocations(ctx, orderLine, lineInput.quantity);
            for (const located of locations) {
                releases.push(new Release({ productVariant: orderLine.productVariant, quantity: located.quantity, orderLine, stockLocation: located.location as never }));
                if (this.trackInventoryForVariant(orderLine.productVariant, globalTrackInventory)) {
                    await this.stockLevelService.updateStockAllocatedForLocation(ctx, orderLine.productVariantId, located.location.id, -located.quantity);
                }
            }
        }
        const saved: Release[] = await this.connection.getRepository(ctx, Release).save(releases);
        if (saved.length) await this.eventBus.publish(new StockMovementEvent(ctx, saved));
        return saved;
    };

    service.createSalesForOrder = async function (this: Internals, ctx: RequestContext, lines: LineInput[]) {
        const sales: Sale[] = [];
        const globalTrackInventory = (await this.globalSettingsService.getSettings(ctx)).trackInventory;
        const orderLines: OrderLine[] = await this.connection.getRepository(ctx, OrderLine).find({ where: { id: In(lines.map(line => line.orderLineId)) } });
        for (const lineRow of lines) {
            const orderLine = orderLines.find(line => idsAreEqual(line.id, lineRow.orderLineId));
            if (!orderLine) continue;
            const productVariant: ProductVariant = await this.connection.getEntityOrThrow(ctx, ProductVariant, orderLine.productVariantId, { includeSoftDeleted: true });
            const locations: Located[] = await this.stockLocationService.getSaleLocations(ctx, orderLine, lineRow.quantity);
            for (const located of locations) {
                sales.push(new Sale({ productVariant, quantity: located.quantity * -1, orderLine, stockLocation: located.location as never }));
                if (this.trackInventoryForVariant(productVariant, globalTrackInventory)) {
                    await this.stockLevelService.updateStockAllocatedForLocation(ctx, orderLine.productVariantId, located.location.id, -located.quantity);
                    await this.stockLevelService.updateStockOnHandForLocation(ctx, orderLine.productVariantId, located.location.id, -located.quantity);
                }
            }
        }
        const saved: Sale[] = await this.connection.getRepository(ctx, Sale).save(sales);
        if (saved.length) await this.eventBus.publish(new StockMovementEvent(ctx, saved));
        return saved;
    };

    service.createCancellationsForOrderLines = async function (this: Internals, ctx: RequestContext, lineInputs: LineInput[]) {
        const orderLines: OrderLine[] = await this.connection.getRepository(ctx, OrderLine).find({
            where: { id: In(lineInputs.map(l => l.orderLineId)) }, relations: ['productVariant'],
        });
        const cancellations: Cancellation[] = [];
        const globalTrackInventory = (await this.globalSettingsService.getSettings(ctx)).trackInventory;
        for (const orderLine of orderLines) {
            const lineInput = lineInputs.find(l => idsAreEqual(l.orderLineId, orderLine.id));
            if (!lineInput) continue;
            const locations: Located[] = await this.stockLocationService.getCancellationLocations(ctx, orderLine, lineInput.quantity);
            for (const located of locations) {
                cancellations.push(new Cancellation({ productVariant: orderLine.productVariant, quantity: located.quantity, orderLine, stockLocation: located.location as never }));
                if (this.trackInventoryForVariant(orderLine.productVariant, globalTrackInventory)) {
                    await this.stockLevelService.updateStockOnHandForLocation(ctx, orderLine.productVariantId, located.location.id, located.quantity);
                }
            }
        }
        const saved: Cancellation[] = await this.connection.getRepository(ctx, Cancellation).save(cancellations);
        if (saved.length) await this.eventBus.publish(new StockMovementEvent(ctx, saved));
        return saved;
    };
}
