import { ID, MultiChannelStockLocationStrategy, OrderLine, RequestContext, StockLevel, StockLocation } from '@vendure/core';
import { WarehouseShelf } from './entities/warehouse-shelf.entity';

export function shelfLocations(locations: StockLocation[], shelfIds: Set<string>) {
    return locations.filter(location => shelfIds.has(String(location.id)));
}

/** Saldo de la línea en cada ubicación, en el orden de su primera asignación. */
export type LineBalance = { location: number; quantity: number };

/**
 * ECOMM-188: reparte una cantidad entre los saldos netos de la línea. Vendure parte de las asignaciones originales y no
 * descuenta lo ya liberado: tras cancelar 1 de 3 pares repartidos 2 + 1, cancelar el resto liberaba 2 otra vez de la
 * primera percha (saldo reservado -1) y dejaba 1 par retenido en la segunda.
 */
export function takeFromBalances(balances: LineBalance[], quantity: number) {
    let remaining = quantity;
    const taken: LineBalance[] = [];
    for (const balance of balances) {
        if (remaining <= 0) break;
        const count = Math.min(balance.quantity, remaining);
        if (count > 0) taken.push({ location: balance.location, quantity: count });
        remaining -= count;
    }
    return taken;
}

export class WarehouseStockLocationStrategy extends MultiChannelStockLocationStrategy {
    /** Consulta de perchas en curso por petición: la comparten las lecturas simultáneas y no se conserva al terminar (ECOMM-182). */
    private shelfQueries = new WeakMap<RequestContext, Promise<Set<string>>>();
    private activeShelfLocations(ctx: RequestContext) {
        let query = this.shelfQueries.get(ctx);
        if (!query) {
            query = this.connection.getRepository(ctx, WarehouseShelf).find({
                where: { active: true, ...(ctx.channel.code === '__default_channel__' ? {} : { channel: { id: ctx.channelId } }) }, relations: ['stockLocation'],
            }).then(shelves => new Set(shelves.map(shelf => String(shelf.stockLocation.id)))).finally(() => this.shelfQueries.delete(ctx));
            this.shelfQueries.set(ctx, query);
        }
        return query;
    }
    async getAvailableStock(ctx: RequestContext, variantId: ID, levels: StockLevel[]) {
        const ids = await this.activeShelfLocations(ctx);
        return super.getAvailableStock(ctx, variantId, levels.filter(level => ids.has(String(level.stockLocationId))));
    }
    async forAllocation(ctx: RequestContext, stockLocations: StockLocation[], line: OrderLine, quantity: number) {
        const channelId = line.sellerChannelId || ctx.channelId;
        const shelves = await this.connection.getRepository(ctx, WarehouseShelf).find({
            where: { channel: { id: channelId }, active: true }, relations: ['stockLocation'],
        });
        const located = shelfLocations(stockLocations, new Set(shelves.map(shelf => String(shelf.stockLocation.id))));
        const allocation = await super.forAllocation(ctx, located, line, quantity);
        let remaining = quantity;
        return allocation.flatMap(item => {
            const count = Math.min(item.quantity, remaining);
            remaining -= count;
            return count > 0 ? [{ location: item.location, quantity: count }] : [];
        });
    }

    /** Pares de la línea aún reservados en cada ubicación: asignado menos liberado y vendido. */
    async forRelease(ctx: RequestContext, stockLocations: StockLocation[], line: OrderLine, quantity: number) {
        return this.fromBalances(ctx, stockLocations, line, quantity, 'held');
    }
    /** La venta convierte pares reservados en vendidos: sale del mismo saldo reservado que la liberación. */
    async forSale(ctx: RequestContext, stockLocations: StockLocation[], line: OrderLine, quantity: number) {
        return this.fromBalances(ctx, stockLocations, line, quantity, 'held');
    }
    /** Una cancelación devuelve pares vendidos: vuelven a la ubicación de la que salieron y no se cancelaron antes. */
    async forCancellation(ctx: RequestContext, stockLocations: StockLocation[], line: OrderLine, quantity: number) {
        return this.fromBalances(ctx, stockLocations, line, quantity, 'sold');
    }

    private async fromBalances(ctx: RequestContext, stockLocations: StockLocation[], line: OrderLine, quantity: number, kind: 'held' | 'sold') {
        const net = kind === 'held'
            // Vendure guarda las ventas en negativo: abs() las cuenta igual con cualquier signo.
            ? `CASE type WHEN 'ALLOCATION' THEN quantity WHEN 'RELEASE' THEN -quantity WHEN 'SALE' THEN -abs(quantity) ELSE 0 END`
            : `CASE type WHEN 'SALE' THEN abs(quantity) WHEN 'CANCELLATION' THEN -quantity ELSE 0 END`;
        const rows: Array<{ location: number; quantity: number }> = await this.connection.getRepository(ctx, StockLevel).query(
            `SELECT "stockLocationId" AS location, sum(${net})::int AS quantity FROM stock_movement WHERE "orderLineId" = $1
              GROUP BY "stockLocationId" HAVING sum(${net}) > 0 ORDER BY min(id)`, [line.id]);
        return takeFromBalances(rows.map(row => ({ location: Number(row.location), quantity: Number(row.quantity) })), quantity).map(item => {
            const location = stockLocations.find(candidate => String(candidate.id) === String(item.location));
            if (!location) throw new Error(`La ubicación ${item.location} de la línea ${line.id} no está disponible para mover su stock.`);
            return { location, quantity: item.quantity };
        });
    }
}
