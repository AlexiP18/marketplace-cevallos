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
 * ECOMM-208: bloques de la tabla de tallas en el dashboard. Salen de los rangos de talla del taller (los comunes que no
 * eliminó ni ocultó, con el desde/hasta que les dio, y los propios), ordenados por su primer número. Un medio número va
 * con su número entero (26.5 va con el 26). Los números que no caen en ningún rango van en «Otros números».
 * Antes (ECOMM-139) eran tres bloques fijos: Pequeño (20–26), Mediano (27–36) y Grande (37–45).
 */
export type SizeBlock = { id: string; label: string; from: number; to: number };
export const OTHER_SIZE_BLOCK = 'OTHER';

export function sizeBlocksFrom(ranges: ReadonlyArray<{ value: string; label: string; from: number; to: number; hidden?: boolean }>): SizeBlock[] {
    return ranges.filter(range => !range.hidden && Number.isInteger(range.from) && Number.isInteger(range.to))
        .map(range => ({ id: range.value, label: range.label, from: range.from, to: range.to }))
        .sort((a, b) => a.from - b.from || a.to - b.to);
}

export function sizeBlockTitle(block: Pick<SizeBlock, 'label' | 'from' | 'to'>) {
    return `${block.label} (${block.from}–${block.to})`;
}

/** Bloque de un número: el rango que contiene su número entero, o «Otros números». */
export function sizeBlockOf(size: string, blocks: readonly SizeBlock[]): string {
    const value = Math.floor(Number(normalizeSize(size)));
    if (!Number.isFinite(value)) return OTHER_SIZE_BLOCK;
    return blocks.find(block => value >= block.from && value <= block.to)?.id ?? OTHER_SIZE_BLOCK;
}

/** Error si un número escrito en un bloque no le corresponde (por ejemplo, 30 en Pequeño, o 46 en «Otros números» cuando hay un rango 46–50). */
export function checkSizeBlocks(entries: ReadonlyArray<{ size: string; block: string }>, blocks: readonly SizeBlock[]): string | null {
    for (const entry of entries) {
        const size = normalizeSize(entry.size);
        if (!SIZE_PATTERN.test(size)) continue;
        const belongs = sizeBlockOf(size, blocks);
        if (belongs === entry.block) continue;
        const own = blocks.find(item => item.id === belongs);
        if (own) return `El número ${size} corresponde al rango ${sizeBlockTitle(own)}. Agrégalo en su bloque.`;
        const block = blocks.find(item => item.id === entry.block);
        return `El número ${size} no está en el rango ${block ? sizeBlockTitle(block) : ''}. Agrégalo en «Otros números» o crea un rango que lo incluya.`;
    }
    return null;
}
