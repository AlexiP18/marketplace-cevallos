/** Posiciones de la pila vertical (ECOMM-215). Módulo puro, probado en tests/products. */

/** Distancia que cuenta como un cambio de tarjeta, en píxeles, y velocidad de un gesto corto, en píxeles por segundo. */
export const DRAG_OFFSET = 50;
export const DRAG_VELOCITY = 500;

/**
 * Lugares entre una tarjeta y la del frente por el camino más corto: 0 es el frente, -1 la de arriba, 1 la de abajo.
 * @param {number} index @param {number} current @param {number} total
 */
export function stackOffset(index, current, total) {
    let offset = index - current;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;
    return offset;
}

/** Índice al avanzar o retroceder; la pila da la vuelta. @param {number} current @param {number} step @param {number} total */
export function stepIndex(current, step, total) {
    return ((current + step) % total + total) % total;
}

/**
 * Aspecto de cada lugar. `veil` apaga la tarjeta sin volverla transparente: así no se ve la que tiene detrás. Más allá de
 * dos lugares, la tarjeta no se ve.
 * @param {number} offset
 */
export function stackPose(offset) {
    const distance = Math.abs(offset), side = Math.sign(offset);
    if (distance === 0) return {y: 0, scale: 1, opacity: 1, rotateX: 0, zIndex: 5, veil: 0};
    if (distance === 1) return {y: side * 180, scale: 0.82, opacity: 1, rotateX: side * -8, zIndex: 4, veil: 0.35};
    if (distance === 2) return {y: side * 300, scale: 0.7, opacity: 1, rotateX: side * -15, zIndex: 3, veil: 0.65};
    return {y: side * 400, scale: 0.6, opacity: 0, rotateX: side * -20, zIndex: 0, veil: 0.8};
}

/**
 * Cuánto avanza la pila al soltar: hacia arriba o hacia la izquierda, la siguiente; un arrastre corto vuelve a su lugar.
 * @param {number} offset @param {number} velocity
 */
export function dragStep(offset, velocity) {
    if (Math.abs(offset) <= DRAG_OFFSET && Math.abs(velocity) <= DRAG_VELOCITY) return 0;
    const direction = Math.abs(offset) > DRAG_OFFSET ? offset : velocity;
    return direction < 0 ? 1 : -1;
}
