import { validateEcuadorId } from '../shared/ecuador-id';

/** Reglas de la compra mayorista (ECOMM-82). Módulo puro: lo usan el servicio y las pruebas. */
export const WHOLESALE_CURVE_SIZES = [6, 12] as const;
export const WHOLESALE_ID_REQUIRED = 'Para comprar al por mayor registra tu cédula o RUC en tu cuenta.';

export interface CurveLine { productVariantId: string; quantity: number }

/** Una curva: hasta 12 variantes distintas, de 1 a 12 pares cada una, que suman 6 o 12 pares. */
export function curveError(lines: unknown): string | null {
    if (!Array.isArray(lines) || !lines.length || lines.length > 12) return 'Una curva tiene de 1 a 12 tallas.';
    const ids = new Set<string>();
    let total = 0;
    for (const line of lines as CurveLine[]) {
        if (!line || !/^\d+$/.test(String(line.productVariantId)) || ids.has(String(line.productVariantId))) return 'Cada talla de la curva debe ser una variante distinta.';
        if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 12) return 'Cada talla lleva de 1 a 12 pares.';
        ids.add(String(line.productVariantId));
        total += line.quantity;
    }
    return (WHOLESALE_CURVE_SIZES as readonly number[]).includes(total) ? null : 'La curva debe sumar 6 o 12 pares.';
}

export function hasValidIdentification(customer: { customFields?: { identificacion?: string | null } } | null | undefined): boolean {
    return validateEcuadorId(customer?.customFields?.identificacion ?? '').valid;
}

export function hasWholesaleLines(order: { lines?: Array<{ quantity: number; customFields?: { curvaMayorista?: boolean | null } }> } | null | undefined): boolean {
    return Boolean(order?.lines?.some(line => line.quantity > 0 && line.customFields?.curvaMayorista));
}
