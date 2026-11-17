/**
 * Mayorista B2B (ECOMM-91): solo sirve para cotizar curvas por WhatsApp con cada taller; las compras se hacen en
 * «Compra al detal». Módulo puro: lo usan el servicio y las pruebas.
 */
export const WHOLESALE_QUOTE_ONLY = 'Las compras al por mayor se cotizan por WhatsApp con cada taller. Para comprar, usa «Compra al detal».';

/** Entrada de la mutación `addWholesaleItemsToOrder`, que se conserva solo para responder con el motivo. */
export interface CurveLine { productVariantId: string; quantity: number }

/** Líneas marcadas como curva mayorista (ECOMM-82) en un carrito creado antes de este cambio. */
export function hasWholesaleLines(order: { lines?: Array<{ quantity: number; customFields?: { curvaMayorista?: boolean | null } }> } | null | undefined): boolean {
    return Boolean(order?.lines?.some(line => line.quantity > 0 && line.customFields?.curvaMayorista));
}
