import { Injectable } from '@nestjs/common';
import { FulfillmentLine, ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { In } from 'typeorm';
import { LabelCodeService } from '../../labeling/services/label-code.service';
import { WarehousePair, type PairState } from '../entities/warehouse-pair.entity';
import { WarehousePairEvent } from '../entities/warehouse-pair-event.entity';
import { WarehousePickScan } from '../entities/warehouse-pick-scan.entity';
import { WarehouseReceipt } from '../entities/warehouse-receipt.entity';
import { IN_STOCK_SQL, PAIR_STATE_LABEL, canTransition } from '../pair-states';
import { positionCode, type ShelfPosition } from '../shelf-layout';

/** Cuántos códigos se emiten por consulta: una fila usa 6 parámetros y PostgreSQL admite 65535 por sentencia. */
const LABEL_CHUNK = 2000;

/** ECOMM-221: número de la orden de ingreso: el de su primer ingreso. No cambia al ubicar o rechazar una parte. */
const ORDER_NUMBER_SQL = `COALESCE((SELECT min(o.id) FROM warehouse_receipt o WHERE o."channelId" = r."channelId" AND o."groupId" = r."groupId"), r.id)`;

/**
 * `position`: nivel y columna dentro de la percha (ECOMM-205); si no se indica y el par cambia de ubicación, queda sin
 * posición. `relocationPending`: marca o quita la tarea «por reubicar»; si no se indica, se quita al cambiar de
 * ubicación o al salir de la percha.
 */
type Next = { state: PairState; stockLocationId?: number | null; orderLineId?: number | null; position?: ShelfPosition | null; relocationPending?: boolean };
/** `orderLineId` del evento: por defecto, la línea que queda en el par; una devolución guarda la línea de la que vuelve. */
type EventInput = { type: string; actorUserId: number; note?: string; requestKey?: string | null; stockMovementId?: number | null; orderLineId?: number | null };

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
    async createReceipt(ctx: RequestContext, input: { variantId: ID; quantity: number; key: string; kind: WarehouseReceipt['kind']; locationId: ID; state: PairState; actorUserId: number; reason: string; stockMovementId?: ID | null; /** ECOMM-221: orden de ingreso; sin ella, el ingreso es su propia orden. */ orderId?: string }) {
        const channelId = Number(ctx.channelId);
        const variantId = Number(input.variantId);
        const receipt = await this.connection.getRepository(ctx, WarehouseReceipt).save(new WarehouseReceipt({
            channelId, idempotencyKey: input.key, kind: input.kind, productVariantId: variantId, quantity: input.quantity, labelBatchId: randomUUID(),
            stockLocationId: Number(input.locationId), actorUserId: input.actorUserId, reason: input.reason, groupId: input.orderId ?? randomUUID(),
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

    /** ECOMM-216: pares de esos QR, bloqueados por id hasta el fin de la transacción. Los que no existen en el canal no vienen. */
    async lockByCodes(ctx: RequestContext, codes: string[]) {
        const rows: Array<{ id: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT p.id FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" WHERE p."channelId" = $1 AND c.code = ANY($2::text[]) ORDER BY p.id FOR UPDATE OF p`, [Number(ctx.channelId), codes]);
        return rows.length ? this.connection.getRepository(ctx, WarehousePair).find({ where: { id: In(rows.map(row => row.id)) }, order: { id: 'ASC' } }) : [];
    }

    /** Lectura sin bloqueo para consultar el estado y la ubicación de un QR. */
    find(ctx: RequestContext, labelCodeId: ID) {
        return this.connection.getRepository(ctx, WarehousePair).findOne({ where: { labelCodeId: Number(labelCodeId), channelId: Number(ctx.channelId) } });
    }

    /** Cambia el estado o la ubicación del par y deja el evento. Rechaza las transiciones que la máquina de estados no permite. */
    async transition(ctx: RequestContext, pair: WarehousePair, next: Next, event: EventInput) {
        if (!canTransition(pair.state, next.state)) throw new UserInputError(`Un par ${PAIR_STATE_LABEL[pair.state]} no puede pasar a ${PAIR_STATE_LABEL[next.state]}.`);
        const from = pair.state;
        const moved = next.stockLocationId !== undefined && next.stockLocationId !== pair.stockLocationId;
        pair.state = next.state;
        if (next.stockLocationId !== undefined) pair.stockLocationId = next.stockLocationId;
        if (next.orderLineId !== undefined) pair.orderLineId = next.orderLineId;
        // ECOMM-205: la posición acompaña al par en su percha (también alistado); fuera de ella no tiene posición.
        if (next.position !== undefined) { pair.shelfLevel = next.position?.level ?? null; pair.shelfColumn = next.position?.column ?? null; }
        else if (moved) { pair.shelfLevel = null; pair.shelfColumn = null; }
        if (next.state !== 'EN_PERCHA' && next.state !== 'ALISTADO') { pair.shelfLevel = null; pair.shelfColumn = null; }
        if (next.relocationPending !== undefined) pair.relocationPendingAt = next.relocationPending ? new Date() : null;
        else if (moved || next.state !== 'EN_PERCHA') pair.relocationPendingAt = null;
        await this.connection.getRepository(ctx, WarehousePair).save(pair);
        await this.writeEvent(ctx, { labelCodeId: pair.labelCodeId, pairId: Number(pair.id), fromState: from, toState: next.state, stockLocationId: pair.stockLocationId, orderLineId: event.orderLineId !== undefined ? event.orderLineId : pair.orderLineId }, event);
    }

    /**
     * ECOMM-202: el par pasa a usar un QR nuevo (el anterior estaba dañado). Las lecturas del QR anterior en un conteo
     * abierto pasan al nuevo para que el conteo no lo dé por faltante. El evento queda con el QR nuevo.
     */
    async relabel(ctx: RequestContext, pair: WarehousePair, labelCodeId: number, event: EventInput) {
        const previous = pair.labelCodeId;
        await this.connection.getRepository(ctx, WarehousePair).query('UPDATE warehouse_pair SET "labelCodeId" = $1, "updatedAt" = now() WHERE id = $2', [labelCodeId, Number(pair.id)]);
        pair.labelCodeId = labelCodeId;
        await this.connection.getRepository(ctx, WarehousePair).query(
            `UPDATE warehouse_count_scan s SET "labelCodeId" = $1 FROM warehouse_count c
              WHERE c.id = s."countId" AND c.state = 'ABIERTO' AND s."labelCodeId" = $2`, [labelCodeId, previous]);
        await this.writeEvent(ctx, { labelCodeId, pairId: Number(pair.id), fromState: pair.state, toState: pair.state, stockLocationId: pair.stockLocationId, orderLineId: pair.orderLineId }, event);
    }

    /** ECOMM-202: eventos ya escritos con esta clave de solicitud, para repetir un reemplazo sin hacerlo dos veces. */
    eventsByRequest(ctx: RequestContext, prefix: string) {
        return this.connection.getRepository(ctx, WarehousePairEvent).createQueryBuilder('event')
            .where('event.channelId = :channelId AND event.requestKey LIKE :prefix', { channelId: Number(ctx.channelId), prefix: `${prefix}#%` })
            .orderBy('event.id', 'ASC').getMany();
    }

    private writeEvent(ctx: RequestContext, data: Partial<WarehousePairEvent>, event: EventInput) {
        return this.connection.getRepository(ctx, WarehousePairEvent).insert(new WarehousePairEvent({
            channelId: Number(ctx.channelId), ...data, type: event.type, actorUserId: event.actorUserId, requestKey: event.requestKey ?? null,
            stockMovementId: event.stockMovementId ?? null, note: (event.note ?? '').slice(0, 500),
        }));
    }

    /** Pares que siguen en el almacén en una ubicación (en recepción, percha, alistados o aislados): respaldan su stock físico en Vendure. */
    async activeCount(ctx: RequestContext, variantId: ID, locationId: ID) {
        const [row] = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT count(*)::int AS count FROM warehouse_pair WHERE "productVariantId" = $1 AND "stockLocationId" = $2 AND state IN (${IN_STOCK_SQL})`, [Number(variantId), Number(locationId)]);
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
            // ECOMM-205: el par sigue vendible en su percha, pero queda «por reubicar» hasta que alguien lo deje en su lugar.
            if (pair?.state === 'ALISTADO') await this.transition(ctx, pair, { state: 'EN_PERCHA', orderLineId: null, relocationPending: true }, { type: 'LIBERADO', actorUserId, note: 'Pedido cancelado: por reubicar', orderLineId: scan.orderLineId });
            else if (scan.labelCodeId != null) await this.writeEvent(ctx, { labelCodeId: scan.labelCodeId, pairId: pair ? Number(pair.id) : null, orderLineId: scan.orderLineId, stockLocationId: scan.stockLocationId }, { type: 'LIBERADO', actorUserId, note: 'Pedido cancelado' });
        }
        return released;
    }

    /** ECOMM-201: historial de un QR, del más reciente al más antiguo, con el pedido de cada línea y el nombre de la ubicación. */
    async history(ctx: RequestContext, labelCodeId: ID, take = 30) {
        const rows: Array<{ type: string; fromState: string | null; toState: string | null; location: string | null; note: string; orderCode: string | null; createdAt: Date }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT e.type, e."fromState", e."toState", COALESCE(s.code, a.kind, l.name) AS location, e.note, o.code AS "orderCode", e."createdAt"
               FROM warehouse_pair_event e
               LEFT JOIN warehouse_shelf s ON s."stockLocationId" = e."stockLocationId"
               LEFT JOIN warehouse_reception_area a ON a."stockLocationId" = e."stockLocationId"
               LEFT JOIN stock_location l ON l.id = e."stockLocationId"
               LEFT JOIN order_line ol ON ol.id = e."orderLineId"
               LEFT JOIN "order" o ON o.id = ol."orderId"
              WHERE e."channelId" = $1
                -- ECOMM-202: el historial es del par, así que incluye lo ocurrido con sus QR anteriores.
                AND (e."labelCodeId" = $2 OR e."pairId" = (SELECT p.id FROM warehouse_pair p WHERE p."labelCodeId" = $2 AND p."channelId" = $1))
              ORDER BY e.id DESC LIMIT $3`, [Number(ctx.channelId), Number(labelCodeId), take]);
        // ECOMM-205: las impresiones de las etiquetas de su ingreso (Etiquetas las registra), con quién y cuándo.
        const [receipt]: Array<{ labelBatchId: string }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT r."labelBatchId" FROM warehouse_pair p JOIN warehouse_receipt r ON r.id = p."receiptId"
              WHERE p."channelId" = $1 AND (p."labelCodeId" = $2 OR p.id IN (SELECT e."pairId" FROM warehouse_pair_event e WHERE e."labelCodeId" = $2 AND e."channelId" = $1)) LIMIT 1`,
            [Number(ctx.channelId), Number(labelCodeId)]);
        const prints = receipt ? await this.labelCodes.prints(ctx, [receipt.labelBatchId]) : [];
        const printed = prints.map((print, index) => ({
            type: index ? 'REIMPRESO' : 'IMPRESO', fromState: null, toState: null, location: null, orderCode: null, createdAt: print.createdAt,
            note: `${print.labels === 1 ? '1 etiqueta' : `${print.labels} etiquetas`} del ingreso${print.actorName ? `, por ${print.actorName}` : ''}`,
        }));
        return [...rows, ...printed].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, take);
    }

    /** ECOMM-205: fecha del último despacho del par (evento DESPACHADO o CAMBIO), para la devolución. */
    async dispatchedAt(ctx: RequestContext, pairId: ID): Promise<Date | null> {
        const [row]: Array<{ createdAt: Date }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT "createdAt" FROM warehouse_pair_event WHERE "pairId" = $1 AND "channelId" = $2 AND "toState" = 'DESPACHADO' ORDER BY id DESC LIMIT 1`, [Number(pairId), Number(ctx.channelId)]);
        return row?.createdAt ?? null;
    }

    /** ECOMM-205: pares liberados de pedidos cancelados que esperan volver a su lugar. */
    async relocationTasks(ctx: RequestContext) {
        const rows: Array<{ code: string; sku: string; variantName: string; shelfCode: string | null; shelfLevel: number | null; shelfColumn: number | null; since: Date; orderCode: string | null }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT c.code, v.sku,
                    COALESCE((SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1), v.sku) AS "variantName",
                    s.code AS "shelfCode", p."shelfLevel", p."shelfColumn", p."relocationPendingAt" AS since,
                    (SELECT o.code FROM warehouse_pair_event e JOIN order_line ol ON ol.id = e."orderLineId" JOIN "order" o ON o.id = ol."orderId"
                      WHERE e."pairId" = p.id AND e.type = 'LIBERADO' ORDER BY e.id DESC LIMIT 1) AS "orderCode"
               FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" JOIN product_variant v ON v.id = p."productVariantId"
               LEFT JOIN warehouse_shelf s ON s."stockLocationId" = p."stockLocationId"
              WHERE p."channelId" = $1 AND p."relocationPendingAt" IS NOT NULL AND p.state = 'EN_PERCHA'
              ORDER BY p."relocationPendingAt" LIMIT 500`, [Number(ctx.channelId), ctx.languageCode]);
        return rows.map(row => ({ code: row.code, sku: row.sku, variantName: row.variantName, shelfCode: row.shelfCode ?? '', position: positionCode({ level: row.shelfLevel, column: row.shelfColumn }), since: row.since, orderCode: row.orderCode ?? '' }));
    }

    /** ECOMM-201: pares aislados (cuarentena, dañados o impares) con la nota de cuando se aislaron. */
    async isolated(ctx: RequestContext) {
        const rows: Array<{ code: string; sku: string; variantName: string; state: string; since: Date; note: string }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT c.code, v.sku,
                    COALESCE((SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1), v.sku) AS "variantName",
                    p.state, p."updatedAt" AS since,
                    COALESCE((SELECT e.note FROM warehouse_pair_event e WHERE e."pairId" = p.id ORDER BY e.id DESC LIMIT 1), '') AS note
               FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" JOIN product_variant v ON v.id = p."productVariantId"
              WHERE p."channelId" = $1 AND p.state IN ('CUARENTENA', 'DANADO', 'IMPAR') ORDER BY p."updatedAt" DESC LIMIT 500`, [Number(ctx.channelId), ctx.languageCode]);
        return rows;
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
               LEFT JOIN (SELECT "stockLocationId", "productVariantId", count(*) AS count FROM warehouse_pair WHERE state IN (${IN_STOCK_SQL}) GROUP BY 1, 2) p
                      ON p."stockLocationId" = s."stockLocationId" AND p."productVariantId" = l."productVariantId"
              WHERE s."channelId" = $1 AND l."stockOnHand" <> COALESCE(p.count, 0)
              ORDER BY s.code, v.sku`, [Number(ctx.channelId), ctx.languageCode]);
        return rows.map(row => ({ ...row, shelfId: String(row.shelfId), variantId: String(row.variantId), onHand: Number(row.onHand), serialized: Number(row.serialized), pending: Number(row.onHand) - Number(row.serialized) }));
    }

    /**
     * ECOMM-222: variantes del producto que ya entraron alguna vez al almacén: con un par que no se anuló, o con
     * existencias anteriores al QR. Las demás solo están definidas en la ficha.
     */
    async receivedVariants(ctx: RequestContext, productId: ID): Promise<string[]> {
        const rows: Array<{ id: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT v.id FROM product_variant v
              WHERE v."productId" = $2 AND v."deletedAt" IS NULL
                AND (EXISTS (SELECT 1 FROM warehouse_pair p WHERE p."productVariantId" = v.id AND p."channelId" = $1 AND p.state <> 'ANULADO')
                  OR EXISTS (SELECT 1 FROM stock_level l JOIN stock_location_channels_channel c ON c."stockLocationId" = l."stockLocationId" AND c."channelId" = $1
                              WHERE l."productVariantId" = v.id AND l."stockOnHand" > 0))
              ORDER BY v.id`, [Number(ctx.channelId), Number(productId)]);
        return rows.map(row => String(row.id));
    }

    /** Ingresos recientes del almacén con su lote de etiquetas, para imprimir o reimprimir. */
    async receipts(ctx: RequestContext, take = 30) {
        const rows: Array<{ id: number; createdAt: Date; kind: string; variantId: number; sku: string; quantity: number; labelBatchId: string; reason: string; located: number; annulled: number; unprinted: number; groupId: string | null; groupName: string | null; orderNumber: number }> = await this.connection.getRepository(ctx, WarehouseReceipt).query(
            `SELECT r.id, r."createdAt", r.kind, ${ORDER_NUMBER_SQL} AS "orderNumber", r."productVariantId" AS "variantId", v.sku, r.quantity, r."labelBatchId", r.reason, r."groupId", r."groupName",
                    (SELECT count(*)::int FROM warehouse_pair p WHERE p."receiptId" = r.id AND p.state NOT IN ('EN_RECEPCION', 'ANULADO')) AS located,
                    (SELECT count(*)::int FROM warehouse_pair p WHERE p."receiptId" = r.id AND p.state = 'ANULADO') AS annulled,
                    (SELECT count(*)::int FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" WHERE p."receiptId" = r.id AND p.state <> 'ANULADO' AND c."printedAt" IS NULL) AS unprinted
               FROM warehouse_receipt r JOIN product_variant v ON v.id = r."productVariantId"
              WHERE r."channelId" = $1
                -- ECOMM-212: un ingreso unido cuenta como uno y se muestra completo.
                AND COALESCE(r."groupId"::text, r.id::text) IN (
                    SELECT COALESCE(g."groupId"::text, g.id::text) FROM warehouse_receipt g WHERE g."channelId" = $1
                     GROUP BY 1 ORDER BY max(g.id) DESC LIMIT $2)
              ORDER BY r.id DESC`, [Number(ctx.channelId), take]);
        // ECOMM-205: cuántas veces se imprimieron sus etiquetas y la última impresión (Etiquetas lleva el registro).
        const prints = await this.labelCodes.prints(ctx, rows.map(row => String(row.labelBatchId)));
        return rows.map(row => {
            const own = prints.filter(print => print.batchId === String(row.labelBatchId));
            const last = own[own.length - 1];
            return { ...row, id: String(row.id), variantId: String(row.variantId), located: Number(row.located), annulled: Number(row.annulled), unprinted: Number(row.unprinted), prints: own.length, lastPrintedAt: last?.createdAt ?? null, lastPrintedBy: last?.actorName ?? null };
        });
    }

    /** ECOMM-212: ingresos con pares en recepción, del más reciente al más antiguo, y cuántas de esas cajas no tienen etiqueta impresa. */
    async pendingReceipts(ctx: RequestContext) {
        const rows: Array<{ id: number; createdAt: Date; variantId: number; sku: string; quantity: number; labelBatchId: string; reason: string; groupId: string | null; groupName: string | null; orderNumber: number; pending: number; unprinted: number }> = await this.connection.getRepository(ctx, WarehouseReceipt).query(
            `SELECT r.id, r."createdAt", r."productVariantId" AS "variantId", v.sku, r.quantity, r."labelBatchId", r.reason, r."groupId", r."groupName", ${ORDER_NUMBER_SQL} AS "orderNumber",
                    count(*)::int AS pending, count(*) FILTER (WHERE c."printedAt" IS NULL)::int AS unprinted
               FROM warehouse_pair p
               JOIN warehouse_receipt r ON r.id = p."receiptId"
               JOIN label_code c ON c.id = p."labelCodeId"
               JOIN product_variant v ON v.id = r."productVariantId"
              WHERE p."channelId" = $1 AND p.state = 'EN_RECEPCION'
              GROUP BY r.id, v.sku ORDER BY r.id DESC`, [Number(ctx.channelId)]);
        return rows.map(row => ({ ...row, id: String(row.id), variantId: String(row.variantId), pending: Number(row.pending), unprinted: Number(row.unprinted) }));
    }

    /**
     * ECOMM-214: de los ingresos que se van a registrar, los que repiten variante y cantidad de otro de las últimas 24
     * horas. `requestKey` deja fuera el propio ingreso cuando se reintenta. No bloquea nada: la pantalla pregunta.
     */
    async similarReceipts(ctx: RequestContext, items: Array<{ variantId: number; quantity: number; requestKey: string | null }>) {
        if (!items.length) return [];
        const rows: Array<{ variantId: number; sku: string; quantity: number; minutesAgo: number; reason: string }> = await this.connection.getRepository(ctx, WarehouseReceipt).query(
            `SELECT DISTINCT ON (i."variantId", i.quantity) r."productVariantId" AS "variantId", v.sku, r.quantity, r.reason,
                    GREATEST(0, floor(extract(epoch FROM now()::timestamp - r."createdAt") / 60))::int AS "minutesAgo"
               FROM json_to_recordset($2::json) AS i("variantId" int, quantity int, "requestKey" text)
               JOIN warehouse_receipt r ON r."productVariantId" = i."variantId" AND r.quantity = i.quantity AND r."idempotencyKey" IS DISTINCT FROM i."requestKey"
               JOIN product_variant v ON v.id = r."productVariantId"
              WHERE r."channelId" = $1 AND r.kind = 'INGRESO' AND r."createdAt" > now()::timestamp - interval '24 hours'
                -- Un ingreso rechazado entero ya no cuenta: volver a registrarlo es lo correcto.
                AND EXISTS (SELECT 1 FROM warehouse_pair p WHERE p."receiptId" = r.id AND p.state <> 'ANULADO')
              ORDER BY i."variantId", i.quantity, r.id DESC`, [Number(ctx.channelId), JSON.stringify(items)]);
        return rows.map(row => ({ ...row, variantId: String(row.variantId), quantity: Number(row.quantity), minutesAgo: Number(row.minutesAgo) }));
    }

    /** ECOMM-212: pares en recepción de esos ingresos, bloqueados hasta el fin de la transacción, por ingreso y ubicación. */
    async lockReception(ctx: RequestContext, receiptIds: number[]) {
        if (!receiptIds.length) return [];
        const rows: Array<{ id: number; receiptId: number; variantId: number; stockLocationId: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT id, "receiptId", "productVariantId" AS "variantId", "stockLocationId" FROM warehouse_pair
              WHERE "channelId" = $1 AND "receiptId" = ANY($2::int[]) AND state = 'EN_RECEPCION' AND "stockLocationId" IS NOT NULL ORDER BY id FOR UPDATE`, [Number(ctx.channelId), receiptIds]);
        const groups = new Map<string, { receiptId: number; variantId: number; stockLocationId: number; pairIds: number[] }>();
        for (const row of rows) {
            const key = `${row.receiptId}:${row.stockLocationId}`;
            const group = groups.get(key) ?? { receiptId: Number(row.receiptId), variantId: Number(row.variantId), stockLocationId: Number(row.stockLocationId), pairIds: [] };
            group.pairIds.push(Number(row.id));
            groups.set(key, group);
        }
        return [...groups.values()];
    }

    /** ECOMM-212: anula en bloque pares en recepción ya bloqueados, con un evento por par, como `transition` par por par. */
    async annulReception(ctx: RequestContext, pairIds: number[], event: { actorUserId: number; note: string; stockMovementId: number | null }) {
        if (!canTransition('EN_RECEPCION', 'ANULADO')) throw new Error('La máquina de estados no admite anular un par en recepción.');
        const repo = this.connection.getRepository(ctx, WarehousePair);
        await repo.query(`UPDATE warehouse_pair SET state = 'ANULADO', "stockLocationId" = NULL, "shelfLevel" = NULL, "shelfColumn" = NULL, "relocationPendingAt" = NULL, "updatedAt" = now()
            WHERE id = ANY($1::int[]) AND "channelId" = $2 AND state = 'EN_RECEPCION'`, [pairIds, Number(ctx.channelId)]);
        await repo.query(
            `INSERT INTO warehouse_pair_event ("channelId", "labelCodeId", "pairId", "type", "fromState", "toState", "actorUserId", "stockMovementId", "note")
             SELECT "channelId", "labelCodeId", id, 'BAJA', 'EN_RECEPCION', 'ANULADO', $2, $3, $4 FROM warehouse_pair WHERE id = ANY($1::int[]) ORDER BY id`,
            [pairIds, event.actorUserId, event.stockMovementId, event.note.slice(0, 500)]);
    }

    /** Pares del lote que siguen en recepción: lo que falta por ubicar. */
    async inReception(ctx: RequestContext) {
        const rows: Array<{ variantId: number; sku: string; count: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT p."productVariantId" AS "variantId", v.sku, count(*)::int AS count FROM warehouse_pair p JOIN product_variant v ON v.id = p."productVariantId"
              WHERE p."channelId" = $1 AND p.state = 'EN_RECEPCION' GROUP BY 1, 2 ORDER BY v.sku`, [Number(ctx.channelId)]);
        return rows.map(row => ({ ...row, variantId: String(row.variantId), count: Number(row.count) }));
    }
}
