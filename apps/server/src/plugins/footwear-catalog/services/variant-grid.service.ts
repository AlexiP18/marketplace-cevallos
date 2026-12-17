import { Injectable } from '@nestjs/common';
import { ID, Product, ProductVariant, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';

export type VariantGridRow = { id: string; sku: string; optionIds: string[]; colorCodes: string[]; stockLevels: Array<{ stockLocationId: string; stockOnHand: number; stockAllocated: number }> };

/**
 * ECOMM-212: variantes de un producto para «Gestionar variantes»: solo su SKU, sus opciones, sus tonos y su stock por ubicación, en
 * una consulta. La tabla pedía antes las variantes completas (precio, fotos, grupos de opciones…) de 100 en 100, y con
 * cientos de variantes tardaba varios segundos en abrir. El stock es el de las ubicaciones del canal activo.
 */
@Injectable()
export class VariantGridService {
    constructor(private connection: TransactionalConnection) {}

    async forProduct(ctx: RequestContext, productId: ID): Promise<VariantGridRow[]> {
        const product = await this.connection.findOneInChannel(ctx, Product, productId, ctx.channelId);
        if (!product || product.deletedAt) throw new UserInputError('El producto no pertenece a este almacén.');
        const rows: Array<{ id: number; sku: string; optionIds: number[] | null; colores: Array<{ codigo?: string } | null> | null; stockLevels: VariantGridRow['stockLevels'] | null }> = await this.connection.getRepository(ctx, ProductVariant).query(
            `SELECT v.id, v.sku, v."customFieldsColores" AS colores, o.ids AS "optionIds", s.levels AS "stockLevels"
               FROM product_variant v
               JOIN product_variant_channels_channel vc ON vc."productVariantId" = v.id AND vc."channelId" = $2
               LEFT JOIN LATERAL (SELECT array_agg(po."productOptionId" ORDER BY po."productOptionId") AS ids
                                    FROM product_variant_options_product_option po WHERE po."productVariantId" = v.id) o ON true
               LEFT JOIN LATERAL (SELECT json_agg(json_build_object('stockLocationId', l."stockLocationId"::text, 'stockOnHand', l."stockOnHand", 'stockAllocated', l."stockAllocated")) AS levels
                                    FROM stock_level l
                                   WHERE l."productVariantId" = v.id
                                     AND EXISTS (SELECT 1 FROM stock_location_channels_channel lc WHERE lc."stockLocationId" = l."stockLocationId" AND lc."channelId" = $2)) s ON true
              WHERE v."productId" = $1 AND v."deletedAt" IS NULL
              ORDER BY v.id`, [Number(product.id), Number(ctx.channelId)]);
        return rows.map(row => ({ id: String(row.id), sku: row.sku, optionIds: (row.optionIds ?? []).map(String),
            colorCodes: (Array.isArray(row.colores) ? row.colores : []).map(color => String(color?.codigo ?? '')).filter(code => /^#[0-9a-f]{6}$/i.test(code)), stockLevels: row.stockLevels ?? [] }));
    }
}
