/**
 * Barra de menús que se esconde al bajar y vuelve al subir (ECOMM-115). Regla pura, para probarla sin navegador.
 *
 * - Cerca del inicio de la página (`y <= minY`) siempre se ve.
 * - Solo cambia con un desplazamiento mayor que `delta`: un temblor del trackpad no la hace parpadear.
 * - `anchorY` es la posición desde la que se mide ese desplazamiento; solo avanza cuando la barra decide algo.
 */
export const MENU_BAR_MIN_Y = 160;
export const MENU_BAR_DELTA = 12;

export function nextMenuBarState({hidden, anchorY, y}, {minY = MENU_BAR_MIN_Y, delta = MENU_BAR_DELTA} = {}) {
    const position = Math.max(0, y);
    if (position <= minY) return {hidden: false, anchorY: position};
    if (position - anchorY > delta) return {hidden: true, anchorY: position};
    if (anchorY - position > delta) return {hidden: false, anchorY: position};
    return {hidden, anchorY};
}
