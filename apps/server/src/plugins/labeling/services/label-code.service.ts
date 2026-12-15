import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomInt, randomUUID } from 'node:crypto';
import { BOX_BARCODE_PREVIEW, boxBarcodeFrom, parseShortBarcode } from '../../shared/box-barcode';
import { normalizeScannedCode } from '../../shared/scanned-code';
import { IN_STOCK_SQL } from '../../warehouse/pair-states';
import { LabelCode } from '../entities/label-code.entity';
import { LabelPrint } from '../entities/label-print.entity';

const REPLACED = 'Este QR fue reemplazado porque su etiqueta estaba dañada. Usa la etiqueta nueva del par.';
export const NOT_A_BOX = 'Ese código no identifica una caja. Lee la etiqueta QR emitida por el sistema o su código de barras. En las etiquetas anteriores, el código de barras lleva el SKU y solo dice la variante: lee el QR de esa etiqueta.';
const DAMAGED = 'El código de barras no se leyó completo: vuelve a leerlo o lee el QR de la misma etiqueta.';
const SHELF_NOT_BOX = 'Ese código de barras es de una percha, no de una caja. Lee la etiqueta de la caja.';

/**
 * ECOMM-212: pares de un ingreso que llevan etiqueta: todos menos los anulados o solo los que esperan percha.
 * ECOMM-223: salvo en una reimpresión, solo los que nunca se imprimieron (`c` es su `label_code`).
 */
const receiptPairs = (onlyReception: boolean, reprint = false) => `${onlyReception ? `p.state = 'EN_RECEPCION'` : `p.state <> 'ANULADO'`}${reprint ? '' : ` AND c."printedAt" IS NULL`}`;

/** ECOMM-223: lo que sale en un PDF de etiquetas y se anota como impreso al descargarlo o imprimirlo. */
export type LabelPrintPlan = { codes: number[]; batches: string[]; prints: Array<[string, number]>; reprint: boolean };
export const ALREADY_PRINTED = 'Estas etiquetas ya se imprimieron. Solo el administrador puede reimprimirlas, desde «Ingresos con QR» en Recepción y perchas.';

/** ECOMM-207: código de barras al azar para una caja; nunca el del ejemplo del lienzo. */
function newBarcode(): string {
    const code = boxBarcodeFrom(String(randomInt(0, 100_000_000_000)).padStart(11, '0'));
    return code === BOX_BARCODE_PREVIEW ? newBarcode() : code;
}

/**
 * ECOMM-207: un código de barras al azar puede repetir uno existente (muy improbable). Las escrituras usan
 * `ON CONFLICT DO NOTHING`, que no aborta la transacción, y se repiten con otro código hasta `BARCODE_ATTEMPTS` veces.
 */
const BARCODE_ATTEMPTS = 5;
const BARCODE_FAILED = 'No se pudo emitir un código de barras único para la caja. Vuelve a intentarlo.';

@Injectable()
export class LabelCodeService {
    constructor(private connection: TransactionalConnection) {}
    async issue(ctx: RequestContext, variantId: ID, batchId: string, pairIndex: number) {
        const repo = this.connection.getRepository(ctx, LabelCode);
        let code: LabelCode | null = null;
        for (let attempt = 0; !code && attempt < BARCODE_ATTEMPTS; attempt++) {
            await repo.createQueryBuilder().insert().values({ code: `SBX1:${randomUUID()}`, barcode: newBarcode(), batchId, pairIndex, productVariantId: Number(variantId), channelId: Number(ctx.channelId), ready: false })
                .onConflict('DO NOTHING').execute();
            code = await repo.findOneBy({ batchId, pairIndex });
        }
        if (!code) throw new Error(BARCODE_FAILED);
        if (code.productVariantId !== Number(variantId) || code.channelId !== Number(ctx.channelId)) throw new Error('El lote no corresponde a esta variante o almacén.');
        return code.code;
    }
    /**
     * ECOMM-142: los códigos de varios pares de una variante en dos consultas (antes, dos por par). Igual que `issue`, se
     * puede repetir: si el trabajo se reintenta, devuelve los mismos códigos.
     */
    async issueMany(ctx: RequestContext, variantId: ID, batchId: string, fromIndex: number, count: number, ready = false) {
        return (await this.issueCurrent(ctx, variantId, batchId, fromIndex, count, ready)).map(code => code.code);
    }
    /**
     * ECOMM-207: como `issueMany`, pero con el código de barras corto de cada caja (`SBC`), el del código vigente: un QR
     * reemplazado imprime también el código de barras del reemplazo.
     */
    async issueLabels(ctx: RequestContext, variantId: ID, batchId: string, fromIndex: number, count: number, ready = false): Promise<Array<{ code: string; barcode: string }>> {
        const codes = await this.issueCurrent(ctx, variantId, batchId, fromIndex, count, ready);
        return Promise.all(codes.map(async code => ({ code: code.code, barcode: code.barcode ?? await this.assignBarcode(ctx, code.id) })));
    }
    /** ECOMM-207: un código emitido antes de ECOMM-207 recibe su código de barras la primera vez que se reimprime. */
    private async assignBarcode(ctx: RequestContext, id: ID) {
        const repo = this.connection.getRepository(ctx, LabelCode);
        for (let attempt = 0; attempt < BARCODE_ATTEMPTS; attempt++) {
            await repo.query(`UPDATE label_code SET "barcode" = $1, "updatedAt" = now() WHERE id = $2 AND "barcode" IS NULL AND NOT EXISTS (SELECT 1 FROM label_code WHERE "barcode" = $1)`, [newBarcode(), Number(id)]);
            const { barcode } = await repo.findOneByOrFail({ id });
            if (barcode) return barcode;
        }
        throw new Error(BARCODE_FAILED);
    }
    private async issueCurrent(ctx: RequestContext, variantId: ID, batchId: string, fromIndex: number, count: number, ready: boolean): Promise<LabelCode[]> {
        if (count <= 0) return [];
        const repo = this.connection.getRepository(ctx, LabelCode);
        // ECOMM-207: cada caja recibe también su código de barras; un reintento conserva el que ya tenía. Los pares que no
        // se insertaron porque su código de barras se repitió se insertan de nuevo con otro.
        const read = () => repo.createQueryBuilder('code').where('code.batchId = :batchId AND code.pairIndex BETWEEN :from AND :to', { batchId, from: fromIndex, to: fromIndex + count - 1 }).orderBy('code.pairIndex', 'ASC').getMany();
        let missing = Array.from({ length: count }, (_, offset) => fromIndex + offset);
        let codes: LabelCode[] = [];
        for (let attempt = 0; missing.length && attempt < BARCODE_ATTEMPTS; attempt++) {
            await repo.createQueryBuilder().insert()
                .values(missing.map(pairIndex => ({ code: `SBX1:${randomUUID()}`, barcode: newBarcode(), batchId, pairIndex, productVariantId: Number(variantId), channelId: Number(ctx.channelId), ready })))
                .onConflict('DO NOTHING').execute();
            codes = await read();
            missing = missing.filter(pairIndex => !codes.some(code => code.pairIndex === pairIndex));
        }
        if (codes.length !== count || codes.some(code => code.productVariantId !== Number(variantId) || code.channelId !== Number(ctx.channelId))) throw new Error('El lote no corresponde a esta variante o almacén.');
        // ECOMM-202: al reimprimir un ingreso, un QR reemplazado sale con el código vigente de su par.
        return codes.some(code => code.voidedAt) ? Promise.all(codes.map(code => code.voidedAt ? this.current(ctx, code) : code)) : codes;
    }
    /**
     * ECOMM-200: códigos de un lote ya emitido, en orden de par. Sirve para dar a cada código su par y para imprimir de
     * nuevo un ingreso con los mismos QR.
     */
    listBatch(ctx: RequestContext, batchId: string) {
        return this.connection.getRepository(ctx, LabelCode).find({ where: { batchId, channelId: Number(ctx.channelId) }, order: { pairIndex: 'ASC' } });
    }
    /**
     * ECOMM-200: variante y cantidad de códigos de un lote del canal activo, o `null` si el lote no existe. ECOMM-212: si
     * el lote es de un ingreso de Bodega, cuenta sus pares sin los anulados (con `onlyReception`, solo los que no tienen
     * percha).
     */
    async batchSummary(ctx: RequestContext, batchId: string, onlyReception = false, reprint = true) {
        const [receipt] = await this.connection.getRepository(ctx, LabelCode).query(
            `SELECT r."productVariantId" AS "variantId", count(c.id)::int AS count
               FROM warehouse_receipt r LEFT JOIN (warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId") ON p."receiptId" = r.id AND ${receiptPairs(onlyReception, reprint)}
              WHERE r."labelBatchId" = $1 AND r."channelId" = $2 GROUP BY 1`, [batchId, Number(ctx.channelId)]);
        if (receipt) return { variantId: String(receipt.variantId), count: Number(receipt.count) };
        // Un lote que no es de un ingreso (el de un reemplazo de QR) se imprime entero o no se imprime.
        const [row] = await this.connection.getRepository(ctx, LabelCode).query(
            `SELECT "productVariantId" AS "variantId", count(*)::int AS count FROM label_code WHERE "batchId" = $1 AND "channelId" = $2${reprint ? '' : ` AND "printedAt" IS NULL`} GROUP BY "productVariantId"`, [batchId, Number(ctx.channelId)]);
        return row ? { variantId: String(row.variantId), count: Number(row.count) } : null;
    }
    /**
     * ECOMM-212: códigos vigentes de los pares de un ingreso, en orden, sin los anulados (con `onlyReception`, solo los
     * que no tienen percha). `null` si el lote no es de un ingreso (por ejemplo, el de un reemplazo de QR).
     */
    async receiptLabels(ctx: RequestContext, batchId: string, onlyReception: boolean, count: number, reprint = true): Promise<Array<{ id: number; code: string; barcode: string }> | null> {
        const repo = this.connection.getRepository(ctx, LabelCode);
        const [receipt] = await repo.query('SELECT id FROM warehouse_receipt WHERE "labelBatchId" = $1 AND "channelId" = $2', [batchId, Number(ctx.channelId)]);
        if (!receipt) return null;
        const rows: Array<{ id: number; code: string; barcode: string | null }> = await repo.query(
            `SELECT c.id, c.code, c.barcode FROM warehouse_pair p JOIN label_code c ON c.id = p."labelCodeId"
              WHERE p."receiptId" = $1 AND ${receiptPairs(onlyReception, reprint)} ORDER BY p.id LIMIT $2`, [Number(receipt.id), count]);
        return Promise.all(rows.map(async row => ({ id: Number(row.id), code: row.code, barcode: row.barcode ?? await this.assignBarcode(ctx, Number(row.id)) })));
    }
    /** ECOMM-202: el código vigente que reemplaza a uno anulado (sigue la cadena si se reemplazó más de una vez). */
    async current(ctx: RequestContext, label: LabelCode) {
        const repo = this.connection.getRepository(ctx, LabelCode);
        let code = label;
        for (let step = 0; code.voidedAt && code.replacedById && step < 100; step++) code = await repo.findOneByOrFail({ id: code.replacedById });
        if (code.voidedAt) throw new Error('El QR reemplazado no tiene un código vigente.');
        return code;
    }

    /**
     * ECOMM-202: emite un QR nuevo, ya escaneable, para reemplazar uno dañado y anula el anterior con el enlace al nuevo.
     * El nuevo va en `batchId`, el lote de la reimpresión, en la posición `pairIndex`.
     */
    async reissue(ctx: RequestContext, old: LabelCode, batchId: string, pairIndex: number) {
        if (old.voidedAt) throw new UserInputError(REPLACED);
        const repo = this.connection.getRepository(ctx, LabelCode);
        let row: { id: number } | undefined;
        for (let attempt = 0; !row && attempt < BARCODE_ATTEMPTS; attempt++) {
            [row] = await repo.query(
                `INSERT INTO label_code ("code", "barcode", "batchId", "pairIndex", "productVariantId", "channelId", "ready") VALUES ($1, $2, $3, $4, $5, $6, true) ON CONFLICT DO NOTHING RETURNING id`,
                [`SBX1:${randomUUID()}`, newBarcode(), batchId, pairIndex, old.productVariantId, old.channelId]);
        }
        if (!row) throw new Error(BARCODE_FAILED);
        await repo.query(`UPDATE label_code SET "voidedAt" = now(), "replacedById" = $1, "updatedAt" = now() WHERE id = $2 AND "voidedAt" IS NULL`, [row.id, old.id]);
        return repo.findOneByOrFail({ id: row.id });
    }

    /**
     * ECOMM-208: cajas de Bodega con etiqueta, por variante de un producto: las que están en el almacén (IN_STOCK_STATES)
     * con su código vigente, y cuántas nunca se imprimieron. Consulta de lectura que une Etiquetas con los pares de Bodega
     * (documentada en docs/architecture.md).
     */
    async pairStock(ctx: RequestContext, productId: ID): Promise<Array<{ variantId: string; boxes: number; unprinted: number }>> {
        const rows: Array<{ variantId: number; boxes: number; unprinted: number }> = await this.connection.getRepository(ctx, LabelCode).query(
            `SELECT p."productVariantId" AS "variantId", count(*)::int AS boxes, count(*) FILTER (WHERE c."printedAt" IS NULL)::int AS unprinted
               FROM warehouse_pair p
               JOIN label_code c ON c.id = p."labelCodeId" AND c."channelId" = p."channelId" AND c."voidedAt" IS NULL
               JOIN product_variant v ON v.id = p."productVariantId" AND v."deletedAt" IS NULL
              WHERE p."channelId" = $1 AND v."productId" = $2 AND p.state IN (${IN_STOCK_SQL})
              GROUP BY 1`, [Number(ctx.channelId), Number(productId)]);
        return rows.map(row => ({ variantId: String(row.variantId), boxes: Number(row.boxes), unprinted: Number(row.unprinted) }));
    }

    /**
     * ECOMM-208: códigos de las cajas de Bodega de una variante para imprimirlos: primero las que nunca se imprimieron.
     * Con `onlyUnprinted`, solo esas. Un código anterior a ECOMM-207 recibe aquí su código de barras.
     */
    async pairLabels(ctx: RequestContext, variantId: ID, onlyUnprinted: boolean, count: number): Promise<Array<{ id: number; code: string; barcode: string }>> {
        const rows: Array<{ id: number; code: string; barcode: string | null }> = await this.connection.getRepository(ctx, LabelCode).query(
            `SELECT c.id, c.code, c.barcode
               FROM warehouse_pair p
               JOIN label_code c ON c.id = p."labelCodeId" AND c."channelId" = p."channelId" AND c."voidedAt" IS NULL
              WHERE p."channelId" = $1 AND p."productVariantId" = $2 AND p.state IN (${IN_STOCK_SQL})${onlyUnprinted ? ' AND c."printedAt" IS NULL' : ''}
              ORDER BY c."printedAt" NULLS FIRST, p.id
              LIMIT $3`, [Number(ctx.channelId), Number(variantId), count]);
        return Promise.all(rows.map(async row => ({ id: Number(row.id), code: row.code, barcode: row.barcode ?? await this.assignBarcode(ctx, Number(row.id)) })));
    }

    /** ECOMM-208: cuántas cajas de Bodega de la variante se pueden imprimir (solo lectura, para validar el pedido). */
    async pairCount(ctx: RequestContext, variantId: ID, onlyUnprinted: boolean): Promise<number> {
        const [row] = await this.connection.getRepository(ctx, LabelCode).query(
            `SELECT count(*)::int AS count
               FROM warehouse_pair p
               JOIN label_code c ON c.id = p."labelCodeId" AND c."channelId" = p."channelId" AND c."voidedAt" IS NULL
              WHERE p."channelId" = $1 AND p."productVariantId" = $2 AND p.state IN (${IN_STOCK_SQL})${onlyUnprinted ? ' AND c."printedAt" IS NULL' : ''}`, [Number(ctx.channelId), Number(variantId)]);
        return Number(row?.count ?? 0);
    }

    /** ECOMM-208: anota la primera impresión de esos códigos (una reimpresión no cambia la fecha). */
    async markPrinted(ctx: RequestContext, codeIds: number[]) {
        if (!codeIds.length) return;
        await this.connection.getRepository(ctx, LabelCode).query(
            `UPDATE label_code SET "printedAt" = now() WHERE id = ANY($1::int[]) AND "channelId" = $2 AND "printedAt" IS NULL`, [codeIds, Number(ctx.channelId)]);
    }

    /** ECOMM-208: como `markPrinted`, para los códigos de los ingresos que salieron en un PDF. */
    async markBatchesPrinted(ctx: RequestContext, batchIds: string[]) {
        if (!batchIds.length) return;
        await this.connection.getRepository(ctx, LabelCode).query(
            `UPDATE label_code SET "printedAt" = now() WHERE "batchId" = ANY($1::uuid[]) AND "channelId" = $2 AND "printedAt" IS NULL`, [batchIds, Number(ctx.channelId)]);
    }

    /**
     * ECOMM-223: anota como impresas las etiquetas de un PDF cuando se descarga o se imprime, y deja el registro de quién y
     * cuándo. La vista previa no cuenta. Si otra persona imprimió alguna mientras tanto, no anota nada: la transacción se
     * deshace con el error.
     */
    async confirmPrint(ctx: RequestContext, plan: LabelPrintPlan) {
        const repo = this.connection.getRepository(ctx, LabelCode);
        const channelId = Number(ctx.channelId);
        if (!plan.reprint) {
            // FOR UPDATE: quien llega segundo espera y ya no encuentra los códigos sin imprimir.
            const codes = plan.codes.length ? await repo.query(`SELECT id FROM label_code WHERE id = ANY($1::int[]) AND "channelId" = $2 AND "printedAt" IS NULL FOR UPDATE`, [plan.codes, channelId]) : [];
            const batches: Array<{ batchId: string }> = plan.batches.length ? await repo.query(`SELECT "batchId" FROM label_code WHERE "batchId" = ANY($1::uuid[]) AND "channelId" = $2 AND "printedAt" IS NULL FOR UPDATE`, [plan.batches, channelId]) : [];
            if (codes.length !== plan.codes.length || new Set(batches.map(row => row.batchId)).size !== plan.batches.length) throw new UserInputError(ALREADY_PRINTED);
        }
        await this.markPrinted(ctx, plan.codes);
        await this.markBatchesPrinted(ctx, plan.batches);
        for (const [batchId, labels] of plan.prints) if (labels > 0) await this.recordPrint(ctx, batchId, labels);
    }

    /** ECOMM-223: un PDF se confirma de a uno; el segundo intento espera al primero y lo encuentra confirmado. */
    async lockPrintJob(ctx: RequestContext, jobId: string) {
        await this.connection.getRepository(ctx, LabelCode).query('SELECT pg_advisory_xact_lock(17917766, hashtext($1))', [jobId]);
    }

    async complete(ctx: RequestContext, batchId: string) {
        await this.connection.getRepository(ctx, LabelCode).update({ batchId, channelId: Number(ctx.channelId) }, { ready: true });
    }
    /** Consulta de solo lectura (sin bloqueo): identifica la variante de una etiqueta emitida en el canal activo. */
    async find(ctx: RequestContext, value: string) {
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { ...LabelCodeService.lookup(value), channelId: Number(ctx.channelId), ready: true } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        if (label.voidedAt) throw new UserInputError(REPLACED);
        return label;
    }
    /** ECOMM-202: como `resolve`, pero devuelve también un QR ya reemplazado (para repetir un reemplazo sin error). */
    async resolveAny(ctx: RequestContext, value: string) {
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { ...LabelCodeService.lookup(value), channelId: Number(ctx.channelId), ready: true }, lock: { mode: 'pessimistic_write' } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        return label;
    }
    /** ECOMM-207: lo leído de la caja, su QR (`SBX1:`) o su código de barras corto (`SBC`). */
    private static lookup(value: string): { code: string } | { barcode: string } {
        const short = parseShortBarcode(normalizeScannedCode(value));
        if (short?.kind === 'box') return { barcode: short.code };
        if (short?.kind === 'damaged') throw new UserInputError(DAMAGED);
        if (short?.kind === 'shelf') throw new UserInputError(SHELF_NOT_BOX);
        return { code: LabelCodeService.normalize(value) };
    }
    private static normalize(value: string) {
        const code = normalizeScannedCode(value).toLowerCase().replace(/^sbx1:/, 'SBX1:');
        if (!/^SBX1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(code)) throw new UserInputError(NOT_A_BOX);
        return code;
    }
    async resolve(ctx: RequestContext, value: string) {
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { ...LabelCodeService.lookup(value), channelId: Number(ctx.channelId), ready: true }, lock: { mode: 'pessimistic_write' } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        if (label.voidedAt) throw new UserInputError(REPLACED);
        return label;
    }

    /**
     * ECOMM-205: deja constancia de una impresión de un lote ya emitido (quién y cuándo). La primera es la impresión del
     * ingreso; las siguientes son reimpresiones con los mismos QR.
     */
    async recordPrint(ctx: RequestContext, batchId: string, labels: number) {
        await this.connection.getRepository(ctx, LabelPrint).insert(new LabelPrint({ channelId: Number(ctx.channelId), batchId, actorUserId: Number(ctx.activeUserId), labels }));
    }

    /**
     * ECOMM-205: impresiones de varios lotes del canal activo, de la más antigua a la más reciente, con el nombre de quien
     * las pidió. Bodega lo usa para el historial del par y la lista de ingresos.
     */
    async prints(ctx: RequestContext, batchIds: string[]) {
        if (!batchIds.length) return [];
        const rows: Array<{ batchId: string; createdAt: Date; labels: number; actorName: string | null }> = await this.connection.getRepository(ctx, LabelPrint).query(
            `SELECT p."batchId", p."createdAt", p.labels,
                    COALESCE(NULLIF(trim(concat(a."firstName", ' ', a."lastName")), ''), u.identifier) AS "actorName"
               FROM label_print p
               LEFT JOIN "user" u ON u.id = p."actorUserId"
               LEFT JOIN administrator a ON a."userId" = u.id
              WHERE p."channelId" = $1 AND p."batchId" = ANY($2::uuid[])
              ORDER BY p.id`, [Number(ctx.channelId), batchIds]);
        return rows.map(row => ({ batchId: String(row.batchId), createdAt: row.createdAt, labels: Number(row.labels), actorName: row.actorName ?? '' }));
    }
}
