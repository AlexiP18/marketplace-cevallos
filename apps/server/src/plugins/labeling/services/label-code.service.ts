import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { normalizeScannedCode } from '../../shared/scanned-code';
import { LabelCode } from '../entities/label-code.entity';
import { LabelPrint } from '../entities/label-print.entity';

const REPLACED = 'Este QR fue reemplazado porque su etiqueta estaba dañada. Usa la etiqueta nueva del par.';

@Injectable()
export class LabelCodeService {
    constructor(private connection: TransactionalConnection) {}
    async issue(ctx: RequestContext, variantId: ID, batchId: string, pairIndex: number) {
        const repo = this.connection.getRepository(ctx, LabelCode);
        await repo.createQueryBuilder().insert().values({ code: `SBX1:${randomUUID()}`, batchId, pairIndex, productVariantId: Number(variantId), channelId: Number(ctx.channelId), ready: false })
            .onConflict('("batchId", "pairIndex") DO NOTHING').execute();
        const code = await repo.findOneByOrFail({ batchId, pairIndex });
        if (code.productVariantId !== Number(variantId) || code.channelId !== Number(ctx.channelId)) throw new Error('El lote no corresponde a esta variante o almacén.');
        return code.code;
    }
    /**
     * ECOMM-142: los códigos de varios pares de una variante en dos consultas (antes, dos por par). Igual que `issue`, se
     * puede repetir: si el trabajo se reintenta, devuelve los mismos códigos.
     */
    async issueMany(ctx: RequestContext, variantId: ID, batchId: string, fromIndex: number, count: number, ready = false) {
        if (count <= 0) return [];
        const repo = this.connection.getRepository(ctx, LabelCode);
        const values = Array.from({ length: count }, (_, offset) => ({ code: `SBX1:${randomUUID()}`, batchId, pairIndex: fromIndex + offset, productVariantId: Number(variantId), channelId: Number(ctx.channelId), ready }));
        await repo.createQueryBuilder().insert().values(values).onConflict('("batchId", "pairIndex") DO NOTHING').execute();
        const codes = await repo.createQueryBuilder('code').where('code.batchId = :batchId AND code.pairIndex BETWEEN :from AND :to', { batchId, from: fromIndex, to: fromIndex + count - 1 }).orderBy('code.pairIndex', 'ASC').getMany();
        if (codes.length !== count || codes.some(code => code.productVariantId !== Number(variantId) || code.channelId !== Number(ctx.channelId))) throw new Error('El lote no corresponde a esta variante o almacén.');
        // ECOMM-202: al reimprimir un ingreso, un QR reemplazado sale con el código vigente de su par.
        if (codes.some(code => code.voidedAt)) return Promise.all(codes.map(async code => code.voidedAt ? (await this.current(ctx, code)).code : code.code));
        return codes.map(code => code.code);
    }
    /**
     * ECOMM-200: códigos de un lote ya emitido, en orden de par. Sirve para dar a cada código su par y para imprimir de
     * nuevo un ingreso con los mismos QR.
     */
    listBatch(ctx: RequestContext, batchId: string) {
        return this.connection.getRepository(ctx, LabelCode).find({ where: { batchId, channelId: Number(ctx.channelId) }, order: { pairIndex: 'ASC' } });
    }
    /** ECOMM-200: variante y cantidad de códigos de un lote del canal activo, o `null` si el lote no existe. */
    async batchSummary(ctx: RequestContext, batchId: string) {
        const [row] = await this.connection.getRepository(ctx, LabelCode).query(
            'SELECT "productVariantId" AS "variantId", count(*)::int AS count FROM label_code WHERE "batchId" = $1 AND "channelId" = $2 GROUP BY "productVariantId"', [batchId, Number(ctx.channelId)]);
        return row ? { variantId: String(row.variantId), count: Number(row.count) } : null;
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
        const [row] = await repo.query(
            `INSERT INTO label_code ("code", "batchId", "pairIndex", "productVariantId", "channelId", "ready") VALUES ($1, $2, $3, $4, $5, true) RETURNING id`,
            [`SBX1:${randomUUID()}`, batchId, pairIndex, old.productVariantId, old.channelId]);
        await repo.query(`UPDATE label_code SET "voidedAt" = now(), "replacedById" = $1, "updatedAt" = now() WHERE id = $2 AND "voidedAt" IS NULL`, [row.id, old.id]);
        return repo.findOneByOrFail({ id: row.id });
    }

    async complete(ctx: RequestContext, batchId: string) {
        await this.connection.getRepository(ctx, LabelCode).update({ batchId, channelId: Number(ctx.channelId) }, { ready: true });
    }
    /** Consulta de solo lectura (sin bloqueo): identifica la variante de una etiqueta emitida en el canal activo. */
    async find(ctx: RequestContext, value: string) {
        const code = LabelCodeService.normalize(value);
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { code, channelId: Number(ctx.channelId), ready: true } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        if (label.voidedAt) throw new UserInputError(REPLACED);
        return label;
    }
    /** ECOMM-202: como `resolve`, pero devuelve también un QR ya reemplazado (para repetir un reemplazo sin error). */
    async resolveAny(ctx: RequestContext, value: string) {
        const code = LabelCodeService.normalize(value);
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { code, channelId: Number(ctx.channelId), ready: true }, lock: { mode: 'pessimistic_write' } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        return label;
    }
    private static normalize(value: string) {
        const code = normalizeScannedCode(value).toLowerCase().replace(/^sbx1:/, 'SBX1:');
        if (!/^SBX1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(code)) throw new UserInputError('Usa una etiqueta QR emitida por el sistema. Las etiquetas anteriores deben regenerarse.');
        return code;
    }
    async resolve(ctx: RequestContext, value: string) {
        const code = LabelCodeService.normalize(value);
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { code, channelId: Number(ctx.channelId), ready: true }, lock: { mode: 'pessimistic_write' } });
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
