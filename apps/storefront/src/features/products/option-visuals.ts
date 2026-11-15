/**
 * Apariencia de las opciones de la ficha de producto (ECOMM-74): tipo de característica por el código del grupo y
 * colores de cada opción de color. Módulo puro (probado en tests/products).
 */
export type OptionGroupKind = 'size' | 'color' | 'upper' | 'sole' | 'other';

export interface OptionColor {
    nombre?: string | null;
    codigo?: string | null;
}

/** Los grupos se crean como `calzado-<característica>-<id del producto>`. */
export function optionGroupKind(code: string): OptionGroupKind {
    if (/^calzado-talla(-|$)/.test(code)) return 'size';
    if (/^calzado-color(-|$)/.test(code)) return 'color';
    if (/^calzado-capellada(-|$)/.test(code)) return 'upper';
    if (/^calzado-suela(-|$)/.test(code)) return 'sole';
    return 'other';
}

/** Paleta de colores comunes del calzado, para opciones sin código registrado. Claves sin tildes y en minúsculas. */
export const COLOR_NAMES: Readonly<Record<string, string>> = {
    negro: '#111111', blanco: '#ffffff', gris: '#9ca3af', plomo: '#6b7280', 'gris oscuro': '#4b5563', 'gris claro': '#d1d5db',
    rojo: '#dc2626', vino: '#7f1d1d', granate: '#800000', guinda: '#6d1a36', rosa: '#f472b6', rosado: '#f9a8d4', fucsia: '#d946ef',
    morado: '#7e22ce', lila: '#c4b5fd', violeta: '#8b5cf6', azul: '#2563eb', 'azul marino': '#1e3a8a', marino: '#1e3a8a',
    celeste: '#7dd3fc', turquesa: '#14b8a6', verde: '#16a34a', 'verde oliva': '#6b7a2a', oliva: '#6b7a2a', militar: '#4b5320',
    amarillo: '#facc15', mostaza: '#d4a017', naranja: '#f97316', cafe: '#6f4e37', marron: '#7b3f00', chocolate: '#5c3317',
    camel: '#c19a6b', beige: '#d6c3a5', crema: '#f5ecd2', hueso: '#efe6d0', nude: '#e3bc9a', tostado: '#a0522d', miel: '#c68e17',
    caramelo: '#af6e4d', dorado: '#d4af37', plateado: '#c0c0c0', cobre: '#b87333', bronce: '#cd7f32',
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

/** Color de una parte del nombre: la frase completa («azul marino») o, si no, su primera palabra conocida. */
function colorOfPart(part: string): string | null {
    const value = normalize(part);
    if (COLOR_NAMES[value]) return COLOR_NAMES[value];
    return value.split(' ').map(word => COLOR_NAMES[word]).find(Boolean) ?? null;
}

/**
 * Colores del círculo de una opción (hasta 3): los registrados en la opción si son hexadecimales válidos o, si no,
 * los deducidos del nombre («Negro / Blanco»). Vacío si no se reconoce ningún color.
 */
export function swatchColors(name: string, colores?: ReadonlyArray<OptionColor> | null): string[] {
    const registered = (colores ?? []).map(color => color.codigo?.trim() ?? '').filter(code => HEX.test(code));
    if (registered.length) return registered.slice(0, 3);
    const fromName = name.split(/\s*(?:\/|,|\+|&|\by\b|\s-\s)\s*/i).map(colorOfPart).filter((color): color is string => Boolean(color));
    return fromName.slice(0, 3);
}

/** Fondo CSS del círculo: un color sólido, dos en diagonal o tres en porciones. */
export function swatchBackground(colors: string[]): string | null {
    const safe = colors.filter(color => HEX.test(color)).slice(0, 3);
    if (!safe.length) return null;
    if (safe.length === 1) return safe[0];
    if (safe.length === 2) return `linear-gradient(135deg, ${safe[0]} 50%, ${safe[1]} 50%)`;
    return `conic-gradient(${safe[0]} 0 33.34%, ${safe[1]} 0 66.67%, ${safe[2]} 0)`;
}
