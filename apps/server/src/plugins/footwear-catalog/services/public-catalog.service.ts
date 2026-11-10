import { Injectable } from "@nestjs/common";
import {
  ProductVariant,
  ProductVariantService,
  RequestContext,
  TransactionalConnection,
  UserInputError,
} from "@vendure/core";
import { In } from "typeorm";
import { CatalogAttribute, FootwearSearchInput } from "./catalog-attribute";

@Injectable()
export class PublicCatalogService {
  constructor(
    private catalog: CatalogAttribute,
    private connection: TransactionalConnection,
    private variants: ProductVariantService,
  ) {}
  async list(ctx: RequestContext, input: FootwearSearchInput) {
    const started = Date.now();
    if ((input.term?.length || 0) > 100 || (input.workshop?.length || 0) > 100)
      throw new UserInputError("Filtro demasiado largo.");
    const filter = {
      ...input,
      groupByProduct: false,
      publicCatalog: true,
      take: Math.min(60, Math.max(1, input.take || 60)),
      skip: Math.min(10000, Math.max(0, input.skip || 0)),
    };
    const hits = await this.catalog.getSearchResults(ctx, filter, true);
    const totalItems = await this.catalog.getTotalCount(ctx, filter, true);
    const ids = hits.map((hit) => Number(hit.productVariantId));
    const rows = ids.length
      ? await this.connection.getRepository(ctx, ProductVariant).query(
          `
            SELECT vc."productVariantId" AS id, c.code, sp."businessName" AS workshop, fa.attributes,
                ARRAY(SELECT sh.code FROM warehouse_shelf sh JOIN stock_level sl ON sl."stockLocationId"=sh."stockLocationId"
                    WHERE sh."channelId"=c.id AND sh.active AND sl."productVariantId"=vc."productVariantId" AND sl."stockOnHand">sl."stockAllocated" ORDER BY sh.code) AS shelves
            FROM product_variant_channels_channel vc JOIN seller_profile sp ON sp."channelId"=vc."channelId" AND sp.status='ACTIVE'
            JOIN channel c ON c.id=sp."channelId" JOIN footwear_catalog_attribute fa ON fa."variantId"=vc."productVariantId"
            WHERE vc."productVariantId"=ANY($1::int[])
            AND EXISTS(SELECT 1 FROM product_variant_channels_channel visible WHERE visible."productVariantId"=vc."productVariantId" AND visible."channelId"=$2)
            AND (SELECT count(*) FROM seller_profile owner JOIN product_variant_channels_channel own ON own."channelId"=owner."channelId" WHERE own."productVariantId"=vc."productVariantId")=1`,
          [ids, ctx.channelId],
        )
      : [];
    const entities = ids.length
      ? await this.connection
          .getRepository(ctx, ProductVariant)
          .find({ where: { id: In(ids) } })
      : [];
    const items = [];
    for (const hit of hits) {
      const owner = rows.find(
        (row: { id: number }) =>
          String(row.id) === String(hit.productVariantId),
      );
      const variant = entities.find(
        (entity) => String(entity.id) === String(hit.productVariantId),
      );
      if (!owner || !variant) continue;
      const available = await this.variants.getSaleableStockLevel(ctx, variant);
      const colors = (
        variant.customFields as {
          colores?: Array<{ nombre?: string; codigo?: string }>;
        }
      ).colores;
      items.push({
        id: String(hit.productVariantId),
        productId: String(hit.productId),
        sku: hit.sku,
        name: hit.productName,
        slug: hit.slug,
        image:
          hit.productVariantAsset?.preview || hit.productAsset?.preview || null,
        priceWithTax:
          "value" in hit.priceWithTax
            ? hit.priceWithTax.value
            : hit.priceWithTax.min,
        currency: ctx.currencyCode,
        stockAvailable: available > 1000000 ? null : Math.max(0, available),
        channelCode: owner.code,
        workshop: owner.workshop,
        municipalVerified: false,
        size: owner.attributes.talla?.[0] || null,
        lengthMm: null,
        color:
          colors
            ?.map((color) => color.nombre || color.codigo)
            .filter(Boolean)
            .join(" / ") ||
          owner.attributes.color?.[0] ||
          null,
        material: owner.attributes.capellada?.[0] || null,
        sole: owner.attributes.suela?.[0] || null,
        shelves: owner.shelves,
      });
    }
    const workshops = await this.connection
      .getRepository(ctx, ProductVariant)
      .query(
        `SELECT DISTINCT c.code,sp."businessName" AS name FROM seller_profile sp JOIN channel c ON c.id=sp."channelId" JOIN product_variant_channels_channel own ON own."channelId"=c.id JOIN product_variant v ON v.id=own."productVariantId" AND v.enabled AND v."deletedAt" IS NULL JOIN product p ON p.id=v."productId" AND p.enabled AND p."deletedAt" IS NULL JOIN product_variant_channels_channel visible ON visible."productVariantId"=own."productVariantId" AND visible."channelId"=$1 WHERE sp.status='ACTIVE' ORDER BY name`,
        [ctx.channelId],
      );
    return {
      items,
      totalItems: Number(totalItems),
      workshops,
      filters: await this.catalog.filterValues(ctx),
      elapsedMs: Date.now() - started,
    };
  }
}
