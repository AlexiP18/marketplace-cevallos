/**
 * ECOMM-140: características del par en el carrito lateral, a partir de las opciones de la variante por el código de
 * su grupo. Mismas reglas que el alistamiento de bodega (`pickAttributes`, ECOMM-180). Módulo puro, probado con node:test.
 *
 * @typedef {{name: string, group: {code: string} | null}} CartLineOption
 * @typedef {{key: 'color' | 'talla' | 'capellada' | 'suela', value: string}} CartLineAttribute
 */

const KINDS = [['color', ['color']], ['talla', ['talla', 'size']], ['capellada', ['capellada']], ['suela', ['suela']]];

/** Color, talla, capellada y suela, en ese orden, solo los que la variante tiene. @param {CartLineOption[] | null | undefined} options @returns {CartLineAttribute[]} */
export function cartLineAttributes(options) {
    const list = Array.isArray(options) ? options : [];
    return KINDS.flatMap(([key, kinds]) => {
        const option = list.find(item => kinds.some(kind => (item?.group?.code ?? '').toLowerCase().includes(kind)));
        const value = typeof option?.name === 'string' ? option.name.trim() : '';
        return value ? [{key, value}] : [];
    });
}
