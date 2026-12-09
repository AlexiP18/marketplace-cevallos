import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { randomUUID } from 'node:crypto';
import { LabelCode } from '../entities/label-code.entity';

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
    async complete(ctx: RequestContext, batchId: string) {
        await this.connection.getRepository(ctx, LabelCode).update({ batchId, channelId: Number(ctx.channelId) }, { ready: true });
    }
    /** Consulta de solo lectura (sin bloqueo): identifica la variante de una etiqueta emitida en el canal activo. */
    async find(ctx: RequestContext, value: string) {
        const code = LabelCodeService.normalize(value);
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { code, channelId: Number(ctx.channelId), ready: true } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        return label;
    }
    private static normalize(value: string) {
        const code = value.trim().toLowerCase().replace(/^sbx1:/, 'SBX1:');
        if (!/^SBX1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(code)) throw new UserInputError('Usa una etiqueta QR emitida por el sistema. Las etiquetas anteriores deben regenerarse.');
        return code;
    }
    async resolve(ctx: RequestContext, value: string) {
        const code = LabelCodeService.normalize(value);
        const label = await this.connection.getRepository(ctx, LabelCode).findOne({ where: { code, channelId: Number(ctx.channelId), ready: true }, lock: { mode: 'pessimistic_write' } });
        if (!label) throw new UserInputError('La etiqueta no está emitida o no pertenece a este almacén.');
        return label;
    }
}
