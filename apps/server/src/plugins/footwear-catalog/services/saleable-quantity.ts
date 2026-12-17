/** ECOMM-225: tope del contador de cantidad de la tienda; también es el valor sin control de inventario. */
export const MAX_ORDER_QUANTITY = 99;

/** Pares vendibles para la tienda: nunca negativos (un umbral de agotado puede dejarlos bajo cero) y hasta 99. */
export const saleableQuantity = (saleable: number) => Math.max(0, Math.min(MAX_ORDER_QUANTITY, Math.floor(saleable)));
