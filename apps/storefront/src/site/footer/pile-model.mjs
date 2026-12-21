/**
 * Geometría de la pila del pie (ECOMM-213, de «Tuck Pile Footer» de 21st.dev). Módulo puro, probado en tests/site.
 * Las medidas van en anchos de carta: `rest` y `lift` son el borde superior sobre el panel, en reposo y levantada;
 * `n…` es la disposición angosta.
 * @typedef {{id: string, kind: 'photo'|'note'|'sketch', photo?: number, cx: number, ncx: number, rest: number, nrest: number, lift: number, nlift: number, rr: number, lr: number, dx: number, z: number}} PileCard
 */

/** @type {PileCard[]} */
export const PILE = [
    {id: 'photo-1', kind: 'photo', photo: 0, cx: 0.137, ncx: 0.17, rest: 0.75, nrest: 0.62, lift: 1.5, nlift: 1.4, rr: 3, lr: -3, dx: 0, z: 1},
    {id: 'photo-2', kind: 'photo', photo: 1, cx: 0.268, ncx: 0.31, rest: 0.46, nrest: 0.42, lift: 1.45, nlift: 1.36, rr: -14, lr: -5, dx: 0, z: 2},
    {id: 'note', kind: 'note', cx: 0.42, ncx: 0.46, rest: 0.86, nrest: 1.02, lift: 1.46, nlift: 1.56, rr: 3, lr: 4, dx: 0, z: 7},
    {id: 'sketch', kind: 'sketch', cx: 0.565, ncx: 0.6, rest: 0.54, nrest: 0.46, lift: 1.5, nlift: 1.42, rr: -3, lr: 5, dx: 0.02, z: 5},
    {id: 'photo-3', kind: 'photo', photo: 2, cx: 0.703, ncx: 0.73, rest: 1.02, nrest: 0.94, lift: 1.54, nlift: 1.46, rr: -4, lr: 5, dx: 0.1, z: 4},
    {id: 'photo-4', kind: 'photo', photo: 3, cx: 0.86, ncx: 0.8, rest: 0.72, nrest: 0.6, lift: 1.48, nlift: 1.4, rr: 9, lr: 6, dx: -0.05, z: 6},
];

/** Cartas con algo que mostrar: sin foto (pocos productos o una que no cargó), esa carta no se dibuja. @param {number[]} available */
export function visibleCards(available) {
    return PILE.filter(card => card.kind !== 'photo' || available.includes(card.photo ?? -1));
}

/** Inclinación hacia el puntero: distancia al centro en anchos de carta, a grados y píxeles. */
export function leanFor(offset, width) {
    const clamped = Math.max(-1, Math.min(1, offset));
    return {tilt: clamped * 2.4, shift: clamped * width * 0.035};
}

/** La carta que queda levantada tras un clic: la misma baja; otra toma su lugar. @param {string | null} pinned @param {string} clicked */
export function nextPin(pinned, clicked) {
    return pinned === clicked ? null : clicked;
}
