/**
 * ECOMM-226: columnas, columnas fijas y páginas de la tabla del kardex. Puro: la pantalla y las pruebas usan las mismas
 * reglas. Lo elegido se recuerda en este navegador.
 */
export const KARDEX_COLUMNS = [
    { key: 'sequence', label: 'N.º', pinnable: true },
    { key: 'date', label: 'Fecha', pinnable: true },
    { key: 'kind', label: 'Tipo', pinnable: true },
    { key: 'area', label: 'Área', pinnable: false },
    { key: 'product', label: 'Modelo / SKU', pinnable: true },
    { key: 'origin', label: 'Origen', pinnable: false },
    { key: 'destination', label: 'Destino', pinnable: false },
    { key: 'quantity', label: 'Cantidad', pinnable: false },
    { key: 'onHand', label: 'Físico', pinnable: false },
    { key: 'allocated', label: 'Reservado', pinnable: false },
    { key: 'user', label: 'Usuario', pinnable: false },
    { key: 'reason', label: 'Motivo', pinnable: false },
] as const;

export type KardexColumn = typeof KARDEX_COLUMNS[number]['key'];
export const MAX_PINNED = 2;
export const DEFAULT_PINNED: KardexColumn[] = ['sequence'];
export const KARDEX_PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_KARDEX_PAGE_SIZE = 25;

const KEYS = new Set<string>(KARDEX_COLUMNS.map(column => column.key));
const PINNABLE = new Set<string>(KARDEX_COLUMNS.filter(column => column.pinnable).map(column => column.key));
const ordered = (keys: Iterable<string>) => { const set = new Set(keys); return KARDEX_COLUMNS.map(column => column.key).filter(key => set.has(key)); };

/** Columnas visibles: solo las conocidas, en el orden de la tabla y al menos una. Sin dato, todas. */
export function normalizeColumns(value: unknown): KardexColumn[] {
    if (!Array.isArray(value)) return KARDEX_COLUMNS.map(column => column.key);
    const known = ordered(value.filter(key => typeof key === 'string' && KEYS.has(key)));
    return known.length ? known : KARDEX_COLUMNS.map(column => column.key);
}

/** Columnas fijas: hasta dos de las que se pueden fijar y están visibles. */
export function normalizePinned(value: unknown, visible: readonly KardexColumn[]): KardexColumn[] {
    if (!Array.isArray(value)) return DEFAULT_PINNED.filter(key => visible.includes(key));
    return ordered(value.filter(key => typeof key === 'string' && PINNABLE.has(key) && visible.includes(key as KardexColumn))).slice(0, MAX_PINNED);
}

/** Orden en pantalla: las fijas primero, luego las demás visibles. */
export const displayColumns = (visible: readonly KardexColumn[], pinned: readonly KardexColumn[]) =>
    [...pinned, ...visible.filter(key => !pinned.includes(key))];

export const normalizeKardexPageSize = (value: unknown) => (KARDEX_PAGE_SIZES as readonly number[]).includes(Number(value)) ? Number(value) : DEFAULT_KARDEX_PAGE_SIZE;

/** Página actual, páginas y filas mostradas, con el `skip` que manda el servidor. */
export function kardexPage(skip: number, take: number, total: number) {
    const pages = Math.max(1, Math.ceil(total / take));
    const page = Math.min(pages - 1, Math.floor(skip / take));
    return { page, pages, from: total ? page * take + 1 : 0, to: Math.min(total, (page + 1) * take) };
}

/** Desplazamiento izquierdo de cada columna fija, con el ancho medido de las anteriores. */
export function stickyOffsets(pinned: readonly KardexColumn[], widths: Partial<Record<KardexColumn, number>>) {
    let left = 0;
    const offsets: Partial<Record<KardexColumn, number>> = {};
    for (const key of pinned) { offsets[key] = left; left += widths[key] ?? 0; }
    return offsets;
}
