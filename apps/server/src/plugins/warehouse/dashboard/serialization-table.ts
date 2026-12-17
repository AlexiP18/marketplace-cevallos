import { KARDEX_PAGE_SIZES, kardexPage, normalizeKardexPageSize } from './kardex-table';
import { labelSheets, type LabelSheet } from './pending-reception';
import type { ProductInfo } from './product-info';

/**
 * ECOMM-243: filtros, páginas y selección de la tabla «Pares sin QR». Puro: la pantalla y las pruebas usan las mismas
 * reglas. Las filas son existencias de una percha sin QR propio; «Dar QR» crea una orden de serialización por fila.
 */
export type SerializationTableRow = {
    shelfId: string; shelfCode: string; variantId: string; sku: string; variantName: string;
    onHand: number; serialized: number; pending: number; product?: ProductInfo | null;
};
export type SerializationStatus = '' | 'sin-qr' | 'sobran';
export type SerializationFilter = { search: string; shelf: string; status: SerializationStatus };

export const EMPTY_SERIALIZATION_FILTER: SerializationFilter = { search: '', shelf: '', status: '' };
export const SERIALIZATION_PAGE_SIZES = KARDEX_PAGE_SIZES;
export const normalizeSerializationPageSize = normalizeKardexPageSize;
/** Pares por solicitud de «Dar QR», el máximo que admite el servidor. */
export const MAX_SERIALIZE = 1000;

export const serializationKey = (row: Pick<SerializationTableRow, 'shelfId' | 'variantId'>) => `${row.shelfId}:${row.variantId}`;
/** Solo las filas con pares sin QR tienen «Dar QR»; las que tienen QR de más se revisan contando la percha. */
export const canSerialize = (row: Pick<SerializationTableRow, 'pending'>) => row.pending > 0;
export const serializeQuantity = (row: Pick<SerializationTableRow, 'pending'>) => Math.min(row.pending, MAX_SERIALIZE);

/** Busca cada palabra en el SKU, la variante, la percha y la ficha del producto. */
export function matchesSerialization(row: SerializationTableRow, filter: SerializationFilter) {
    if (filter.shelf && row.shelfId !== filter.shelf) return false;
    if (filter.status === 'sin-qr' && row.pending <= 0) return false;
    if (filter.status === 'sobran' && row.pending >= 0) return false;
    const words = filter.search.trim().toLocaleLowerCase('es').split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const { product } = row;
    const text = [row.sku, row.variantName, row.shelfCode, product?.productName, product?.productCode, product?.variantName, ...Object.values(product?.attributes ?? {})]
        .filter(Boolean).join(' ').toLocaleLowerCase('es');
    return words.every(word => text.includes(word));
}

/** Perchas de la tabla para el filtro, sin repetir y en orden de código. */
export function serializationShelves(rows: readonly SerializationTableRow[]) {
    return [...new Map(rows.map(row => [row.shelfId, { id: row.shelfId, code: row.shelfCode }])).values()]
        .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
}

/** Filas de la página pedida; una página fuera de rango se lleva a la última. */
export function serializationPage<T>(rows: readonly T[], page: number, size: number) {
    const paged = kardexPage(Math.max(0, page) * size, size, rows.length);
    return { ...paged, rows: rows.slice(paged.page * size, paged.page * size + size) };
}

/** Marca o desmarca las claves dadas sin tocar las demás. */
export function toggleKeys(selected: ReadonlySet<string>, keys: readonly string[], on: boolean): Set<string> {
    const next = new Set(selected);
    for (const key of keys) { if (on) next.add(key); else next.delete(key); }
    return next;
}

/** Quita de la selección las filas que ya no están o que ya no tienen «Dar QR» (por ejemplo, tras darles QR). */
export function pruneSelection(selected: ReadonlySet<string>, rows: readonly SerializationTableRow[]): Set<string> {
    const live = new Set(rows.filter(canSerialize).map(serializationKey));
    return new Set([...selected].filter(key => live.has(key)));
}

/** Resultado de «Dar QR» en una fila: su orden de serialización y su lote de etiquetas. */
export type SerializedOrder = { row: SerializationTableRow; labelBatchId: string; variantId: string; pairs: number };

/**
 * Hojas de etiquetas para las órdenes creadas juntas. Etiquetas imprime un producto por PDF; cada PDF junta las órdenes de
 * ese producto (de una o varias perchas) y se parte al pasar de lo que admite una hoja. Solo las cajas aún sin imprimir.
 */
export function serializedSheets(orders: readonly SerializedOrder[]): LabelSheet[] {
    return labelSheets(orders.map(order => ({ labelBatchId: order.labelBatchId, variantId: order.variantId, pairs: order.pairs, product: order.row.product ?? null, sku: order.row.sku })), false);
}
