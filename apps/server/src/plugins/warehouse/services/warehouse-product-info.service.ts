import { Injectable } from '@nestjs/common';
import { ID, ProductVariant, RequestContext, TransactionalConnection } from '@vendure/core';
import { pickAttributes, type PickAttributes } from './pick-attributes';

/** ECOMM-212: lo que se muestra de una caja para reconocer el calzado: producto, foto y características. */
export type WarehouseProductInfo = {
    variantId: string; sku: string; productId: string; productName: string; productCode: string; variantName: string;
    attributes: PickAttributes; colorCodes: string[]; featuredAsset: { id: string; preview: string } | null;
};

/**
 * ECOMM-212: ficha de las variantes para Bodega (modal de la percha, lecturas y pares sin percha), en una sola consulta
 * para todas. Solo lectura: el nombre, las opciones, los colores y la foto son de Catálogo. La foto es la de la variante
 * o, si no tiene, la del producto. Quien la usa ya comprobó que las variantes son del almacén.
 */
@Injectable()
export class WarehouseProductInfoService {
    constructor(private connection: TransactionalConnection) {}

    async forVariants(ctx: RequestContext, variantIds: ID[]): Promise<Map<string, WarehouseProductInfo>> {
        const ids = [...new Set(variantIds.map(Number))];
        if (!ids.length) return new Map();
        const rows: Array<Record<string, any>> = await this.connection.getRepository(ctx, ProductVariant).query(
            `SELECT v.id, v.sku, p.id AS "productId", p."customFieldsCodigo" AS "productCode", v."customFieldsColores" AS colores,
                    (SELECT t.name FROM product_variant_translation t WHERE t."baseId" = v.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1) AS "variantName",
                    (SELECT t.name FROM product_translation t WHERE t."baseId" = p.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1) AS "productName",
                    a.id AS "assetId", a.preview, o.options
               FROM product_variant v
               JOIN product p ON p.id = v."productId"
               LEFT JOIN asset a ON a.id = COALESCE(v."featuredAssetId", p."featuredAssetId")
               LEFT JOIN LATERAL (
                    SELECT json_agg(json_build_object('groupCode', g.code, 'name', COALESCE(
                               (SELECT t.name FROM product_option_translation t WHERE t."baseId" = po.id ORDER BY (t."languageCode" = $2) DESC LIMIT 1), po.code)) ORDER BY po.id) AS options
                      FROM product_variant_options_product_option vo
                      JOIN product_option po ON po.id = vo."productOptionId"
                      JOIN product_option_group g ON g.id = po."groupId"
                     WHERE vo."productVariantId" = v.id) o ON true
              WHERE v.id = ANY($1::int[])`, [ids, ctx.languageCode]);
        return new Map(rows.map(row => [String(row.id), {
            variantId: String(row.id), sku: String(row.sku), productId: String(row.productId), productName: row.productName ?? '', productCode: row.productCode ?? '', variantName: row.variantName ?? row.sku,
            attributes: pickAttributes(row.options ?? []),
            colorCodes: (Array.isArray(row.colores) ? row.colores : []).map((color: { codigo?: string }) => String(color?.codigo ?? '')).filter((code: string) => /^#[0-9a-f]{6}$/i.test(code)),
            featuredAsset: row.assetId ? { id: String(row.assetId), preview: String(row.preview) } : null,
        }]));
    }

    /** Agrega a cada fila la ficha de su variante. */
    async attach<T extends { variantId: ID }>(ctx: RequestContext, rows: T[]): Promise<Array<T & { product: WarehouseProductInfo | null }>> {
        const info = await this.forVariants(ctx, rows.map(row => row.variantId));
        return rows.map(row => ({ ...row, product: info.get(String(row.variantId)) ?? null }));
    }
}
