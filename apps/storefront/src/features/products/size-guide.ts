/**
 * Guía de tallas (ECOMM-73): cada taller publica el largo del pie, en mm, que calza cada número con su horma.
 * Módulo puro (probado en tests/products); la recomendación final es del comprador, que mide su pie.
 */
export interface WorkshopSize {
    size: string;
    lengthMm: number;
}

export interface ProductSizeChart {
    workshopName: string;
    sizes: WorkshopSize[];
    /** Verdadero si el taller no publicó su tabla y se muestra la tabla de referencia general. */
    isReference: boolean;
}

/** Grupo de opciones de talla de un producto (`calzado-talla-<id>`). */
export function isSizeOptionGroup(code: string) {
    return /^calzado-talla(-|$)/.test(code);
}

export function normalizeSize(value: string) {
    return value.trim().replace(',', '.');
}

/** Largo del número según la tabla del taller, o null si no lo publicó. */
export function lengthForSize(chart: ProductSizeChart | null | undefined, size: string | null | undefined) {
    if (!chart || !size) return null;
    return chart.sizes.find(entry => normalizeSize(entry.size) === normalizeSize(size))?.lengthMm ?? null;
}

/** Menor número cuyo largo alcanza el pie medido; null si el pie supera la tabla o no hay tabla. */
export function recommendSizeFromChart(chart: ProductSizeChart | null | undefined, footMm: number) {
    if (!chart) return null;
    return [...chart.sizes].sort((a, b) => Number(a.size) - Number(b.size)).find(entry => entry.lengthMm >= footMm) ?? null;
}

/** «24,5 cm» o «24.5 cm» según el idioma. */
export function formatCm(mm: number, locale: string) {
    return `${new Intl.NumberFormat(locale, {minimumFractionDigits: 1, maximumFractionDigits: 1}).format(mm / 10)} cm`;
}
