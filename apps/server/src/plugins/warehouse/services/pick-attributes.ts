/** ECOMM-180: atributos del par para encontrarlo en la percha durante el alistamiento. */
export type PickAttributes = { talla: string; color: string; capellada: string; suela: string };

/**
 * Talla, color, capellada y suela a partir de las opciones de la variante, por el código de su grupo (igual que las
 * variables de las etiquetas). Un atributo sin opción queda vacío.
 */
export function pickAttributes(options: Array<{ groupCode: string; name: string }>): PickAttributes {
    const find = (...kinds: string[]) => options.find(option => kinds.some(kind => option.groupCode.toLowerCase().includes(kind)))?.name ?? '';
    return { talla: find('talla', 'size'), color: find('color'), capellada: find('capellada'), suela: find('suela') };
}
