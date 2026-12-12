import { Injectable } from '@nestjs/common';
import { ID, OrderLine, RequestContext, StockLevel, StockLocation, TransactionalConnection, UserInputError } from '@vendure/core';
import { In } from 'typeorm';
import { LabelCodeService } from '../../labeling/services/label-code.service';
import { WarehouseCount, type CountResult } from '../entities/warehouse-count.entity';
import { WarehouseCountScan } from '../entities/warehouse-count-scan.entity';
import { WarehousePair, type PairState } from '../entities/warehouse-pair.entity';
import { WarehousePickScan } from '../entities/warehouse-pick-scan.entity';
import { WarehouseReceptionArea } from '../entities/warehouse-reception-area.entity';
import { WarehouseShelf } from '../entities/warehouse-shelf.entity';
import { ISOLATED_STATES, PAIR_STATE_LABEL, isIsolated, pairStateAdvice, type IsolatedState } from '../pair-states';
import { WRITE_OFF_REASON_LABEL, isWriteOffReason, type KardexReason } from '../adjustment-reasons';
import { positionCode } from '../shelf-layout';
import { WarehousePairService } from './warehouse-pair.service';
import { WarehouseService } from './warehouse.service';

type IsolateInput = { code: string; state: string; reason: string };
type WriteOffInput = { code: string; state: string; reason: string; reasonCode?: string | null };
type ReturnInput = { code: string; shelf?: string | null; level?: number | null; column?: number | null; isolateAs?: string | null; reason: string; replacementCode?: string | null };
/** Qué pasa con un QR leído en un conteo: contado aquí, falta, otra ubicación que se trae aquí, perdido que apareció, o algo que revisar. */
type CountAction = 'CONTADO' | 'FALTA' | 'MOVER' | 'ENCONTRADO' | 'REVISAR';

const MAX_COUNT_SCANS = 5000;

/**
 * ECOMM-201 (Fase 2, control): incidencias de un par (cuarentena, dañado, impar, baja), devoluciones y cambios de talla,
 * y conteo cíclico por percha. Mueve el stock de Vendure con los métodos de `WarehouseService` en la misma transacción
 * y deja cada cambio del par en su historial con el asiento del kardex que lo acompañó.
 */
@Injectable()
export class WarehouseControlService {
    constructor(
        private connection: TransactionalConnection,
        private warehouse: WarehouseService,
        private pairs: WarehousePairService,
        private labelCodes: LabelCodeService,
    ) {}

    /** Estado, ubicación e historial de un QR, para decidir qué hacer con el par. */
    async pairInfo(ctx: RequestContext, code: string) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO', 'DESPACHADOR']);
        const label = await this.labelCodes.find(ctx, code);
        const pair = await this.pairs.find(ctx, label.id);
        const variant = await this.warehouse.variant(ctx, label.productVariantId);
        const [named] = await this.connection.getRepository(ctx, WarehousePair).query(
            'SELECT name FROM product_variant_translation WHERE "baseId" = $1 ORDER BY ("languageCode" = $2) DESC LIMIT 1', [Number(variant.id), ctx.languageCode]);
        const name: string = named?.name || variant.sku;
        const order = pair?.orderLineId ? (await this.connection.getRepository(ctx, OrderLine).findOne({ where: { id: pair.orderLineId }, relations: ['order'] }))?.order ?? null : null;
        return {
            code: label.code, variantId: String(variant.id), sku: variant.sku, variantName: name,
            state: pair?.state ?? 'SIN_PAR', stateLabel: pair ? PAIR_STATE_LABEL[pair.state] : 'sin par registrado (stock anterior)',
            location: pair ? await this.locationName(ctx, pair.stockLocationId) : null, orderCode: order?.code ?? null,
            // ECOMM-205: posición en la percha, tarea por reubicar y fechas del pedido para la devolución.
            position: pair ? positionCode({ level: pair.shelfLevel, column: pair.shelfColumn }) : '',
            relocationPending: Boolean(pair?.relocationPendingAt),
            orderPlacedAt: order ? order.orderPlacedAt ?? order.createdAt : null,
            dispatchedAt: pair?.state === 'DESPACHADO' ? await this.pairs.dispatchedAt(ctx, pair.id) : null,
            events: (await this.pairs.history(ctx, label.id)).map(event => ({ ...event, note: event.note ?? '' })),
        };
    }

    async isolatedPairs(ctx: RequestContext) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        return this.pairs.isolated(ctx);
    }

    /**
     * Aísla un par en la ubicación de cuarentena: deja de venderse con dos asientos de suma cero. Un par alistado se retira
     * antes de su pedido (el pedido necesitará otro par de la percha). Entre estados aislados solo cambia la clasificación.
     */
    async isolate(ctx: RequestContext, input: IsolateInput) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const state = this.isolatedState(input.state);
        const reason = this.reason(input.reason, 'Indica qué le pasa al par (de 4 a 400 caracteres).');
        const { label, pair } = await this.lockPair(ctx, input.code);
        const actorUserId = Number(ctx.activeUserId);
        if (pair.state === state) return this.change(ctx, label.code, pair, true, `El par ya estaba ${PAIR_STATE_LABEL[state]}.`);
        if (isIsolated(pair.state)) {
            await this.pairs.transition(ctx, pair, { state }, { type: 'RECLASIFICADO', actorUserId, note: reason });
            return this.change(ctx, label.code, pair, false, `El par quedó ${PAIR_STATE_LABEL[state]}.`);
        }
        if (pair.state === 'ALISTADO') {
            // Se retira del pedido: su escaneo se borra y el pedido vuelve a pedir un par de esa percha.
            await this.connection.getRepository(ctx, WarehousePickScan).delete({ labelCodeId: Number(label.id) });
            await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', orderLineId: null }, { type: 'LIBERADO', actorUserId, note: `Retirado del pedido: ${reason}` });
        }
        if (pair.state !== 'EN_PERCHA' && pair.state !== 'EN_RECEPCION') throw new UserInputError(`No se puede aislar este par. ${pairStateAdvice(pair.state)}`);
        if (pair.stockLocationId == null) throw new UserInputError('El par no tiene ubicación registrada.');
        const source = await this.connection.getRepository(ctx, StockLocation).findOneByOrFail({ id: pair.stockLocationId });
        const quarantine = await this.warehouse.holdingLocation(ctx, scope, 'CUARENTENA');
        const moved = await this.warehouse.transfer(ctx, pair.productVariantId, source, { stockLocation: quarantine, code: 'CUARENTENA' }, 1, `Par ${PAIR_STATE_LABEL[state]}: ${reason}`, true)
            .catch(error => { throw this.reservedError(error, 'aislarlo'); });
        await this.pairs.transition(ctx, pair, { state, stockLocationId: Number(quarantine.id) }, {
            type: 'AISLADO', actorUserId, note: reason, stockMovementId: moved.incomingMovementId == null ? null : Number(moved.incomingMovementId),
        });
        return this.change(ctx, label.code, pair, false, `El par quedó ${PAIR_STATE_LABEL[state]} y ya no se vende.`);
    }

    /**
     * Baja de un par (−1 en su ubicación). Solo el Administrador. PERDIDO es para un par en percha que no aparece;
     * ANULADO, para uno aislado o en recepción que no se puede vender (dañado sin arreglo, impar sin pareja).
     */
    async writeOff(ctx: RequestContext, input: WriteOffInput) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR']);
        if (input.state !== 'PERDIDO' && input.state !== 'ANULADO') throw new UserInputError('Elige si el par está perdido o se anula.');
        // ECOMM-205: la baja lleva un código de motivo (robo, daño, pérdida u otro) que queda en el kardex.
        if (!isWriteOffReason(input.reasonCode)) throw new UserInputError('Elige el motivo de la baja: robo, daño, pérdida u otro.');
        const reasonCode = input.reasonCode;
        const reason = this.reason(input.reason, 'Justifica la baja del par (de 4 a 400 caracteres).');
        const { label, pair } = await this.lockPair(ctx, input.code);
        if (pair.state === input.state) return this.change(ctx, label.code, pair, true, `El par ya estaba ${PAIR_STATE_LABEL[pair.state]}.`);
        const allowed: PairState[] = input.state === 'PERDIDO' ? ['EN_PERCHA'] : ['EN_RECEPCION', ...ISOLATED_STATES];
        if (!allowed.includes(pair.state)) {
            throw new UserInputError(input.state === 'PERDIDO'
                ? `Solo un par en percha se registra como perdido; este está ${PAIR_STATE_LABEL[pair.state]}.`
                : `Para anular un par primero aíslalo como dañado o impar; este está ${PAIR_STATE_LABEL[pair.state]}.`);
        }
        await this.removeOne(ctx, pair, input.state, input.state === 'PERDIDO' ? 'PERDIDO' : 'BAJA', `${WRITE_OFF_REASON_LABEL[reasonCode]}: ${reason}`, reasonCode);
        return this.change(ctx, label.code, pair, false, input.state === 'PERDIDO' ? 'El par quedó como perdido y se descontó del stock.' : 'El par quedó anulado y se descontó del stock.');
    }

    /**
     * Devolución de un par despachado: vuelve al stock (+1) en una percha o aislado en cuarentena. Solo registra el
     * movimiento físico; el pedido y su pago no cambian. Con `replacementCode` es un cambio de talla: sale otro par en
     * percha (−1) para la misma línea del pedido.
     */
    async returnPair(ctx: RequestContext, input: ReturnInput) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const reason = this.reason(input.reason, 'Indica el motivo de la devolución (de 4 a 400 caracteres).');
        const isolateAs = input.isolateAs ? this.isolatedState(input.isolateAs) : null;
        if (!isolateAs && !input.shelf) throw new UserInputError('Escanea la percha donde se guarda el par o envíalo a cuarentena.');
        const shelf = isolateAs ? null : await this.warehouse.shelfByScan(ctx, scope, input.shelf!);
        const target = shelf ?? { stockLocation: await this.warehouse.holdingLocation(ctx, scope, 'CUARENTENA'), code: 'CUARENTENA' };
        // ECOMM-205: el par devuelto a una percha queda en el nivel y la columna elegidos.
        const position = shelf ? this.warehouse.position(shelf, input.level, input.column) : null;
        const returned = await this.lockPair(ctx, input.code);
        const replacement = input.replacementCode ? await this.lockPair(ctx, input.replacementCode) : null;
        if (replacement && replacement.label.id === returned.label.id) throw new UserInputError('El par de cambio debe ser otro QR.');
        if (returned.pair.state !== 'DESPACHADO') {
            const last = (await this.pairs.history(ctx, returned.label.id, 1))[0];
            if (last?.type === 'DEVUELTO' && !replacement) return { returned: await this.change(ctx, returned.label.code, returned.pair, true, 'Esta devolución ya estaba registrada.'), replacement: null };
            throw new UserInputError(`Solo se devuelve un par despachado; este está ${PAIR_STATE_LABEL[returned.pair.state]}.`);
        }
        if (replacement && replacement.pair.state !== 'EN_PERCHA') throw new UserInputError(`El par de cambio debe estar en percha. ${pairStateAdvice(replacement.pair.state)}`);
        const lineId = returned.pair.orderLineId;
        const orderCode = lineId ? (await this.connection.getRepository(ctx, OrderLine).findOne({ where: { id: lineId }, relations: ['order'] }))?.order?.code ?? '' : '';
        const actorUserId = Number(ctx.activeUserId);
        await this.warehouse.lockStock(ctx, [
            [returned.pair.productVariantId, target.stockLocation.id],
            ...(replacement ? [[replacement.pair.productVariantId, replacement.pair.stockLocationId!] as [ID, ID]] : []),
        ]);
        // Salida del par de cambio primero: si no hay uno libre, no se registra nada.
        if (replacement) {
            const location = replacement.pair.stockLocationId!;
            const level = await this.level(ctx, replacement.pair.productVariantId, location);
            if (!level || level.stockOnHand - 1 < level.stockAllocated) throw new UserInputError('El par de cambio está reservado para otro pedido; escanea otro par libre.');
            const movements = await this.warehouse.adjustStock(ctx, replacement.pair.productVariantId, location, level.stockOnHand - 1);
            for (const movement of movements) await this.warehouse.record(ctx, movement.id, 'CAMBIO_SALIDA', `Cambio del pedido ${orderCode}: ${reason}`);
            await this.pairs.transition(ctx, replacement.pair, { state: 'DESPACHADO', stockLocationId: null, orderLineId: lineId }, {
                type: 'CAMBIO', actorUserId, note: `Sale por cambio del pedido ${orderCode} (devuelve ${returned.label.code})`, stockMovementId: movements[0] ? Number(movements[0].id) : null,
            });
        }
        const level = await this.level(ctx, returned.pair.productVariantId, target.stockLocation.id);
        const movements = await this.warehouse.adjustStock(ctx, returned.pair.productVariantId, target.stockLocation.id, (level?.stockOnHand ?? 0) + 1);
        for (const movement of movements) await this.warehouse.record(ctx, movement.id, 'DEVOLUCION', `Devolución del pedido ${orderCode}: ${reason}`);
        // El escaneo del pedido original se borra para que el QR pueda alistarse otra vez; el historial conserva la línea.
        await this.connection.getRepository(ctx, WarehousePickScan).delete({ labelCodeId: Number(returned.label.id) });
        await this.pairs.transition(ctx, returned.pair, { state: isolateAs ?? 'EN_PERCHA', stockLocationId: Number(target.stockLocation.id), orderLineId: null, position }, {
            type: 'DEVUELTO', actorUserId, note: `${orderCode ? `Pedido ${orderCode}: ` : ''}${reason}`, orderLineId: lineId, stockMovementId: movements[0] ? Number(movements[0].id) : null,
        });
        return {
            returned: await this.change(ctx, returned.label.code, returned.pair, false, isolateAs ? `Devolución registrada: el par quedó ${PAIR_STATE_LABEL[isolateAs]}.` : `Devolución registrada en ${target.code}${position ? ` ${positionCode(position)}` : ''}.`),
            replacement: replacement ? await this.change(ctx, replacement.label.code, replacement.pair, false, `Sale ${replacement.pair.productVariantId === returned.pair.productVariantId ? 'el par de reemplazo' : 'el par de la otra talla'} para el pedido ${orderCode}.`) : null,
        };
    }

    /** Conteos recientes del almacén y el resumen de los abiertos. */
    async counts(ctx: RequestContext) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const counts = await this.connection.getRepository(ctx, WarehouseCount).find({ where: { channelId: Number(ctx.channelId) }, order: { id: 'DESC' }, take: 20 });
        return Promise.all(counts.map(count => this.summary(ctx, count)));
    }

    async count(ctx: RequestContext, id: ID) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        return this.summary(ctx, await this.findCount(ctx, id));
    }

    /** Abre el conteo de una percha, o devuelve el que ya está abierto: dos personas pueden escanear la misma percha. */
    async startCount(ctx: RequestContext, shelfId: ID) {
        const scope = await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const shelf = await this.warehouse.shelf(ctx, scope, shelfId, false);
        await this.connection.getRepository(ctx, WarehouseCount).query('SELECT pg_advisory_xact_lock($1, $2)', [17917764, Number(shelf.id)]);
        const open = await this.connection.getRepository(ctx, WarehouseCount).findOne({ where: { shelfId: Number(shelf.id), state: 'ABIERTO' } });
        const count = open ?? await this.connection.getRepository(ctx, WarehouseCount).save(new WarehouseCount({
            channelId: Number(scope.channel.id), shelfId: Number(shelf.id), stockLocationId: Number(shelf.stockLocation.id), state: 'ABIERTO', openedByUserId: Number(ctx.activeUserId),
        }));
        return this.summary(ctx, count);
    }

    /** Registra un QR leído en la percha. Leerlo otra vez no cuenta dos pares. */
    async scanCount(ctx: RequestContext, countId: ID, code: string) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const count = await this.findCount(ctx, countId, true);
        if (count.state !== 'ABIERTO') throw new UserInputError('Este conteo ya se cerró.');
        const label = await this.labelCodes.find(ctx, code);
        const scans = this.connection.getRepository(ctx, WarehouseCountScan);
        if (await scans.count({ where: { countId: Number(count.id) } }) >= MAX_COUNT_SCANS) throw new UserInputError(`Un conteo admite hasta ${MAX_COUNT_SCANS} lecturas.`);
        const inserted: unknown[] = await scans.query(
            `INSERT INTO warehouse_count_scan ("countId", "labelCodeId", "actorUserId") VALUES ($1, $2, $3) ON CONFLICT ("countId", "labelCodeId") DO NOTHING RETURNING id`,
            [Number(count.id), Number(label.id), Number(ctx.activeUserId)]);
        const pair = await this.pairs.find(ctx, label.id);
        const variant = await this.warehouse.variant(ctx, label.productVariantId);
        return {
            repeated: inserted.length === 0,
            line: { code: label.code, sku: variant.sku, state: pair?.state ?? null, location: pair ? await this.locationName(ctx, pair.stockLocationId) : null, action: this.action(count, pair, true) },
            scanned: await scans.count({ where: { countId: Number(count.id) } }),
        };
    }

    async cancelCount(ctx: RequestContext, id: ID) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR', 'BODEGUERO']);
        const count = await this.findCount(ctx, id, true);
        if (count.state !== 'ABIERTO') throw new UserInputError('Este conteo ya se cerró.');
        count.state = 'ANULADO';
        count.closedAt = new Date();
        count.closedByUserId = Number(ctx.activeUserId);
        await this.connection.getRepository(ctx, WarehouseCount).save(count);
        return this.summary(ctx, count);
    }

    /**
     * Aplica las diferencias de un conteo (solo el Administrador): los pares registrados aquí que no se leyeron pasan a
     * perdidos (−1); los leídos que estaban en otra percha o en recepción se trasladan aquí; un perdido que apareció
     * vuelve a sumar. Lo que no se puede aplicar (pares reservados, alistados, despachados o aislados) queda informado.
     */
    async applyCount(ctx: RequestContext, id: ID) {
        await this.warehouse.actor(ctx, ['ADMINISTRADOR']);
        const count = await this.findCount(ctx, id, true);
        if (count.state !== 'ABIERTO') throw new UserInputError('Este conteo ya se cerró.');
        const shelf = await this.connection.getRepository(ctx, WarehouseShelf).findOneOrFail({ where: { id: count.shelfId }, relations: ['stockLocation'] });
        const { missing, extra } = await this.compare(ctx, count);
        const pairsById = new Map((await this.connection.getRepository(ctx, WarehousePair).find({
            where: { id: In([...missing, ...extra].map(row => row.pairId).filter((value): value is number => value != null)) }, lock: { mode: 'pessimistic_write' },
        })).map(pair => [Number(pair.id), pair]));
        const result: CountResult = { lost: [], moved: [], found: [], skipped: [] };
        const note = `Conteo #${count.id} de ${shelf.code}`;
        const actorUserId = Number(ctx.activeUserId);
        for (const row of missing) {
            const pair = pairsById.get(row.pairId!);
            // El par pudo cambiar desde que se leyó la lista (por ejemplo, alistado mientras se contaba).
            if (!pair || pair.state !== 'EN_PERCHA' || pair.stockLocationId !== count.stockLocationId) { result.skipped.push({ code: row.code, reason: 'cambió durante el conteo' }); continue; }
            try {
                await this.removeOne(ctx, pair, 'PERDIDO', 'PERDIDO', note, 'DIFERENCIA_CONTEO');
                result.lost.push(row.code);
            } catch (error) {
                if (!(error instanceof UserInputError)) throw error;
                result.skipped.push({ code: row.code, reason: 'reservado para un pedido' });
            }
        }
        for (const row of extra) {
            const pair = row.pairId != null ? pairsById.get(row.pairId) : undefined;
            if (!pair || !['EN_PERCHA', 'EN_RECEPCION', 'PERDIDO'].includes(pair.state)) { result.skipped.push({ code: row.code, reason: pair ? PAIR_STATE_LABEL[pair.state] : 'sin par registrado' }); continue; }
            if (pair.state === 'PERDIDO') {
                await this.warehouse.lockStock(ctx, [[pair.productVariantId, count.stockLocationId]]);
                const level = await this.level(ctx, pair.productVariantId, count.stockLocationId);
                const movements = await this.warehouse.adjustStock(ctx, pair.productVariantId, count.stockLocationId, (level?.stockOnHand ?? 0) + 1);
                for (const movement of movements) await this.warehouse.record(ctx, movement.id, 'PAR_ENCONTRADO', `${note}: par ${row.code} encontrado`);
                await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: count.stockLocationId }, { type: 'ENCONTRADO', actorUserId, note, stockMovementId: movements[0] ? Number(movements[0].id) : null });
                result.found.push(row.code);
                continue;
            }
            const source = await this.connection.getRepository(ctx, StockLocation).findOneByOrFail({ id: pair.stockLocationId! });
            try {
                const moved = await this.warehouse.transfer(ctx, pair.productVariantId, source, shelf, 1, note, true);
                const from = pair.state;
                await this.pairs.transition(ctx, pair, { state: 'EN_PERCHA', stockLocationId: count.stockLocationId }, {
                    type: from === 'EN_RECEPCION' ? 'UBICADO' : 'TRASLADADO', actorUserId, note: `${note}: ${source.name} → ${shelf.code}`, stockMovementId: moved.incomingMovementId == null ? null : Number(moved.incomingMovementId),
                });
                result.moved.push(row.code);
            } catch (error) {
                if (!(error instanceof UserInputError)) throw error;
                result.skipped.push({ code: row.code, reason: 'reservado en su percha de origen' });
            }
        }
        count.state = 'APLICADO';
        count.closedAt = new Date();
        count.closedByUserId = actorUserId;
        count.result = result;
        await this.connection.getRepository(ctx, WarehouseCount).save(count);
        return this.summary(ctx, count);
    }

    private async summary(ctx: RequestContext, count: WarehouseCount) {
        const shelf = await this.connection.getRepository(ctx, WarehouseShelf).findOne({ where: { id: count.shelfId } });
        const scanned = await this.connection.getRepository(ctx, WarehouseCountScan).count({ where: { countId: Number(count.id) } });
        const open = count.state === 'ABIERTO';
        const comparison = open ? await this.compare(ctx, count) : null;
        return {
            id: String(count.id), shelfId: String(count.shelfId), shelfCode: shelf?.code ?? '', state: count.state, createdAt: count.createdAt, closedAt: count.closedAt,
            // ECOMM-205: el QR de la percha, para traer con un clic los pares mal ubicados.
            shelfScanCode: shelf?.scanCode ?? '',
            scanned, expected: comparison?.expected ?? 0, counted: comparison?.counted ?? 0,
            missing: comparison?.missing.map(({ pairId: _pairId, ...row }) => row) ?? [], extra: comparison?.extra.map(({ pairId: _pairId, ...row }) => row) ?? [],
            unserialized: comparison?.unserialized ?? [],
            result: count.result ? JSON.stringify(count.result) : null,
        };
    }

    /**
     * Compara lo leído con lo registrado en la percha. Esperados: pares en percha en esa ubicación. Los pares sin QR de la
     * percha no se pueden comprobar por escaneo y se informan aparte.
     */
    private async compare(ctx: RequestContext, count: WarehouseCount) {
        const rows: Array<{ pairId: number | null; code: string; sku: string; state: PairState | null; stockLocationId: number | null; scanned: boolean }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT p.id AS "pairId", c.code, v.sku, p.state, p."stockLocationId", true AS scanned
               FROM warehouse_count_scan s JOIN label_code c ON c.id = s."labelCodeId" JOIN product_variant v ON v.id = c."productVariantId"
               LEFT JOIN warehouse_pair p ON p."labelCodeId" = c.id
              WHERE s."countId" = $1
             UNION ALL
             SELECT p.id, c.code, v.sku, p.state, p."stockLocationId", false
               FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId" JOIN product_variant v ON v.id = p."productVariantId"
              WHERE p."stockLocationId" = $2 AND p.state = 'EN_PERCHA' AND p."channelId" = $3
                AND NOT EXISTS (SELECT 1 FROM warehouse_count_scan s WHERE s."countId" = $1 AND s."labelCodeId" = p."labelCodeId")
              ORDER BY 3, 2`, [Number(count.id), count.stockLocationId, Number(ctx.channelId)]);
        const names = await this.locationNames(ctx, rows.map(row => row.stockLocationId));
        const lines = rows.map(row => ({
            pairId: row.pairId == null ? null : Number(row.pairId), code: row.code, sku: row.sku, state: row.state,
            location: row.stockLocationId == null ? null : names.get(Number(row.stockLocationId)) ?? null,
            action: this.action(count, row.pairId == null ? null : { state: row.state!, stockLocationId: row.stockLocationId == null ? null : Number(row.stockLocationId) }, row.scanned),
        }));
        const pending: Array<{ sku: string; pending: number }> = await this.connection.getRepository(ctx, WarehousePair).query(
            `SELECT v.sku, (l."stockOnHand" - COALESCE((SELECT count(*) FROM warehouse_pair p WHERE p."stockLocationId" = l."stockLocationId" AND p."productVariantId" = l."productVariantId"
                    AND p.state IN ('EN_PERCHA', 'ALISTADO')), 0))::int AS pending
               FROM stock_level l JOIN product_variant v ON v.id = l."productVariantId"
              WHERE l."stockLocationId" = $1 AND l."stockOnHand" > 0 ORDER BY v.sku`, [count.stockLocationId]);
        return {
            expected: lines.filter(line => line.action === 'CONTADO' || line.action === 'FALTA').length,
            counted: lines.filter(line => line.action === 'CONTADO').length,
            missing: lines.filter(line => line.action === 'FALTA'),
            extra: lines.filter(line => line.action !== 'CONTADO' && line.action !== 'FALTA'),
            unserialized: pending.filter(row => Number(row.pending) > 0).map(row => ({ sku: row.sku, pending: Number(row.pending) })),
        };
    }

    private action(count: WarehouseCount, pair: { state: PairState; stockLocationId: number | null } | null, scanned: boolean): CountAction {
        const here = pair?.state === 'EN_PERCHA' && pair.stockLocationId === count.stockLocationId;
        if (!scanned) return 'FALTA';
        if (here) return 'CONTADO';
        if (pair?.state === 'PERDIDO') return 'ENCONTRADO';
        if (pair?.state === 'EN_PERCHA' || pair?.state === 'EN_RECEPCION') return 'MOVER';
        return 'REVISAR';
    }

    /** Descuenta un par de su ubicación (−1) y lo deja perdido o anulado. Rechaza dejar menos pares que los reservados. */
    private async removeOne(ctx: RequestContext, pair: WarehousePair, state: 'PERDIDO' | 'ANULADO', type: string, reason: string, reasonCode: KardexReason) {
        const location = pair.stockLocationId;
        if (location == null) throw new UserInputError('El par no tiene ubicación registrada.');
        await this.warehouse.lockStock(ctx, [[pair.productVariantId, location]]);
        const level = await this.level(ctx, pair.productVariantId, location);
        if (!level || level.stockOnHand - 1 < level.stockAllocated) throw new UserInputError('Los pares de esta percha están reservados para pedidos: alista o libera esos pedidos antes de dar de baja el par.');
        const movements = await this.warehouse.adjustStock(ctx, pair.productVariantId, location, level.stockOnHand - 1);
        for (const movement of movements) await this.warehouse.record(ctx, movement.id, state === 'PERDIDO' ? 'PAR_PERDIDO' : 'PAR_ANULADO', reason, reasonCode);
        await this.pairs.transition(ctx, pair, { state, stockLocationId: null }, { type, actorUserId: Number(ctx.activeUserId), note: reason, stockMovementId: movements[0] ? Number(movements[0].id) : null });
    }

    private async lockPair(ctx: RequestContext, code: string) {
        const label = await this.labelCodes.resolve(ctx, code);
        const pair = await this.pairs.lock(ctx, label.id);
        if (!pair) throw new UserInputError('Esta etiqueta no tiene un par registrado en Bodega: se imprimió sin un ingreso o es de stock anterior. Serializa ese stock en «Pares sin QR».');
        return { label, pair };
    }

    private async findCount(ctx: RequestContext, id: ID, lock = false) {
        const count = await this.connection.getRepository(ctx, WarehouseCount).findOne({ where: { id: Number(id), channelId: Number(ctx.channelId) }, ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}) });
        if (!count) throw new UserInputError('El conteo no existe en este almacén.');
        return count;
    }

    private level(ctx: RequestContext, variantId: ID, locationId: ID) {
        return this.connection.getRepository(ctx, StockLevel).findOne({ where: { productVariantId: variantId, stockLocationId: locationId } });
    }

    private async change(ctx: RequestContext, code: string, pair: WarehousePair, repeated: boolean, message: string) {
        const variant = await this.warehouse.variant(ctx, pair.productVariantId);
        return { code, sku: variant.sku, state: pair.state, location: await this.locationName(ctx, pair.stockLocationId), repeated, message };
    }

    private async locationName(ctx: RequestContext, locationId: number | null) {
        return locationId == null ? null : (await this.locationNames(ctx, [locationId])).get(locationId) ?? null;
    }

    /** Nombre corto de cada ubicación: el código de la percha, RECEPCION o CUARENTENA. */
    private async locationNames(ctx: RequestContext, ids: Array<number | null>) {
        const unique = [...new Set(ids.filter((value): value is number => value != null).map(Number))];
        const names = new Map<number, string>();
        if (!unique.length) return names;
        const shelves = await this.connection.getRepository(ctx, WarehouseShelf).find({ where: { stockLocation: { id: In(unique) } }, relations: ['stockLocation'] });
        for (const shelf of shelves) names.set(Number(shelf.stockLocation.id), shelf.code);
        const areas = await this.connection.getRepository(ctx, WarehouseReceptionArea).find({ where: { stockLocationId: In(unique) } });
        for (const area of areas) names.set(area.stockLocationId, area.kind);
        return names;
    }

    private isolatedState(value: string): IsolatedState {
        if (!(ISOLATED_STATES as readonly string[]).includes(value)) throw new UserInputError('Elige cuarentena, dañado o impar.');
        return value as IsolatedState;
    }

    private reason(value: string, message: string) {
        const reason = (value || '').trim();
        if (reason.length < 4 || reason.length > 400) throw new UserInputError(message);
        return reason;
    }

    /** El traslado rechaza mover pares reservados; aquí se explica qué hacer. */
    private reservedError(error: unknown, action: string) {
        if (error instanceof UserInputError && /reservas/.test(error.message)) {
            return new UserInputError(`Todos los pares de esta percha están reservados para pedidos: no se puede ${action} sin dejar un pedido sin par. Libera o alista esos pedidos primero.`);
        }
        return error;
    }
}

