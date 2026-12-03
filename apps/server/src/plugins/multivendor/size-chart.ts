/**
 * Tabla de tallas de un taller (ECOMM-73): para cada número, el largo del pie (talón al dedo más largo) que calza
 * con la horma del taller, en milímetros. Módulo puro: lo usan el servicio (autoridad) y el dashboard (validación previa).
 */
export interface WorkshopSize {
    size: string;
    lengthMm: number;
}

export const SIZE_CHART_LIMITS = { maxEntries: 40, minMm: 80, maxMm: 350 } as const;

/**
 * Tabla de referencia general (medidas promedio del mercado ecuatoriano, del 20 al 45). La usan los talleres que aún
 * no guardaron la suya: el dashboard la muestra para editarla y la tienda la presenta como referencia, no como la
 * medida de la horma del taller.
 */
export const REFERENCE_SIZE_CHART: readonly WorkshopSize[] = ([
    ['20', 123], ['21', 130], ['22', 135], ['23', 140], ['24', 150], ['25', 155], ['26', 160], ['27', 165], ['28', 175],
    ['29', 180], ['30', 185], ['31', 190], ['32', 200], ['33', 205], ['34', 215], ['35', 220], ['36', 225], ['37', 235],
    ['38', 240], ['39', 245], ['40', 255], ['41', 260], ['42', 265], ['43', 275], ['44', 280], ['45', 285],
] as const).map(([size, lengthMm]) => ({ size, lengthMm }));
/** Números enteros o medios (por ejemplo, 38 o 38.5), entre 10 y 59. */
export const SIZE_PATTERN = /^[1-5]\d(\.5)?$/;

export function normalizeSize(value: string) {
    return value.trim().replace(',', '.');
}

/** Ordena por número y valida la tabla. Devuelve la tabla normalizada o el primer error, en español. */
export function validateSizeChart(entries: ReadonlyArray<{ size: string; lengthMm: number }>): { value: WorkshopSize[] } | { error: string } {
    if (!entries.length) return { error: 'Agrega al menos un número. Para usar la tabla de referencia, restablécela.' };
    if (entries.length > SIZE_CHART_LIMITS.maxEntries) return { error: `La tabla admite hasta ${SIZE_CHART_LIMITS.maxEntries} números.` };
    const seen = new Set<string>();
    const value: WorkshopSize[] = [];
    for (const entry of entries) {
        const size = normalizeSize(String(entry.size ?? ''));
        if (!SIZE_PATTERN.test(size)) return { error: `«${entry.size}» no es un número de calzado válido (por ejemplo, 38 o 38.5).` };
        if (seen.has(size)) return { error: `El número ${size} está repetido.` };
        seen.add(size);
        const mm = Number(entry.lengthMm);
        if (!Number.isInteger(mm) || mm < SIZE_CHART_LIMITS.minMm || mm > SIZE_CHART_LIMITS.maxMm) {
            return { error: `El largo del número ${size} debe estar entre ${SIZE_CHART_LIMITS.minMm / 10} y ${SIZE_CHART_LIMITS.maxMm / 10} cm.` };
        }
        value.push({ size, lengthMm: mm });
    }
    value.sort((a, b) => Number(a.size) - Number(b.size));
    for (let index = 1; index < value.length; index++) {
        if (value[index].lengthMm <= value[index - 1].lengthMm) {
            return { error: `El número ${value[index].size} debe medir más que el ${value[index - 1].size}.` };
        }
    }
    return { value };
}

/** Número recomendado: el menor cuyo largo alcanza el pie medido. Null si el pie supera la tabla o no hay tabla. */
export function recommendSizeFromChart(chart: ReadonlyArray<WorkshopSize>, footMm: number): string | null {
    return [...chart].sort((a, b) => Number(a.size) - Number(b.size)).find(entry => entry.lengthMm >= footMm)?.size ?? null;
}

/**
 * ECOMM-139: bloques de la tabla de tallas en el dashboard. Los números menores que 20 van con los pequeños y los
 * mayores que 45 con los grandes; los medios números quedan en el bloque de su número entero (26.5 es pequeño).
 */
export const SIZE_BLOCKS = [
    { id: 'SMALL', label: 'Pequeño', range: '20–26', below: 27 },
    { id: 'MEDIUM', label: 'Mediano', range: '27–36', below: 37 },
    { id: 'LARGE', label: 'Grande', range: '37–45', below: Infinity },
] as const;
export type SizeBlockId = typeof SIZE_BLOCKS[number]['id'];

export function sizeBlockOf(size: string): SizeBlockId {
    const value = Number(normalizeSize(size));
    return (SIZE_BLOCKS.find(block => value < block.below) ?? SIZE_BLOCKS[SIZE_BLOCKS.length - 1]).id;
}

/** Error si un número escrito en un bloque no le corresponde (por ejemplo, 30 en Pequeño). */
export function checkSizeBlocks(entries: ReadonlyArray<{ size: string; block: SizeBlockId }>): string | null {
    for (const entry of entries) {
        const size = normalizeSize(entry.size);
        if (!SIZE_PATTERN.test(size)) continue;
        if (sizeBlockOf(size) !== entry.block) {
            const block = SIZE_BLOCKS.find(item => item.id === entry.block)!;
            return `El número ${size} no corresponde al bloque ${block.label} (${block.range}). Agrégalo en su bloque.`;
        }
    }
    return null;
}
