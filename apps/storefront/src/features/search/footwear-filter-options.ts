/**
 * Filtros de «Características del calzado» en compra al detal (ECOMM-80): talla (varias a la vez, ECOMM-81), color,
 * estilo (ECOMM-90), capellada y suela. Módulo puro (probado en tests/search).
 */
export const FOOTWEAR_FILTER_KEYS = ['talla', 'color', 'estilo', 'capellada', 'suela'] as const;
export type FootwearFilterKey = typeof FOOTWEAR_FILTER_KEYS[number];

/** Color que registraron los talleres: `value` es el que filtra; `hex`, el código más usado, si lo hay. */
export interface FootwearColor {
    value: string;
    name: string;
    hex: string | null;
}

export interface FootwearFilterValues {
    talla: string[];
    capellada: string[];
    suela: string[];
    colors: FootwearColor[];
    /** Estilos del producto con modelos en lo que se está viendo (ECOMM-90), en el orden del catálogo. */
    estilos?: string[];
}

/** Parámetros de la URL que quita «Limpiar filtros», incluidos los de versiones anteriores del bloque. */
export const CLEARED_PARAMS = [...FOOTWEAR_FILTER_KEYS, 'taller', 'horma', 'facets', 'page'] as const;

/** Valores sin repetir y ordenados (las tallas como números), con los elegidos aunque ya no estén disponibles. */
export function filterOptions(values: readonly string[], selected: string | readonly string[] | null): string[] {
    const all = new Set(values.filter(Boolean));
    for (const value of typeof selected === 'string' ? [selected] : selected ?? []) if (value) all.add(value);
    return [...all].sort((a, b) => a.localeCompare(b, 'es', {numeric: true}));
}

/** Marca o desmarca una talla en la lista elegida, que se guarda en orden numérico. */
export function toggleSize(selected: readonly string[], size: string): string[] {
    const next = selected.includes(size) ? selected.filter(item => item !== size) : [...selected, size];
    return filterOptions(next, null);
}

/** Marca o desmarca un valor de una lista elegida (suelas, ECOMM-117), ordenada y sin repetir. */
export function toggleValue(selected: readonly string[], value: string): string[] {
    return filterOptions(selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value], null);
}

/** Colores ordenados por nombre, con el seleccionado aunque ya no esté disponible. */
export function colorOptions(colors: readonly FootwearColor[], selected: string | null): FootwearColor[] {
    const list = colors.filter(color => color.value && color.name);
    if (selected && !list.some(color => color.value === selected)) list.push({value: selected, name: selected, hex: null});
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Materiales con nombre traducido en los mensajes («sintetico» → «Sintético», «pvc» → «PVC»). */
export const MATERIAL_LABELS = ['cuero', 'sintetico', 'otro', 'pvc', 'tr', 'caucho', 'eva'] as const;

export function materialLabelKey(value: string): typeof MATERIAL_LABELS[number] | null {
    return (MATERIAL_LABELS as readonly string[]).includes(value) ? value as typeof MATERIAL_LABELS[number] : null;
}

/** Nombre de un valor sin traducción: con la primera letra en mayúscula. */
export function capitalize(value: string): string {
    return value ? value.charAt(0).toLocaleUpperCase('es') + value.slice(1) : value;
}

/** Estilos que eligen los talleres en la ficha del producto (ECOMM-90); los mensajes los traducen. */
export const STYLE_LABELS = ['Zapatillas', 'Casual', 'Urbano', 'Botas', 'Sandalias', 'Tacones', 'Flats', 'Botas_Botines', 'Escolares', 'Bebes', 'Primeros_Pasos'] as const;

export function styleLabelKey(value: string): typeof STYLE_LABELS[number] | null {
    return (STYLE_LABELS as readonly string[]).includes(value) ? value as typeof STYLE_LABELS[number] : null;
}

/** Estilos disponibles en el orden del catálogo, con el elegido aunque ya no tenga modelos. */
export function styleOptions(values: readonly string[] | undefined, selected: string | null): string[] {
    const all = [...new Set([...(values ?? []), ...(selected ? [selected] : [])].filter(Boolean))];
    const order = (value: string) => {
        const index = (STYLE_LABELS as readonly string[]).indexOf(value);
        return index < 0 ? STYLE_LABELS.length : index;
    };
    return all.sort((a, b) => order(a) - order(b) || a.localeCompare(b, 'es'));
}
