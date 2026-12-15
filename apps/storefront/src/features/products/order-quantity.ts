/**
 * ECOMM-225: cuántos pares de una combinación puede sumar el comprador al carrito. `saleable` es lo que publica la Shop
 * API (existencias menos reservas, hasta 99); `inCart`, lo que ya tiene en su carrito de esa misma variante. Sin dato de
 * existencias (una ficha vieja en caché), el tope es 99 y el servidor valida al agregar.
 */
export const MAX_ORDER_QUANTITY = 99;

export function orderLimit(saleable: number | null | undefined, inCart = 0) {
    const available = saleable == null ? MAX_ORDER_QUANTITY : Math.max(0, Math.min(MAX_ORDER_QUANTITY, saleable));
    const remaining = Math.max(0, available - Math.max(0, inCart));
    return {
        /** Lo que todavía se puede sumar. */
        remaining,
        /** El carrito ya tiene todos los pares que quedan de esta combinación. */
        cartHasAll: saleable != null && inCart > 0 && remaining === 0,
        /** Pocos pares: la ficha dice cuántos quedan. */
        few: saleable != null && remaining > 0 && remaining <= 5,
    };
}

/** La cantidad elegida, dentro de 1 y lo que queda (o 1 si no queda nada, para no mostrar 0). */
export const clampQuantity = (quantity: number, remaining: number) => Math.max(1, Math.min(quantity, Math.max(1, remaining)));

/** Pares de la variante que ya están en el carrito. */
export const quantityInCart = (lines: ReadonlyArray<{quantity: number; productVariant: {id: string}}> | null | undefined, variantId: string | undefined) =>
    variantId ? (lines ?? []).filter(line => String(line.productVariant.id) === String(variantId)).reduce((sum, line) => sum + line.quantity, 0) : 0;
