import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { In } from 'typeorm';
import { LabelCode } from '../../labeling/entities/label-code.entity';
import { LabelCodeService } from '../../labeling/services/label-code.service';
import { WarehousePair, type PairState } from '../entities/warehouse-pair.entity';
import { PAIR_STATE_LABEL, pairStateAdvice } from '../pair-states';
import { WarehousePairService } from './warehouse-pair.service';
import { WarehouseService } from './warehouse.service';

type ReplaceInput = { code: string; reason: string; requestKey: string };
type UnreadableInput = { shelf: string; variantId: ID; readableCodes: string[]; damaged: number; reason: string; requestKey: string };
type Item = { label: LabelCode; pair: WarehousePair };

/** Estados en los que el par está en el almacén y sin un pedido que dependa de su QR. */
const REPLACEABLE: readonly PairState[] = ['EN_RECEPCION', 'EN_PERCHA', 'CUARENTENA', 'DANADO', 'IMPAR'];
const MAX_DAMAGED = 50;
const MAX_READABLE = 500;

/**
 * ECOMM-202 (Fase 3, contingencias): reemplazo del QR de un par cuando su etiqueta se dañó. No mueve stock: el par
 * recibe un QR nuevo, el anterior queda anulado con el enlace al nuevo y el historial lo registra.
 *
 * - Si el QR todavía se lee, se escanea y se reemplaza ese.
 * - Si no se lee, se identifica por descarte en la percha: se leen los QR legibles de la variante y los pares
 *   registrados que quedan sin leer deben ser exactamente las cajas dañadas que se tienen en la mano.
 *
 * Los QR nuevos van en un lote propio que se imprime desde Etiquetas como cualquier reimpresión. Una clave de solicitud
 * hace que repetir la operación devuelva el mismo resultado en vez de reemplazar otra vez.
 */
@Injectable()
export class WarehouseRelabelService {
    constructor(
        private connection: TransactionalConnection,
        private warehouse: WarehouseService,
        private pairs: WarehousePairService,
        private labelCodes: LabelCodeService,
    ) {}

    /** Pares registrados de una variante en una percha, para guiar el reemplazo por descarte. */
    async shelfPairs(ctx: RequestContext, shelfValue: string, variantId: ID) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const shelf = await this.warehouse.shelfByScan(ctx, scope, shelfValue);
        const variant = await this.warehouse.variant(ctx, variantId);
        const [row] = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT count(*)::int AS count FROM warehouse_pair WHERE "channelId" = $1 AND "productVariantId" = $2 AND "stockLocationId" = $3 AND state = 'EN_PERCHA'`,
            [Number(ctx.channelId), Number(variant.id), Number(shelf.stockLocation.id)]);
        return { shelfId: String(shelf.id), shelfCode: shelf.code, variantId: String(variant.id), sku: variant.sku, registered: Number(row?.count ?? 0) };
    }

    /** Reemplaza el QR de un par cuya etiqueta está dañada pero todavía se lee. */
    async replace(ctx: RequestContext, input: ReplaceInput) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const reason = this.reason(input.reason);
        const key = this.key(input.requestKey);
        const previous = await this.previous(ctx, key);
        if (previous) return previous;
        const label = await this.labelCodes.resolve(ctx, input.code);
        const pair = await this.pairs.lock(ctx, label.id);
        if (!pair) throw new UserInputError('Esta etiqueta no tiene un par registrado en Bodega: se imprimió sin un ingreso o es de stock anterior. Serializa ese stock en «Recepción y perchas» y usa las etiquetas nuevas.');
        this.assertReplaceable(pair);
        return this.reissue(ctx, [{ label, pair }], reason, key);
    }

    /**
     * Reemplaza por descarte los QR que ya no se leen: en `shelf` se leyeron `readableCodes` (todos de la variante y
     * registrados ahí) y se tienen `damaged` cajas ilegibles. Los pares registrados sin leer deben ser exactamente esas.
     */
    async replaceUnreadable(ctx: RequestContext, input: UnreadableInput) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const reason = this.reason(input.reason);
        const key = this.key(input.requestKey);
        if (!Number.isInteger(input.damaged) || input.damaged < 1 || input.damaged > MAX_DAMAGED) throw new UserInputError(`Indica cuántas cajas tienen el QR ilegible (de 1 a ${MAX_DAMAGED}).`);
        if (!Array.isArray(input.readableCodes) || input.readableCodes.length > MAX_READABLE) throw new UserInputError(`Se pueden leer hasta ${MAX_READABLE} QR por reemplazo.`);
        const previous = await this.previous(ctx, key);
        if (previous) return previous;
        const shelf = await this.warehouse.shelfByScan(ctx, scope, input.shelf);
        const variant = await this.warehouse.variant(ctx, input.variantId);
        const locationId = Number(shelf.stockLocation.id);
        const readable = new Set<number>();
        for (const code of input.readableCodes) {
            const label = await this.labelCodes.resolve(ctx, code);
            const tail = label.code.slice(-8);
            if (label.productVariantId !== Number(variant.id)) throw new UserInputError(`El QR …${tail} es de otra variante. Lee solo los pares de ${variant.sku}.`);
            const pair = await this.pairs.lock(ctx, label.id);
            if (!pair || pair.state !== 'EN_PERCHA' || pair.stockLocationId !== locationId) {
                throw new UserInputError(`El QR …${tail} no está registrado en ${shelf.code}${pair ? ` (está ${PAIR_STATE_LABEL[pair.state]})` : ''}. Ubícalo en ${shelf.code} con «Ubicar pares escaneando» y vuelve a intentarlo.`);
            }
            readable.add(Number(pair.id));
        }
        const rows: Array<{ id: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT id FROM warehouse_pair WHERE "channelId" = $1 AND "productVariantId" = $2 AND "stockLocationId" = $3 AND state = 'EN_PERCHA' AND NOT (id = ANY($4::int[]))
              ORDER BY id FOR UPDATE`, [Number(ctx.channelId), Number(variant.id), locationId, [...readable]]);
        if (rows.length > input.damaged) {
            throw new UserInputError(`En ${shelf.code} quedan ${rows.length} pares de ${variant.sku} sin leer y tienes ${input.damaged} ${input.damaged === 1 ? 'caja ilegible' : 'cajas ilegibles'}. Lee los QR legibles que falten; si no aparecen, cuenta la percha en «Control de pares».`);
        }
        if (rows.length < input.damaged) {
            throw new UserInputError(rows.length
                ? `Solo ${rows.length === 1 ? 'queda 1 par' : `quedan ${rows.length} pares`} de ${variant.sku} sin leer en ${shelf.code}. Las cajas que sobran pueden ser stock sin QR: serialízalas en «Recepción y perchas».`
                : `Todos los pares de ${variant.sku} registrados en ${shelf.code} ya se leyeron. Las cajas ilegibles pueden ser stock sin QR: serialízalas en «Recepción y perchas».`);
        }
        const items: Item[] = [];
        for (const row of rows) {
            const pair = await this.connection.getRepository(ctx, WarehousePair).findOneByOrFail({ id: row.id });
            const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { id: pair.labelCodeId }, lock: { mode: 'pessimistic_write' } });
            if (!label) throw new Error('El par no tiene su QR.');
            items.push({ label, pair });
        }
        return this.reissue(ctx, items, reason, key);
    }

    private async reissue(ctx: RequestContext, items: Item[], reason: string, key: string) {
        const batchId = randomUUID();
        const actorUserId = Number(ctx.activeUserId);
        const codes: string[] = [];
        for (const [index, { label, pair }] of items.entries()) {
            const next = await this.labelCodes.reissue(ctx, label, batchId, index);
            await this.pairs.relabel(ctx, pair, Number(next.id), { type: 'QR_REEMPLAZADO', actorUserId, note: `${reason} (reemplaza al QR …${label.code.slice(-8)})`, requestKey: `${key}#${index}` });
            codes.push(next.code);
        }
        const variant = await this.warehouse.variant(ctx, items[0].label.productVariantId);
        return this.result(batchId, String(variant.id), variant.sku, codes, false);
    }

    /** Resultado de una solicitud ya hecha con esta clave, o `null`. */
    private async previous(ctx: RequestContext, key: string) {
        const events = await this.pairs.eventsByRequest(ctx, key);
        if (!events.length) return null;
        const labels = await this.connection.getRepository(ctx, LabelCode).find({ where: { id: In(events.map(event => event.labelCodeId)) } });
        const byId = new Map(labels.map(label => [Number(label.id), label]));
        const ordered = events.map(event => byId.get(Number(event.labelCodeId))!).filter(Boolean);
        const variant = await this.warehouse.variant(ctx, ordered[0].productVariantId);
        return this.result(ordered[0].batchId, String(variant.id), variant.sku, ordered.map(label => label.code), true);
    }

    private result(batchId: string, variantId: string, sku: string, codes: string[], repeated: boolean) {
        const count = codes.length;
        const done = count === 1 ? 'el par tiene un QR nuevo' : `${count} pares tienen QR nuevo`;
        return {
            batchId, variantId, sku, codes, repeated,
            message: `${repeated ? `Ya estaba hecho: ${done}` : done.charAt(0).toUpperCase() + done.slice(1)}. Imprime ${count === 1 ? 'su etiqueta' : 'sus etiquetas'} y pégala${count === 1 ? '' : 's'} sobre la anterior; el QR anterior ya no sirve.`,
        };
    }

    private assertReplaceable(pair: WarehousePair) {
        if (REPLACEABLE.includes(pair.state)) return;
        if (pair.state === 'ALISTADO') throw new UserInputError('El par está alistado para un pedido con este QR. Despáchalo así o retíralo del pedido aislándolo en «Control de pares», y después reemplaza el QR.');
        throw new UserInputError(`No hace falta reemplazar este QR. ${pairStateAdvice(pair.state)}`);
    }

    private reason(value: string) {
        const reason = (value ?? '').trim();
        if (reason.length < 4 || reason.length > 300) throw new UserInputError('Indica qué le pasó a la etiqueta (de 4 a 300 caracteres).');
        return reason;
    }

    private key(value: string) {
        if (typeof value !== 'string' || !/^[A-Za-z0-9-]{8,80}$/.test(value)) throw new UserInputError('La solicitud no tiene una clave válida. Recarga la página e intenta de nuevo.');
        return `QR:${value}`;
    }
}
