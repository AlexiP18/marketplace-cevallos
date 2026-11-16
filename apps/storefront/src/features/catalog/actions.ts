"use server";
import { parse } from "graphql";
import type { TadaDocumentNode } from "gql.tada";
import { query, mutate } from "@/platform/vendure/api";
import { setAuthToken } from "@/platform/vendure/auth-token";
import { updateTag } from "next/cache";
import { loadCatalog } from "./data";
import { getActiveCustomer } from "@/features/account/customer";
import { getCustomerContact } from "@/features/account/identity";
import { readFilters } from "./model";
export async function refreshCatalog(params: string) {
  return loadCatalog(readFilters(new URLSearchParams(params)));
}
type AddResult = {
  addItemsToOrder: {
    order: { id: string; totalQuantity: number };
    errorResults: { message: string }[];
  };
};
// Curva mayorista (ECOMM-82): el servidor exige cédula o RUC válidos y marca las líneas como mayoristas.
const wholesaleDocument = parse(
  "mutation AddWholesaleCurve($inputs:[AddItemInput!]!){addItemsToOrder:addWholesaleItemsToOrder(inputs:$inputs){order{id totalQuantity} errorResults{... on ErrorResult{errorCode message}}}}",
) as unknown as TadaDocumentNode<AddResult, { inputs: { productVariantId: string; quantity: number }[] }>;

export async function addCatalogItems(
  items: { productVariantId: string; quantity: number }[],
  mode: "b2b" | "b2c" = "b2c",
): Promise<{ success: boolean; message: string; requiresLogin?: true; requiresIdentification?: true }> {
  // Solo los clientes registrados compran (ECOMM-69).
  if (!(await getActiveCustomer()))
    return { success: false, message: "", requiresLogin: true };
  // Al por mayor se necesita la cédula o el RUC (ECOMM-82); se pide en la misma tarjeta, sin perder la curva.
  if (mode === "b2b" && !(await getCustomerContact())?.identificacion)
    return { success: false, message: "", requiresIdentification: true };
  if (
    !items.length ||
    items.length > 12 ||
    items.some(
      (i) =>
        !/^\d+$/.test(i.productVariantId) ||
        !Number.isInteger(i.quantity) ||
        i.quantity < 1 ||
        i.quantity > 12,
    )
  )
    throw Error("Selección inválida.");
  const doc =
    mode === "b2b"
      ? wholesaleDocument
      : (parse(
          "mutation AddCurve($inputs:[AddItemInput!]!){addItemsToOrder(inputs:$inputs){order{id totalQuantity} errorResults{... on ErrorResult{errorCode message}}}}",
        ) as unknown as TadaDocumentNode<AddResult, { inputs: typeof items }>);
  let r;
  try {
    r = await mutate(doc, { inputs: items }, { useAuthToken: true });
  } catch (error) {
    // El servidor rechaza la curva (identificación, cantidades) con un mensaje que ya explica el motivo.
    return { success: false, message: error instanceof Error ? error.message : "" };
  }
  if (r.token) await setAuthToken(r.token);
  updateTag("cart");
  updateTag("active-order");
  return {
    success: r.data.addItemsToOrder.errorResults.length === 0,
    message: r.data.addItemsToOrder.errorResults
      .map((e) => e.message)
      .join(" "),
  };
}
export async function catalogCart() {
  const doc = parse(
    "query CatalogCart{activeOrder{id code state totalQuantity totalWithTax currencyCode marketplaceReservations{id expiresAt serverTime status} lines{id quantity linePriceWithTax marketplaceWorkshop productVariant{id name sku}}}}",
  ) as unknown as TadaDocumentNode<
    { activeOrder: CartOrder | null },
    Record<string, never>
  >;
  return (
    await query(doc, {}, { useAuthToken: true, fetch: { cache: "no-store" } })
  ).data.activeOrder;
}
export interface CartOrder {
  id: string;
  code: string;
  state: string;
  totalQuantity: number;
  totalWithTax: number;
  currencyCode: string;
  marketplaceReservations: {
    id: string;
    expiresAt: string;
    serverTime: string;
    status: string;
  }[];
  lines: {
    id: string;
    quantity: number;
    linePriceWithTax: number;
    marketplaceWorkshop: {
      code: string;
      name: string;
      acceptsManualPayment: boolean;
      acceptsPayPal?: boolean;
    } | null;
    productVariant: { id: string; name: string; sku: string };
  }[];
}
