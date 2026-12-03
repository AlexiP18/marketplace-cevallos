import { Injectable } from "@nestjs/common";
import {
  ConfigService,
  ProductVariant,
  ProductVariantService,
  RequestContext,
  TransactionalConnection,
  UserInputError,
} from "@vendure/core";
import { In } from "typeorm";
import { CatalogAttribute, FootwearSearchInput } from "./catalog-attribute";

/** Modelos por página del catálogo público (ECOMM-98). */
export const DEFAULT_MODELS_PER_PAGE = 12;
export const MAX_MODELS_PER_PAGE = 24;

@Injectable()
export class PublicCatalogService {
  constructor(
    private catalog: CatalogAttribute,
    private connection: TransactionalConnection,
    private variants: ProductVariantService,
    private config: ConfigService,
  ) {}

  /** URL pública de la imagen según el almacenamiento configurado: disco (`/assets/…`) o CDN de Cloudinary (ECOMM-102). */
  private assetUrl(ctx: RequestContext, identifier?: string | null) {
    if (!identifier) return null;
    const { assetStorageStrategy } = this.config.assetOptions;
    return assetStorageStrategy.toAbsoluteUrl
      ? assetStorageStrategy.toAbsoluteUrl(ctx.req as never, identifier)
      : identifier;
  }
  async list(ctx: RequestContext, input: FootwearSearchInput) {
    const started = Date.now();
    if ((input.term?.length || 0) > 100 || (input.workshop?.length || 0) > 100)
      throw new UserInputError("Filtro demasiado largo.");
    // ECOMM-98: se pagina por modelo (`take` y `skip` cuentan modelos) y se devuelven todas las variantes de los
    // modelos de la página que cumplen los filtros. Así ningún modelo queda partido entre páginas.
    const base = { ...input, publicCatalog: true, productIds: undefined };
    const models = {
      ...base,
      groupByProduct: true,
      take: Math.min(MAX_MODELS_PER_PAGE, Math.max(1, input.take || DEFAULT_MODELS_PER_PAGE)),
      skip: Math.min(10000, Math.max(0, input.skip || 0)),
    };
    const modelHits = await this.catalog.getSearchResults(ctx, models, true);
    const totalModels = await this.catalog.getTotalCount(ctx, models, true);
    const productIds = modelHits.map((hit) => String(hit.productId));
    const variantFilter = { ...base, groupByProduct: false, productIds, take: 2000, skip: 0 };
    const order = new Map(productIds.map((id, index) => [id, index]));
    const hits = productIds.length
      ? (await this.catalog.getSearchResults(ctx, variantFilter, true)).sort(
          (a, b) => (order.get(String(a.productId)) ?? 0) - (order.get(String(b.productId)) ?? 0),
        )
      : [];
    // Variantes de todos los modelos que cumplen los filtros (métrica del encabezado del catálogo). RNF-03: sale de la
    // búsqueda agrupada de esta misma página; antes se repetía la búsqueda sin agrupar solo para contar.
    const totalItems = await this.catalog.getVariantCount(ctx, models, true);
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
    // RNF-03: solo los campos que usa la portada (inventario para getSaleableStockLevel y los colores). Sin
    // `loadEagerRelations`, ProductVariant traía además sus precios y traducciones (filas × idiomas × precios).
    const entities = ids.length
      ? await this.connection
          .getRepository(ctx, ProductVariant)
          .find({
            where: { id: In(ids) },
            select: { id: true, trackInventory: true, useGlobalOutOfStockThreshold: true, outOfStockThreshold: true, customFields: { colores: true } } as any,
            loadEagerRelations: false,
          })
      : [];
    // ECOMM-182: pedidas juntas, StockLevelService agrupa las lecturas en una consulta; en serie eran dos por variante.
    const saleable = new Map(
      await Promise.all(
        entities.map(async (entity) => [String(entity.id), await this.variants.getSaleableStockLevel(ctx, entity)] as const),
      ),
    );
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
      const available = saleable.get(String(variant.id))!;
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
        image: this.assetUrl(
          ctx,
          hit.productVariantAsset?.preview || hit.productAsset?.preview,
        ),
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
      totalModels: Number(totalModels),
      workshops,
      filters: await this.catalog.filterValues(ctx),
      elapsedMs: Date.now() - started,
    };
  }
}
