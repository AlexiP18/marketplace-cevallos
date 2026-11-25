import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { parse } from "graphql";
import type { TadaDocumentNode } from "gql.tada";
import { query } from "@/platform/vendure/api";
import { CATALOG_MODELS_PER_PAGE, type CatalogData, type CatalogFilters } from "./model";
import {
  getProductSizeCharts,
  getProductWhatsappContacts,
  getReferenceSizeChart,
} from "@/features/seller/workshops/data";
import { lengthForSize } from "@/features/products/size-guide";
const doc = parse(`query CalzarteCatalog($input:SearchInput!){calzarteCatalog(input:$input){
  items{id productId sku name slug image priceWithTax currency stockAvailable channelCode workshop municipalVerified size lengthMm color material sole shelves}
  totalItems totalModels workshops{code name} filters{talla color capellada suela} elapsedMs}
  footwearFilterValues{colors{value name hex}}}`) as unknown as TadaDocumentNode<
  { calzarteCatalog: Omit<CatalogData, "demo" | "colors">; footwearFilterValues: { colors: NonNullable<CatalogData["colors"]> } },
  { input: Record<string, unknown> }
>;
export async function loadCatalog(
  filters: CatalogFilters,
): Promise<CatalogData> {
  try {
    const result = (
        await query(
          doc,
          {
            input: {
              // ECOMM-98: la página cuenta modelos; llegan todas sus variantes.
              take: CATALOG_MODELS_PER_PAGE,
              skip: (filters.page - 1) * CATALOG_MODELS_PER_PAGE,
              groupByProduct: false,
              term: filters.q || undefined,
              inStock: filters.stock ? true : undefined,
              workshop: filters.taller || undefined,
              footwear: {
                talla: filters.talla || undefined,
                capellada: filters.material || undefined,
                suela: filters.suela || undefined,
                color: filters.color || undefined,
              },
            },
          },
          { languageCode: await getLocale(), fetch: { cache: "no-store" } },
        )
      ).data;
    // ECOMM-117: los colores del filtro B2B son los mismos que en compra al detal (nombre, valor que filtra y muestra).
    const data = { ...result.calzarteCatalog, colors: result.footwearFilterValues.colors, demo: false };
    const productIds = data.items.map((v) => v.productId);
    const [whatsapp, sizeCharts, referenceSizes] = await Promise.all([
      getProductWhatsappContacts(productIds),
      getProductSizeCharts(productIds),
      getReferenceSizeChart(),
    ]);
    return {
      ...data,
      referenceSizes,
      items: data.items.map((v) => ({
        ...v,
        whatsapp: whatsapp[v.productId] ?? null,
        // Largo del pie según la tabla de tallas del taller (ECOMM-73).
        lengthMm: lengthForSize(sizeCharts[v.productId], v.size) ?? v.lengthMm,
        lengthReference: Boolean(
          sizeCharts[v.productId]?.isReference &&
            lengthForSize(sizeCharts[v.productId], v.size),
        ),
        image:
          v.image && !/^https?:\/\//.test(v.image)
            ? new URL(
                "/assets/" + v.image.replace(/^\/?assets\//, ""),
                process.env.VENDURE_SHOP_API_URL ||
                  process.env.NEXT_PUBLIC_VENDURE_SHOP_API_URL ||
                  "http://localhost:3001/shop-api",
              ).href
            : v.image,
      })),
    };
  } catch (error) {
    // El mensaje de la API no contiene datos del comprador; sin este registro el fallo quedaría oculto tras el estado vacío o la demostración.
    console.error("Catálogo: no se pudo cargar calzarteCatalog:", error instanceof Error ? error.message : String(error));
    if (
      process.env.NODE_ENV === "development" ||
      (process.env.CALZARTE_PREVIEW_DEMO === "true" &&
        (process.env.APP_ENV === "preview" ||
          process.env.VERCEL_ENV === "preview"))
    ) {
      const items = Array.from({ length: 22 }, (_, i) => ({
        id: `demo-${i}`,
        productId: `demo-model-${Math.floor(i / 11)}`,
        sku: `DEMO-${i + 1}`,
        name: i < 11 ? "Derby de cuero" : "Zapatilla urbana",
        slug: "demo",
        image: null,
        priceWithTax: i < 11 ? 6850 : 4250,
        currency: "USD",
        stockAvailable: i % 4 === 0 ? 0 : (i % 7) + 1,
        channelCode: i < 11 ? "DEMO-TALLER-01" : "DEMO-TALLER-02",
        workshop:
          i < 11 ? "Taller ilustrativo Andino" : "Taller ilustrativo Cevallos",
        municipalVerified: false,
        size: String(34 + (i % 11)),
        lengthMm: null,
        color: i < 11 ? "Café" : "Arena",
        material: i < 11 ? "cuero graso" : "gamuza",
        sole: i < 11 ? "tr" : "eva ligera",
        shelves: [`DEMO-EST-A1-P${(i % 5) + 1}`],
      }));
      const selected = items.filter(
        (v) =>
          (!filters.talla || v.size === filters.talla) &&
          (!filters.material || v.material === filters.material) &&
          (!filters.suela || v.sole === filters.suela) &&
          (!filters.color || v.color === filters.color) &&
          (!filters.taller || v.channelCode === filters.taller) &&
          (!filters.stock || v.stockAvailable > 0) &&
          (!filters.q ||
            v.name.toLowerCase().includes(filters.q.toLowerCase())),
      );
      return {
        items: selected,
        totalItems: selected.length,
        totalModels: new Set(selected.map((v) => v.productId)).size,
        workshops: [
          { code: "DEMO-TALLER-01", name: "Taller ilustrativo Andino" },
          { code: "DEMO-TALLER-02", name: "Taller ilustrativo Cevallos" },
        ],
        filters: {
          capellada: ["cuero graso", "gamuza"],
          suela: ["tr", "eva ligera"],
        },
        elapsedMs: 0,
        demo: true,
      };
    }
    return {
      items: [],
      totalItems: 0,
      totalModels: 0,
      workshops: [],
      filters: {},
      elapsedMs: 0,
      demo: false,
      error: (await getTranslations("Catalog"))("apiError"),
    };
  }
}
