import { Injectable } from '@nestjs/common';
import { ID, RequestContext, StockLevel, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { In } from 'typeorm';
import { WarehouseReceipt } from '../entities/warehouse-receipt.entity';
import { ADJUSTMENT_REASON_LABEL, isAdjustmentReason, minimumAdjustmentNote } from '../adjustment-reasons';
import { WarehousePairService } from './warehouse-pair.service';
import { WarehouseProductInfoService } from './warehouse-product-info.service';
import { WarehouseService } from './warehouse.service';

/** Stock anterior sin QR de una variante, en una ubicación que no es percha. */
type LegacyInput = { variantId: ID; sourceLocationId: ID };
type SelectionInput = { receiptIds?: ID[] | null; legacy?: LegacyInput[] | null };
export type RejectInput = SelectionInput & { reasonCode: string; reason: string };
export type MergeInput = SelectionInput & { name: string; requestKey: string };

export type SimilarReceiptInput = { variantId: ID; quantity: number; requestKey?: string | null };

const MAX_SELECTION = 1000;

/**
 * ECOMM-212: pares que ya entraron al almacén y no tienen percha (en recepción, o stock anterior sin QR). Se listan con
 * la ficha de su producto, se rechazan (dejan de contar como stock) o se unen en un solo ingreso para imprimir sus
 * etiquetas y ubicarlos juntos. El stock se mueve con los métodos de `WarehouseService`, en la misma transacción.
 */
@Injectable()
export class WarehouseReceptionService {
    constructor(
        private connection: TransactionalConnection,
        private warehouse: WarehouseService,
        private pairs: WarehousePairService,
        private info: WarehouseProductInfoService,
    ) {}

    async pending(ctx: RequestContext) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const [receipts, legacy] = [await this.pairs.pendingReceipts(ctx), await this.warehouse.unlocated(ctx)];
        return { receipts: await this.info.attach(ctx, receipts), legacy: await this.info.attach(ctx, legacy) };
    }

    /** ECOMM-214: aviso de posible ingreso repetido, antes de registrarlo. */
    async similar(ctx: RequestContext, items: SimilarReceiptInput[]) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        if (items.length > MAX_SELECTION) throw new UserInputError(`Revisa hasta ${MAX_SELECTION} variantes por vez.`);
        const rows = items.map(item => ({ variantId: Number(item.variantId), quantity: item.quantity, requestKey: item.requestKey ?? null }));
        if (rows.some(row => !Number.isInteger(row.variantId) || row.variantId < 1)) throw new UserInputError('Una de las variantes no es válida.');
        return this.pairs.similarReceipts(ctx, rows);
    }

    /**
     * Rechaza los pares sin percha de los ingresos elegidos: cada par queda
     * anulado con su evento, y el stock en recepción baja con un asiento por ingreso. El stock anterior sin QR baja
     * lo que no esté reservado. Los pares del ingreso que ya están en una percha no cambian. Solo el Administrador.
     */
    async reject(ctx: RequestContext, input: RejectInput) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR']);
        if (!isAdjustmentReason(input.reasonCode)) throw new UserInputError('Elige el motivo del rechazo.');
        const reasonCode = input.reasonCode;
        const note = (input.reason || '').trim();
        const minimum = minimumAdjustmentNote(reasonCode);
        if (note.length < minimum || note.length > 400) throw new UserInputError(`Explica el rechazo con al menos ${minimum} caracteres${reasonCode === 'OTRO' ? ', porque el motivo es «Otro»' : ''}.`);
        const selection = this.selection(input);
        const reason = `Ingreso rechazado. ${ADJUSTMENT_REASON_LABEL[reasonCode]}: ${note}`;
        const actorUserId = Number(ctx.activeUserId);
        let rejected = 0;

        // Primero los pares y después el stock, en el mismo orden que al ubicar un par escaneado.
        const waiting = await this.pairs.lockReception(ctx, selection.receiptIds);
        const sources = await this.legacySources(ctx, selection.legacy);
        await this.warehouse.lockStock(ctx, [...waiting.map(row => [row.variantId, row.stockLocationId] as [ID, ID]), ...sources.map(source => [source.variantId, source.location.id] as [ID, ID])]);
        for (const row of waiting) {
            const level = await this.level(ctx, row.variantId, row.stockLocationId);
            const after = (level?.stockOnHand ?? 0) - row.pairIds.length;
            if (after < (level?.stockAllocated ?? 0)) throw new UserInputError('El rechazo dejaría menos pares físicos que los reservados.');
            const movements = await this.warehouse.adjustStock(ctx, row.variantId, row.stockLocationId, after);
            for (const movement of movements) await this.warehouse.record(ctx, movement.id, 'PAR_ANULADO', reason, reasonCode);
            await this.pairs.annulReception(ctx, row.pairIds, { actorUserId, note: reason, stockMovementId: movements[0] ? Number(movements[0].id) : null });
            rejected += row.pairIds.length;
        }
        for (const source of sources) {
            const free = await this.freeLegacy(ctx, source);
            if (free < 1) continue;
            const level = await this.level(ctx, source.variantId, source.location.id);
            const movements = await this.warehouse.adjustStock(ctx, source.variantId, source.location.id, level!.stockOnHand - free);
            for (const movement of movements) await this.warehouse.record(ctx, movement.id, 'AJUSTE', reason, reasonCode);
            rejected += free;
        }
        if (!rejected) throw new UserInputError('Los ingresos elegidos ya no tienen pares sin percha. Actualiza la lista.');
        return { pairs: rejected };
    }

    /**
     * Unifica las órdenes de los ingresos elegidos en una sola con nombre. Los ingresos, sus pares y sus QR son los
     * mismos; un ingreso trae a los demás de su orden. El stock anterior sin QR pasa a recepción y recibe un QR por par (solo
     * el Administrador). Con la misma `requestKey` no vuelve a emitir códigos.
     */
    async merge(ctx: RequestContext, input: MergeInput) {
        const selection = this.selection(input);
        const scope = await this.warehouse.actor(ctx, selection.legacy.length ? ['ADMINISTRADOR'] : ['ADMINISTRADOR', 'BODEGUERO']);
        const groupName = (input.name || '').trim();
        if (!groupName || groupName.length > 120) throw new UserInputError('Escribe un nombre para la orden (hasta 120 caracteres).');
        if (!/^[A-Za-z0-9_-]{8,60}$/.test(input.requestKey ?? '')) throw new UserInputError('La clave de la solicitud no es válida. Vuelve a intentarlo.');
        const key = await this.warehouse.lockRequest(ctx, input.requestKey);
        const repo = this.connection.getRepository(ctx, WarehouseReceipt);
        const channelId = Number(ctx.channelId);

        const chosen = selection.receiptIds.length ? await repo.find({ where: { channelId, id: In(selection.receiptIds) } }) : [];
        if (chosen.length !== selection.receiptIds.length) throw new UserInputError('Uno de los ingresos no existe en este almacén. Actualiza la lista.');
        const groups = [...new Set(chosen.flatMap(receipt => receipt.groupId ?? []))];
        const members = groups.length ? await repo.find({ where: { channelId, groupId: In(groups) } }) : [];
        const ids = new Set([...chosen, ...members].map(receipt => Number(receipt.id)));

        const sources = await this.legacySources(ctx, selection.legacy);
        const holding = sources.length ? await this.warehouse.holdingLocation(ctx, scope) : null;
        for (const source of sources) {
            const ownKey = `${key}:${Number(source.variantId)}-${Number(source.location.id)}`;
            const previous = await this.pairs.findReceipt(ctx, ownKey);
            if (previous) { ids.add(Number(previous.id)); continue; }
            await this.warehouse.lockStock(ctx, [[source.variantId, source.location.id]]);
            const quantity = await this.freeLegacy(ctx, source);
            if (quantity < 1) throw new UserInputError('Una de las variantes sin QR ya no tiene pares libres. Actualiza la lista.');
            if (quantity > 5000) throw new UserInputError('Se emiten hasta 5000 QR por variante: ubica primero una parte por cantidad.');
            const moved = await this.warehouse.transfer(ctx, source.variantId, source.location, { stockLocation: holding!, code: 'RECEPCION' }, quantity, `Stock anterior unido a «${groupName}»`);
            const receipt = await this.pairs.createReceipt(ctx, {
                variantId: source.variantId, quantity, key: ownKey, kind: 'SERIALIZACION', locationId: holding!.id, state: 'EN_RECEPCION',
                actorUserId: Number(ctx.activeUserId), reason: `QR para stock anterior de ${source.location.name}`, stockMovementId: moved.incomingMovementId,
            });
            ids.add(Number(receipt.id));
        }
        // ECOMM-221: se unifican órdenes enteras. Repetir la solicitud encuentra una sola, ya con ese nombre.
        const orders = new Set(chosen.map(receipt => receipt.groupId ?? `r:${receipt.id}`));
        if (orders.size < 2 && !sources.length) {
            if (chosen[0].groupId && chosen[0].groupName === groupName) return { groupId: chosen[0].groupId, groupName, receipts: ids.size };
            throw new UserInputError('Elige al menos dos órdenes de ingreso para unificarlas.');
        }
        const groupId = randomUUID();
        await repo.update({ channelId, id: In([...ids]) }, { groupId, groupName });
        return { groupId, groupName, receipts: ids.size };
    }

    private selection(input: SelectionInput) {
        const receiptIds = [...new Set((input.receiptIds ?? []).map(Number))];
        const legacy = [...new Map((input.legacy ?? []).map(row => [`${Number(row.variantId)}:${Number(row.sourceLocationId)}`, { variantId: Number(row.variantId), sourceLocationId: Number(row.sourceLocationId) }])).values()];
        if (![...receiptIds, ...legacy.flatMap(row => [row.variantId, row.sourceLocationId])].every(id => Number.isInteger(id) && id > 0)) throw new UserInputError('La selección no es válida. Actualiza la lista.');
        if (!receiptIds.length && !legacy.length) throw new UserInputError('Elige los pares sin percha.');
        if (receiptIds.length + legacy.length > MAX_SELECTION) throw new UserInputError(`Elige hasta ${MAX_SELECTION} filas por vez.`);
        return { receiptIds, legacy };
    }

    private async legacySources(ctx: RequestContext, legacy: Array<{ variantId: number; sourceLocationId: number }>) {
        const sources = [];
        for (const row of legacy) sources.push({ variantId: (await this.warehouse.variant(ctx, row.variantId)).id, location: await this.warehouse.legacyLocation(ctx, row.sourceLocationId) });
        return sources.sort((a, b) => Number(a.variantId) - Number(b.variantId) || Number(a.location.id) - Number(b.location.id));
    }

    /** Pares sin QR y sin reserva de una ubicación anterior: los únicos que se pueden rechazar o pasar a recepción. */
    private async freeLegacy(ctx: RequestContext, source: { variantId: ID; location: { id: ID } }) {
        const level = await this.level(ctx, source.variantId, source.location.id);
        const withCode = await this.pairs.activeCount(ctx, source.variantId, source.location.id);
        return level ? level.stockOnHand - Math.max(level.stockAllocated, withCode) : 0;
    }

    private level(ctx: RequestContext, variantId: ID, locationId: ID) {
        return this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variantId, stockLocationId: locationId } });
    }
}
