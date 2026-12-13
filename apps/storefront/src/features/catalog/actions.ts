"use server";
import { parse } from "graphql";
import type { TadaDocumentNode } from "gql.tada";
import { query, mutate } from "@/platform/vendure/api";
import { setAuthToken } from "@/platform/vendure/auth-token";
import { updateTag } from "next/cache";
import { loadCatalog } from "./data";
import { getActiveCustomer } from "@/features/account/customer";
import { getCustomerContact } from "@/features/account/identity";
import { validateEcuadorId } from "@/lib/ecuador-id";
import { readFilters } from "./model";
import { wholesaleAccess } from "./wholesale-access";
import { cartErrorMessage } from "@/features/cart/cart-error";
import { AdjustCartItemMutation, RemoveFromCartMutation } from "@/features/cart/graphql";
/**
 * Lectura periódica del catálogo técnico, que solo se usa en Mayorista B2B: exige el mismo RUC registrado que la
 * página (ECOMM-117), para que no se pueda consultar llamando a la acción directamente.
 */
export async function refreshCatalog(params: string) {
  if ((await wholesaleAccess()) !== "allowed") throw new Error("Mayorista B2B está disponible para cuentas con RUC registrado.");
  return loadCatalog(readFilters(new URLSearchParams(params)));
}
type AddResult = {
  addItemsToOrder: {
    order: { id: string; totalQuantity: number };
    errorResults: { message: string }[];
  };
};
/**
 * Compra al detal desde el catálogo. Mayorista B2B no compra: solo cotiza por WhatsApp (ECOMM-91), y el servidor
 * rechaza las curvas.
 */
export async function addCatalogItems(
  items: { productVariantId: string; quantity: number }[],
): Promise<{ success: boolean; message: string; requiresLogin?: true }> {
  // Solo los clientes registrados compran (ECOMM-69).
  if (!(await getActiveCustomer()))
    return { success: false, message: "", requiresLogin: true };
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
  const doc = parse(
    "mutation AddCatalogItems($inputs:[AddItemInput!]!){addItemsToOrder(inputs:$inputs){order{id totalQuantity} errorResults{... on ErrorResult{errorCode message}}}}",
  ) as unknown as TadaDocumentNode<AddResult, { inputs: typeof items }>;
  let r;
  try {
    r = await mutate(doc, { inputs: items }, { useAuthToken: true });
  } catch (error) {
    // El servidor rechaza la selección (stock, cantidades) con un mensaje que ya explica el motivo.
    return { success: false, message: error instanceof Error ? error.message : "" };
  }
  if (r.token) await setAuthToken(r.token);
  updateTag("cart");
  updateTag("active-order");
  const errors = r.data.addItemsToOrder.errorResults;
  return {
    success: errors.length === 0,
    // ECOMM-131: si el carrito ya espera el pago, se explica qué hacer.
    message: (await Promise.all(errors.map((e) => cartErrorMessage(e)))).join(" "),
  };
}
/**
 * ECOMM-189: cambiar la cantidad o quitar un par desde el carrito lateral. El servidor valida las existencias y la
 * reserva; su mensaje se muestra junto al par.
 */
export async function changeCatalogCartLine(
  lineId: string,
  quantity: number,
): Promise<{ error?: string }> {
  if (!/^\d+$/.test(lineId) || !Number.isInteger(quantity) || quantity < 0 || quantity > 99)
    throw Error("Cantidad inválida.");
  try {
    if (quantity === 0) {
      const r = await mutate(RemoveFromCartMutation, { lineId }, { useAuthToken: true });
      return { error: r.data.removeOrderLine.__typename === "Order" ? undefined : await cartErrorMessage(r.data.removeOrderLine) };
    }
    const r = await mutate(AdjustCartItemMutation, { lineId, quantity }, { useAuthToken: true });
    return { error: r.data.adjustOrderLine.__typename === "Order" ? undefined : await cartErrorMessage(r.data.adjustOrderLine) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "" };
  } finally {
    updateTag("cart");
    updateTag("active-order");
  }
}
export async function catalogCart() {
  const doc = parse(
    "query CatalogCart{activeOrder{id code state totalQuantity totalWithTax shippingWithTax shippingLines{id} currencyCode marketplaceReservations{id expiresAt serverTime status} lines{id quantity linePriceWithTax marketplaceWorkshop productVariant{id name sku featuredAsset{preview} options{name group{code}} product{name featuredAsset{preview}}}}}}",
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
  /** ECOMM-213: sin un envío elegido, `shippingLines` está vacío y el carrito lo dice. */
  shippingWithTax: number;
  shippingLines: { id: string }[];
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
      /** ECOMM-156: para enlazar la página del taller. */
      slug?: string;
      /** ECOMM-160: canal del taller, para marcar en el resumen los del envío comunitario. */
      channelId?: string;
      acceptsManualPayment: boolean;
      /** ECOMM-123: medios separados para elegir en el checkout. */
      acceptsTransfer?: boolean;
      acceptsWallet?: boolean;
      acceptsPayPal?: boolean;
    } | null;
    productVariant: {
      id: string;
      name: string;
      sku: string;
      featuredAsset: { preview: string } | null;
      /** ECOMM-140: color, talla, capellada y suela del par en el carrito lateral. */
      options: { name: string; group: { code: string } | null }[];
      product: { name: string; featuredAsset: { preview: string } | null };
    };
  }[];
}

/**
 * Cotizar al por mayor por WhatsApp exige sesión y una cédula o RUC válida en la cuenta (ECOMM-93). Se lee del
 * cliente en el servidor de Vendure; la tienda no muestra el WhatsApp del taller hasta cumplirlo.
 */
export async function wholesaleQuoteEligibility(): Promise<{ loggedIn: boolean; hasIdentification: boolean }> {
  if (!(await getActiveCustomer())) return { loggedIn: false, hasIdentification: false };
  const identification = (await getCustomerContact())?.identificacion ?? "";
  return { loggedIn: true, hasIdentification: Boolean(identification) && validateEcuadorId(identification).valid };
}
