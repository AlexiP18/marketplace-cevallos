import { Injectable, OnApplicationBootstrap } from "@nestjs/common";
import {
  AssetEvent,
  CacheService,
  ChannelEvent,
  CollectionModificationEvent,
  ConfigService,
  EventBus,
  Logger,
  ProductChannelEvent,
  ProductEvent,
  ProductOptionEvent,
  ProductOptionGroupChangeEvent,
  ProductOptionGroupEvent,
  ProductVariant,
  ProductVariantChannelEvent,
  ProductVariantEvent,
  ProductVariantPriceEvent,
  ProductVariantService,
  RequestContext,
  TransactionalConnection,
  UserInputError,
  VendureEvent,
} from "@vendure/core";
import type { Type } from "@vendure/common/lib/shared-types";
import { In } from "typeorm";
import { SellerProfileStatusChangedEvent } from "../../multivendor/events/seller-profile-status-changed.event";
import { CatalogAttribute, FootwearSearchInput } from "./catalog-attribute";

/** Modelos por página del catálogo público (ECOMM-98). */
export const DEFAULT_MODELS_PER_PAGE = 12;
export const MAX_MODELS_PER_PAGE = 24;

/**
 * RNF-03: la página del catálogo sin stock (modelos, variantes, totales, talleres y filtros) se guarda unos segundos.
 * El stock vendible, los umbrales, las perchas con saldo y el estado del taller se leen en cada solicitud, y una
 * consulta con `inStock` no usa la caché. Los cambios de producto, variante, opción, colección, foto, precio, canal o
 * estado del taller la invalidan en este proceso; el índice de búsqueda, que el Worker actualiza aparte, se refleja
 * a más tardar al vencer el plazo.
 */
export const PUBLIC_CATALOG_CACHE_TTL_MS = 10_000;
const PUBLIC_CATALOG_CACHE_TAG = "calzarte-public-catalog";
export const PUBLIC_CATALOG_INVALIDATING_EVENTS: ReadonlyArray<Type<VendureEvent>> = [
  ProductEvent,
  ProductVariantEvent,
  ProductChannelEvent,
  ProductVariantChannelEvent,
  ProductVariantPriceEvent,
  ProductOptionEvent,
  ProductOptionGroupEvent,
  ProductOptionGroupChangeEvent,
  CollectionModificationEvent,
  AssetEvent,
  ChannelEvent,
  SellerProfileStatusChangedEvent,
];

type SearchHit = Awaited<ReturnType<CatalogAttribute["getSearchResults"]>>[number];
type CatalogPage = {
  hits: SearchHit[];
  totalItems: number;
  totalModels: number;
  workshops: Array<{ code: string; name: string }>;
  filters: Awaited<ReturnType<CatalogAttribute["filterValues"]>>;
};

/** La caché del catálogo es opcional: un fallo de su almacenamiento se registra y no corta la solicitud. */
function warn(message: string, error: unknown): undefined {
  Logger.warn(`${message}: ${error instanceof Error ? error.message : String(error)}`, "PublicCatalogService");
  return undefined;
}

/** JSON con las claves ordenadas: dos entradas iguales dan la misma clave aunque GraphQL cambie el orden. */
function stableKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableKey).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .filter((key) => (value as Record<string, unknown>)[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableKey((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

@Injectable()
export class PublicCatalogService implements OnApplicationBootstrap {
  /** Sube con cada invalidación: una página calculada antes de un cambio queda bajo una clave que ya no se lee. */
  private generation = 0;
  private pending = new Map<string, Promise<CatalogPage>>();

  constructor(
    private catalog: CatalogAttribute,
    private connection: TransactionalConnection,
    private variants: ProductVariantService,
    private config: ConfigService,
    private cache: CacheService,
    private events: EventBus,
  ) {}

  onApplicationBootstrap() {
    for (const event of PUBLIC_CATALOG_INVALIDATING_EVENTS)
      this.events.ofType(event).subscribe(() => {
        this.invalidate().catch((error) => warn("No se pudo invalidar la caché del catálogo público", error));
      });
  }

  async invalidate() {
    this.generation++;
    this.pending.clear();
    await this.cache.invalidateTags([PUBLIC_CATALOG_CACHE_TAG]);
  }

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
    // Con `inStock` el resultado depende del saldo real: se calcula siempre.
    const { hits, totalItems, totalModels, workshops, filters } =
      input.inStock != null ? await this.page(ctx, base, models) : await this.cachedPage(ctx, base, models);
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
    return {
      items,
      totalItems,
      totalModels,
      workshops,
      filters,
      elapsedMs: Date.now() - started,
    };
  }

  private async cachedPage(ctx: RequestContext, base: FootwearSearchInput, models: FootwearSearchInput): Promise<CatalogPage> {
    const key = `${PUBLIC_CATALOG_CACHE_TAG}:${this.generation}:${stableKey({
      channel: ctx.channelId,
      language: ctx.languageCode,
      currency: ctx.currencyCode,
      models,
    })}`;
    // La caché es opcional: si su almacenamiento falla, la página se lee de la base.
    const cached = await this.cache.get<any>(key).catch((error) => warn("No se pudo leer la caché del catálogo público", error));
    if (cached) return cached as CatalogPage;
    // Las solicitudes simultáneas de la misma página esperan una sola lectura.
    let page = this.pending.get(key);
    if (!page) {
      page = this.page(ctx, base, models)
        .then(async (result) => {
          await this.cache
            .set(key, result as any, { ttl: PUBLIC_CATALOG_CACHE_TTL_MS, tags: [PUBLIC_CATALOG_CACHE_TAG] })
            .catch((error) => warn("No se pudo guardar la caché del catálogo público", error));
          return result;
        })
        .finally(() => {
          if (this.pending.get(key) === page) this.pending.delete(key);
        });
      this.pending.set(key, page);
    }
    return page;
  }

  /** Modelos, variantes, totales, talleres y filtros: nada que dependa del stock salvo con `inStock`. */
  private async page(ctx: RequestContext, base: FootwearSearchInput, models: FootwearSearchInput): Promise<CatalogPage> {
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
    // ECOMM-189: los talleres del filtro siguen la misma regla que los modelos: alguna variante con existencias registradas.
    const [workshops, filters] = await Promise.all([
      this.connection
        .getRepository(ctx, ProductVariant)
        .query(
          `SELECT DISTINCT c.code,sp."businessName" AS name FROM seller_profile sp JOIN channel c ON c.id=sp."channelId" JOIN product_variant_channels_channel own ON own."channelId"=c.id JOIN product_variant v ON v.id=own."productVariantId" AND v.enabled AND v."deletedAt" IS NULL JOIN product p ON p.id=v."productId" AND p.enabled AND p."deletedAt" IS NULL JOIN product_variant_channels_channel visible ON visible."productVariantId"=own."productVariantId" AND visible."channelId"=$1 WHERE sp.status='ACTIVE' AND EXISTS(SELECT 1 FROM stock_movement sm WHERE sm."productVariantId"=v.id) ORDER BY name`,
          [ctx.channelId],
        ),
      this.catalog.filterValues(ctx),
    ]);
    return { hits, totalItems: Number(totalItems), totalModels: Number(totalModels), workshops, filters };
  }
}
