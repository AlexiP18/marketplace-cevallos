import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { MAX_MOVE_BOXES, moveReasonText } from '../move-reasons';
import { positionCode } from '../shelf-layout';
import { WarehousePair } from '../entities/warehouse-pair.entity';
import { WarehousePairService } from './warehouse-pair.service';
import { WarehouseProductInfoService } from './warehouse-product-info.service';
import { WarehouseService } from './warehouse.service';

export type MoveBoxesInput = { fromShelfId: ID; toShelfId: ID; level?: number | null; column?: number | null; codes: string[]; reasonCode: string; otherReason?: string | null };

/**
 * ECOMM-216: traslado de cajas con QR entre dos lugares de las perchas, varias a la vez. El origen y el destino se eligen
 * en el dibujo; cada caja conserva su QR y queda registrada en la posición nueva. Es una sola transacción: si una caja ya
 * no está en el origen, no se mueve ninguna.
 */
@Injectable()
export class WarehouseMoveService {
    constructor(
        private connection: TransactionalConnection,
        private warehouse: WarehouseService,
        private pairs: WarehousePairService,
        private info: WarehouseProductInfoService,
    ) {}

    /**
     * Cajas de una percha que se pueden trasladar, por variante y posición, con sus QR del más antiguo al más nuevo. No
     * incluye las alistadas. `free` son los pares sin reserva de la variante en la percha: el tope para llevarlos a otra.
     */
    async movable(ctx: RequestContext, shelfId: ID) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const shelf = await this.warehouse.shelf(ctx, scope, shelfId, false);
        const rows: Array<{ variantId: number; sku: string; level: number | null; column: number | null; codes: string[]; free: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT v.id AS "variantId", v.sku, p."shelfLevel" AS level, p."shelfColumn" AS "column", array_agg(c.code ORDER BY p.id) AS codes,
                    GREATEST(0, COALESCE(max(l."stockOnHand" - l."stockAllocated"), 0))::int AS free
               FROM warehouse_pair p
               JOIN label_code c ON c.id = p."labelCodeId"
               JOIN product_variant v ON v.id = p."productVariantId"
               LEFT JOIN stock_level l ON l."productVariantId" = v.id AND l."stockLocationId" = p."stockLocationId"
              WHERE p."channelId" = $1 AND p."stockLocationId" = $2 AND p.state = 'EN_PERCHA'
              GROUP BY 1, 2, 3, 4 ORDER BY v.sku`, [Number(scope.channel.id), Number(shelf.stockLocation.id)]);
        return this.info.attach(ctx, rows.map(row => ({
            variantId: String(row.variantId), sku: row.sku, level: row.level == null ? null : Number(row.level), column: row.column == null ? null : Number(row.column), codes: row.codes, free: Number(row.free),
        })));
    }

    async move(ctx: RequestContext, input: MoveBoxesInput) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const from = await this.warehouse.shelf(ctx, scope, input.fromShelfId, false);
        const to = await this.warehouse.shelf(ctx, scope, input.toShelfId);
        const position = this.warehouse.position(to, input.level, input.column);
        const reason = this.reason(input);
        const codes = [...new Set(input.codes ?? [])];
        if (!codes.length) throw new UserInputError('Elige cuántas cajas trasladas.');
        if (codes.length > MAX_MOVE_BOXES) throw new UserInputError(`Traslada hasta ${MAX_MOVE_BOXES} cajas por vez.`);

        // Primero los pares y después el stock, en el mismo orden que al ubicar una caja escaneada.
        const pairs = await this.pairs.lockByCodes(ctx, codes);
        const gone = codes.length - pairs.filter(pair => pair.state === 'EN_PERCHA' && pair.stockLocationId === Number(from.stockLocation.id)).length;
        if (gone) throw new UserInputError(`${gone === 1 ? '1 caja ya no está' : `${gone} cajas ya no están`} en ${from.code}: se movió o se alistó para un pedido. No se trasladó ninguna; revisa las cantidades y vuelve a intentarlo.`);
        const sameShelf = String(from.id) === String(to.id);
        const place = `${to.code} ${positionCode(position)}`;
        if (sameShelf && pairs.some(pair => pair.shelfLevel === position.level && pair.shelfColumn === position.column)) throw new UserInputError('Elige un lugar de destino diferente al de origen.');

        const movements = new Map<number, number | null>();
        if (!sameShelf) {
            const quantities = new Map<number, number>();
            for (const pair of pairs) quantities.set(pair.productVariantId, (quantities.get(pair.productVariantId) ?? 0) + 1);
            await this.warehouse.lockStock(ctx, [...quantities.keys()].flatMap(variantId => [[variantId, from.stockLocation.id], [variantId, to.stockLocation.id]] as Array<[ID, ID]>));
            for (const [variantId, quantity] of [...quantities].sort((a, b) => a[0] - b[0])) {
                const moved = await this.warehouse.transfer(ctx, variantId, from.stockLocation, to, quantity, reason, true);
                movements.set(variantId, moved.incomingMovementId == null ? null : Number(moved.incomingMovementId));
            }
        }
        const actorUserId = Number(ctx.activeUserId);
        for (const pair of pairs) {
            const before = [from.code, positionCode({ level: pair.shelfLevel, column: pair.shelfColumn })].filter(Boolean).join(' ');
            await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: Number(to.stockLocation.id), position, relocationPending: false }, {
                type: !sameShelf ? 'TRASLADADO' : pair.relocationPendingAt ? 'REUBICADO' : 'POSICION', actorUserId, note: `${before} → ${place}. ${reason}`, stockMovementId: movements.get(pair.productVariantId) ?? null,
            });
        }
        return { boxes: pairs.length, shelfCode: to.code, position: positionCode(position) };
    }

    private reason(input: MoveBoxesInput) {
        try { return moveReasonText(input.reasonCode, input.otherReason); } catch (error) { throw new UserInputError((error as Error).message); }
    }
}
