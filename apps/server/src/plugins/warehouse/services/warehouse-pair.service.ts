import { Injectable } from '@nestjs/common';
import { FulfillmentLine, ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { LabelCodeService } from '../../labeling/services/label-code.service';
import { WarehousePair, type PairState } from '../entities/warehouse-pair.entity';
import { WarehousePairEvent } from '../entities/warehouse-pair-event.entity';
import { WarehousePickScan } from '../entities/warehouse-pick-scan.entity';
import { WarehouseReceipt } from '../entities/warehouse-receipt.entity';
import { PAIR_STATE_LABEL, canTransition } from '../pair-states';

/** Cuántos códigos se emiten por consulta: una fila usa 6 parámetros y PostgreSQL admite 65535 por sentencia. */
const LABEL_CHUNK = 2000;

type Next = { state: PairState; stockLocationId?: number | null; orderLineId?: number | null };
type EventInput = { type: string; actorUserId: number; note?: string; requestKey?: string | null; stockMovementId?: number | null };

/**
 * ECOMM-200: pares serializados, sus ingresos y su historial inmutable. Solo lleva el estado de los pares: el stock de
 * Vendure lo mueve `WarehouseService` en la misma transacción y le pasa aquí el asiento del kardex que corresponde.
 */
@Injectable()
export class WarehousePairService {
    constructor(private connection: TransactionalConnection, private labelCodes: LabelCodeService) {}

    findReceipt(ctx: RequestContext, key: string) {
        return this.connection.getRepository(ctx, WarehouseReceipt).findOne({ where: { channelId: Number(ctx.channelId), idempotencyKey: key } });
    }

    /**
     * Crea un ingreso con un par por unidad y un QR único para cada uno, todo ya escaneable: la etiqueta se imprime
     * después y se puede imprimir de nuevo con los mismos códigos. Los eventos RECIBIDO o SERIALIZADO enlazan el asiento
     * del kardex del ingreso, si lo hubo.
     */
    async createReceipt(ctx: RequestContext, input: { variantId: ID; quantity: number; key: string; kind: WarehouseReceipt['kind']; locationId: ID; state: PairState; actorUserId: number; reason: string; stockMovementId?: ID | null }) {
        const channelId = Number(ctx.channelId);
        const variantId = Number(input.variantId);
        const receipt = await this.connection.getRepository(ctx, WarehouseReceipt).save(new WarehouseReceipt({
            channelId, idempotencyKey: input.key, kind: input.kind, productVariantId: variantId, quantity: input.quantity, labelBatchId: randomUUID(),
            stockLocationId: Number(input.locationId), actorUserId: input.actorUserId, reason: input.reason,
        }));
        for (let from = 0; from < input.quantity; from += LABEL_CHUNK) {
            await this.labelCodes.issueMany(ctx, variantId, receipt.labelBatchId, from, Math.min(LABEL_CHUNK, input.quantity - from), true);
        }
        const query = this.connection.getRepository(ctx, WarehousePair);
        await query.query(
            `INSERT INTO warehouse_pair ("channelId", "productVariantId", "labelCodeId", "receiptId", "state", "stockLocationId")
             SELECT $1, $2, id, $3, $4, $5 FROM label_code WHERE "batchId" = $6 AND "channelId" = $1 ORDER BY "pairIndex"`,
            [channelId, variantId, receipt.id, input.state, Number(input.locationId), receipt.labelBatchId]);
        await query.query(
            `INSERT INTO warehouse_pair_event ("channelId", "labelCodeId", "pairId", "type", "toState", "stockLocationId", "actorUserId", "stockMovementId", "note")
             SELECT $1, p."labelCodeId", p.id, $2, p.state, p."stockLocationId", $3, $4, $5 FROM warehouse_pair p WHERE p."receiptId" = $6 ORDER BY p.id`,
            [channelId, input.kind === 'INGRESO' ? 'RECIBIDO' : 'SERIALIZADO', input.actorUserId, input.stockMovementId == null ? null : Number(input.stockMovementId), input.reason.slice(0, 500), receipt.id]);
        return receipt;
    }

    /** Par de un QR, bloqueado hasta el fin de la transacción. `null` si el código aún no tiene par (stock anterior). */
    lock(ctx: RequestContext, labelCodeId: ID) {
        return this.connection.getRepository(ctx, WarehousePair).findOne({ where: { labelCodeId: Number(labelCodeId), channelId: Number(ctx.channelId) }, lock: { mode: 'pessimistic_write' } });
    }

    /** Lectura sin bloqueo para consultar el estado y la ubicación de un QR. */
    find(ctx: RequestContext, labelCodeId: ID) {
        return this.connection.getRepository(ctx, WarehousePair).findOne({ where: { labelCodeId: Number(labelCodeId), channelId: Number(ctx.channelId) } });
    }

    /** Cambia el estado o la ubicación del par y deja el evento. Rechaza las transiciones que la máquina de estados no permite. */
    async transition(ctx: RequestContext, pair: WarehousePair, next: Next, event: EventInput) {
        if (!canTransition(pair.state, next.state)) throw new UserInputError(`Un par ${PAIR_STATE_LABEL[pair.state]} no puede pasar a ${PAIR_STATE_LABEL[next.state]}.`);
        const from = pair.state;
        pair.state = next.state;
        if (next.stockLocationId !== undefined) pair.stockLocationId = next.stockLocationId;
        if (next.orderLineId !== undefined) pair.orderLineId = next.orderLineId;
        await this.connection.getRepository(ctx, WarehousePair).save(pair);
        await this.writeEvent(ctx, { labelCodeId: pair.labelCodeId, pairId: Number(pair.id), fromState: from, toState: next.state, stockLocationId: pair.stockLocationId, orderLineId: pair.orderLineId }, event);
    }

    private writeEvent(ctx: RequestContext, data: Partial<WarehousePairEvent>, event: EventInput) {
        return this.connection.getRepository(ctx, WarehousePairEvent).insert(new WarehousePairEvent({
            channelId: Number(ctx.channelId), ...data, type: event.type, actorUserId: event.actorUserId, requestKey: event.requestKey ?? null,
            stockMovementId: event.stockMovementId ?? null, note: (event.note ?? '').slice(0, 500),
        }));
    }

    /** Pares que siguen en el almacén en una ubicación: respaldan el stock físico de esa ubicación en Vendure. */
    async activeCount(ctx: RequestContext, variantId: ID, locationId: ID) {
        const [row] = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT count(*)::int AS count FROM warehouse_pair WHERE "productVariantId" = $1 AND "stockLocationId" = $2 AND state <> 'DESPACHADO'`, [Number(variantId), Number(locationId)]);
        return Number(row?.count ?? 0);
    }

    /**
     * Libera los pares de un pedido cancelado: borra sus escaneos de alistamiento para que el QR pueda validar otro pedido
     * y devuelve cada par alistado a la percha. Las líneas con un despacho vigente no se tocan. Devuelve los escaneos liberados.
     */
    async releaseOrder(ctx: RequestContext, orderId: ID) {
        const scans = await this.connection.getRepository(ctx, WarehousePickScan).find({ where: { orderId: Number(orderId) } });
        if (!scans.length) return 0;
        const lineIds = [...new Set(scans.map(scan => scan.orderLineId))];
        const shipped: Array<{ lineId: number }> = await this.connection.getRepository(ctx, FulfillmentLine).createQueryBuilder('line')
            .innerJoin('line.fulfillment', 'fulfillment', 'fulfillment.state <> :cancelled', { cancelled: 'Cancelled' })
            .where('line.orderLineId IN (:...lineIds)', { lineIds }).select('DISTINCT line.orderLineId', 'lineId').getRawMany();
        const keep = new Set(shipped.map(row => Number(row.lineId)));
        const actorUserId = Number(ctx.activeUserId || 0);
        let released = 0;
        for (const scan of scans.filter(item => !keep.has(item.orderLineId))) {
            const pair = scan.labelCodeId == null ? null : await this.lock(ctx, scan.labelCodeId);
            await this.connection.getRepository(ctx, WarehousePickScan).delete({ id: scan.id });
            released++;
            if (pair?.state === 'ALISTADO') await this.transition(ctx, pair, { state: 'EN_PERCHA', orderLineId: null }, { type: 'LIBERADO', actorUserId, note: 'Pedido cancelado' });
            else if (scan.labelCodeId != null) await this.writeEvent(ctx, { labelCodeId: scan.labelCodeId, pairId: pair ? Number(pair.id) : null, orderLineId: scan.orderLineId, stockLocationId: scan.stockLocationId }, { type: 'LIBERADO', actorUserId, note: 'Pedido cancelado' });
        }
        return released;
    }

    /** Un despacho enviado saca del almacén los pares alistados de sus líneas (tantos como la cantidad despachada). */
    async dispatchLines(ctx: RequestContext, lines: Array<{ orderLineId: ID; quantity: number }>) {
        const actorUserId = Number(ctx.activeUserId || 0);
        for (const line of lines) {
            const pairs = await this.connection.getRepository(ctx, WarehousePair).find({ where: { orderLineId: Number(line.orderLineId), state: 'ALISTADO' }, order: { id: 'ASC' }, take: line.quantity, lock: { mode: 'pessimistic_write' } });
            for (const pair of pairs) await this.transition(ctx, pair, { state: 'DESPACHADO', stockLocationId: null }, { type: 'DESPACHADO', actorUserId, note: 'Despacho enviado' });
        }
    }

    /**
     * Existencias de perchas que todavía no tienen par: stock anterior a la serialización, o ajustes que no crearon pares.
     * Un saldo negativo significa más pares que existencias: se corrige con un ajuste justificado.
     */
    async pendingSerialization(ctx: RequestContext) {
        const rows: Array<{ shelfId: number; shelfCode: string; variantId: number; sku: string; variantName: string; onHand: number; serialized: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT s.id AS "shelfId", s.code AS "shelfCode", l."productVariantId" AS "variantId", v.sku,
                    COALESCE((SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1), v.sku) AS "variantName",
                    l."stockOnHand" AS "onHand", COALESCE(p.count, 0)::int AS serialized
               FROM warehouse_shelf s
               JOIN stock_level l ON l."stockLocationId" = s."stockLocationId"
               JOIN product_variant v ON v.id = l."productVariantId" AND v."deletedAt" IS NULL
               LEFT JOIN (SELECT "stockLocationId", "productVariantId", count(*) AS count FROM warehouse_pair WHERE state <> 'DESPACHADO' GROUP BY 1, 2) p
                      ON p."stockLocationId" = s."stockLocationId" AND p."productVariantId" = l."productVariantId"
              WHERE s."channelId" = $1 AND l."stockOnHand" <> COALESCE(p.count, 0)
              ORDER BY s.code, v.sku`, [Number(ctx.channelId), ctx.languageCode]);
        return rows.map(row => ({ ...row, shelfId: String(row.shelfId), variantId: String(row.variantId), onHand: Number(row.onHand), serialized: Number(row.serialized), pending: Number(row.onHand) - Number(row.serialized) }));
    }

    /** Ingresos recientes del almacén con su lote de etiquetas, para imprimir o reimprimir. */
    async receipts(ctx: RequestContext, take = 30) {
        const rows: Array<{ id: number; createdAt: Date; kind: string; variantId: number; sku: string; quantity: number; labelBatchId: string; reason: string; located: number }> = await this.connection.getRepository(ctx, WarehouseReceipt).query(
            `SELECT r.id, r."createdAt", r.kind, r."productVariantId" AS "variantId", v.sku, r.quantity, r."labelBatchId", r.reason,
                    (SELECT count(*)::int FROM warehouse_pair p WHERE p."receiptId" = r.id AND p.state <> 'EN_RECEPCION') AS located
               FROM warehouse_receipt r JOIN product_variant v ON v.id = r."productVariantId"
              WHERE r."channelId" = $1 ORDER BY r.id DESC LIMIT $2`, [Number(ctx.channelId), take]);
        return rows.map(row => ({ ...row, id: String(row.id), variantId: String(row.variantId), located: Number(row.located) }));
    }

    /** Pares del lote que siguen en recepción: lo que falta por ubicar. */
    async inReception(ctx: RequestContext) {
        const rows: Array<{ variantId: number; sku: string; count: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT p."productVariantId" AS "variantId", v.sku, count(*)::int AS count FROM warehouse_pair p JOIN product_variant v ON v.id = p."productVariantId"
              WHERE p."channelId" = $1 AND p.state = 'EN_RECEPCION' GROUP BY 1, 2 ORDER BY v.sku`, [Number(ctx.channelId)]);
        return rows.map(row => ({ ...row, variantId: String(row.variantId), count: Number(row.count) }));
    }
}
