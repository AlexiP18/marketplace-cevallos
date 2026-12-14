import { Injectable } from '@nestjs/common';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import { ID, Product, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { copyCode, normalizeProductCode, repeatedCodeMessage } from '../product-code';

/** Marca de la petición que duplica un producto: la copia recibe un código propio en lugar de rechazarse. */
export type DuplicatingContext = RequestContext & { footwearDuplicate?: boolean };

// La misma normalización de `normalizeProductCode`, en SQL.
const NORMALIZED = `lower(regexp_replace(btrim(product."customFieldsCodigo"), '\\s+', ' ', 'g'))`;

/** ECOMM-219: código del modelo sin repetir entre los productos no eliminados del almacén. */
@Injectable()
export class ProductCodeService {
    constructor(private connection: TransactionalConnection) {}

    /** Producto del almacén activo que ya usa ese código, sin contar `exceptId`. */
    async conflict(ctx: RequestContext, code: string, exceptId?: ID | null) {
        return ctx.channel.code === DEFAULT_CHANNEL_CODE ? null : this.find(ctx, code, [ctx.channelId], exceptId);
    }

    /**
     * Revisa el código de un producto recién guardado, dentro de su transacción. El bloqueo por almacén hace que dos
     * productos guardados a la vez con el mismo código no pasen los dos.
     */
    async assertUnique(ctx: RequestContext, product: Product) {
        const code = (product.customFields as { codigo?: string | null } | undefined)?.codigo ?? '';
        if (!normalizeProductCode(code)) return;
        const channels = await this.warehouseChannels(ctx, product.id);
        if (!channels.length) return;
        const repository = this.connection.getRepository(ctx, Product);
        for (const channelId of [...channels].sort()) await repository.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`footwear-product-code:${channelId}`]);
        const other = await this.find(ctx, code, channels, product.id);
        if (!other) return;
        if (!(ctx as DuplicatingContext).footwearDuplicate) throw new UserInputError(repeatedCodeMessage(code, other.name));
        const rows = await this.others(ctx, channels, product.id).select(NORMALIZED, 'code').getRawMany<{ code: string | null }>();
        const codigo = copyCode(code, new Set(rows.map(row => row.code ?? '')));
        await repository.update(product.id, { customFields: { codigo } } as never);
        (product.customFields as { codigo?: string }).codigo = codigo;
    }

    /** El canal principal reúne los productos de todos los almacenes, así que no cuenta. */
    private async warehouseChannels(ctx: RequestContext, productId: ID): Promise<ID[]> {
        const rows: Array<{ id: ID }> = await this.connection.getRepository(ctx, Product).query(
            `SELECT c.id FROM product_channels_channel pc JOIN channel c ON c.id = pc."channelId" WHERE pc."productId" = $1 AND c.code <> $2`, [productId, DEFAULT_CHANNEL_CODE]);
        return rows.map(row => row.id);
    }

    private others(ctx: RequestContext, channelIds: ID[], exceptId?: ID | null) {
        const query = this.connection.getRepository(ctx, Product).createQueryBuilder('product')
            .innerJoin('product.channels', 'channel', 'channel.id IN (:...channelIds)', { channelIds })
            .where('product.deletedAt IS NULL');
        return exceptId ? query.andWhere('product.id <> :exceptId', { exceptId }) : query;
    }

    private async find(ctx: RequestContext, code: string, channelIds: ID[], exceptId?: ID | null) {
        const normalized = normalizeProductCode(code);
        if (!normalized || !channelIds.length) return null;
        const product = await this.others(ctx, channelIds, exceptId).andWhere(`${NORMALIZED} = :code`, { code: normalized })
            .leftJoinAndSelect('product.translations', 'translation').orderBy('product.id', 'ASC').getOne();
        if (!product) return null;
        const translation = product.translations.find(item => item.languageCode === ctx.languageCode) ?? product.translations[0];
        return { id: product.id, name: translation?.name ?? String(product.id) };
    }
}
