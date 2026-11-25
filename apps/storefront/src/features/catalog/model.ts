import type { ProductWhatsappContact } from "@/features/seller/workshops/contact";
export interface CatalogVariant {
  id: string;
  productId: string;
  sku: string;
  name: string;
  slug: string;
  image: string | null;
  priceWithTax: number;
  currency: string;
  stockAvailable: number | null;
  channelCode: string;
  workshop: string;
  municipalVerified: boolean;
  size: string | null;
  lengthMm: number | null;
  /** El largo viene de la tabla de referencia general, no de la del taller (ECOMM-73). */
  lengthReference?: boolean;
  color: string | null;
  material: string | null;
  sole: string | null;
  shelves: string[];
  /** WhatsApp del taller para pedir información (ECOMM-72); se agrega al cargar el catálogo. */
  whatsapp?: ProductWhatsappContact | null;
}
/** Modelos por página del catálogo (ECOMM-98); el servidor devuelve todas sus variantes. */
export const CATALOG_MODELS_PER_PAGE = 12;
export interface CatalogData {
  items: CatalogVariant[];
  /** Variantes de todos los modelos que cumplen los filtros. */
  totalItems: number;
  /** Modelos que cumplen los filtros; con él se pagina. */
  totalModels: number;
  workshops: { code: string; name: string }[];
  filters: Record<string, string[]>;
  elapsedMs: number;
  demo: boolean;
  error?: string;
  /** Colores registrados por los talleres, como en compra al detal (ECOMM-117). */
  colors?: { value: string; name: string; hex: string | null }[];
  /** Tabla de referencia general para «Medir mi pie» (ECOMM-73). */
  referenceSizes?: { size: string; lengthMm: number }[];
}
export type CatalogFilters = {
  talla: string;
  material: string;
  suela: string;
  /** Color (ECOMM-117), como en compra al detal. */
  color: string;
  taller: string;
  q: string;
  modo: "b2c" | "b2b";
  page: number;
  stock: boolean;
};
export function readFilters(params: URLSearchParams): CatalogFilters {
  return {
    talla: (params.get("talla") || "").slice(0, 100),
    material: (params.get("material") || "").trim().toLowerCase().slice(0, 100),
    suela: (params.get("suela") || "").trim().toLowerCase().slice(0, 100),
    color: (params.get("color") || "").trim().slice(0, 100),
    taller: (params.get("taller") || "").slice(0, 100),
    q: (params.get("q") || "").slice(0, 100),
    modo: params.get("modo") === "b2b" ? "b2b" : "b2c",
    page: Math.min(
      167,
      Math.max(1, Math.trunc(Number(params.get("page"))) || 1),
    ),
    stock: params.get("stock") === "1",
  };
}
export function recommendSize(mm: number) {
  const estimate = Math.round(
    ((Math.max(220, Math.min(295, mm)) + 10) * 3) / 20,
  );
  return estimate >= 34 && estimate <= 44 ? estimate : null;
}
export function curveValid(
  lines: { quantity: number; stock: number | null }[],
  target: number,
) {
  return (
    [6, 12].includes(target) &&
    lines.reduce((n, l) => n + l.quantity, 0) === target &&
    lines.every(
      (l) =>
        Number.isInteger(l.quantity) &&
        l.quantity >= 0 &&
        l.stock !== null &&
        l.quantity <= l.stock,
    )
  );
}
export function stockState(stock: number | null) {
  return stock === null
    ? "unknown"
    : stock === 0
      ? "empty"
      : stock <= 5
        ? "low"
        : "available";
}
export const money = (value: number, currency = "USD") =>
  new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(
    value / 100,
  );

export function purchaseModeUrl(pathname: string, query: string, mode: "b2c" | "b2b") {
  const params = new URLSearchParams(query);
  params.set("modo", mode);
  return `${pathname}?${params.toString()}`;
}
