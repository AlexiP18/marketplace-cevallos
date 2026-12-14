import { levelColumns, type ShelfLayout, type ShelfPendingCount, type ShelfPosition } from '../shelf-layout';
import type { ProductInfo } from './product-info';

/** ECOMM-216: traslado de cajas de un lugar a otro. Puro: la pantalla lo dibuja y el servidor vuelve a validar. */
export type MovableRow = { variantId: string; sku: string; level: number | null; column: number | null; /** QR de las cajas, de la más antigua a la más nueva. */ codes: string[]; /** Pares de la variante sin reserva en la percha. */ free: number; product: ProductInfo | null };
/** Lugar del dibujo; sin nivel, las cajas que no tienen posición. */
export type Place = ShelfPosition;
export type MoveLine = { variantId: string; sku: string; product: ProductInfo | null; codes: string[]; /** Lo más que se puede trasladar. */ limit: number };

export const samePlace = (a: Place | null, b: Place | null) => Boolean(a && b) && a!.level === b!.level && a!.column === b!.column;

/** Si el dibujo tiene un cuadro para esa posición. */
const hasCell = (layout: ShelfLayout, { level, column }: ShelfPosition) => {
    if (level == null || level > layout.levels) return false;
    const columns = levelColumns(layout, level);
    return !columns || (column != null && column <= columns);
};
/** Lugar del dibujo donde se cuenta una caja; sin nivel si no tiene un cuadro. */
export const placeOf = (layout: ShelfLayout, position: ShelfPosition): Place => !hasCell(layout, position) ? { level: null, column: null } : levelColumns(layout, position.level!) ? position : { level: position.level, column: null };
/** Filas de un lugar, como las cuenta el dibujo: un nivel sin columnas reúne todas las suyas. */
export function rowsAt(layout: ShelfLayout, rows: readonly MovableRow[], place: Place) {
    if (place.level == null) return rows.filter(row => !hasCell(layout, row));
    return rows.filter(row => hasCell(layout, row) && row.level === place.level && (place.column == null || row.column === place.column));
}

/**
 * Una línea por variante del lugar. Dentro de la misma percha se puede mover todo. A otra percha, solo los pares sin
 * reserva: los reservados por pedidos se quedan para su alistamiento.
 */
export function moveLines(rows: readonly MovableRow[], otherShelf: boolean): MoveLine[] {
    const lines = new Map<string, MoveLine>();
    for (const row of rows) {
        const line = lines.get(row.variantId);
        const codes = [...(line?.codes ?? []), ...row.codes];
        lines.set(row.variantId, { variantId: row.variantId, sku: row.sku, product: row.product, codes, limit: otherShelf ? Math.min(codes.length, row.free) : codes.length });
    }
    return [...lines.values()];
}

/** Cantidad escrita: vacía es 0; `null` si no es un entero o pasa del límite. */
export function moveQuantity(text: string | undefined, limit: number) {
    const value = (text ?? '').trim();
    if (!value) return 0;
    return /^\d+$/.test(value) && Number(value) <= limit ? Number(value) : null;
}

/**
 * Cajas que se trasladan: primero las escaneadas y, si faltan, las que llevan más tiempo en el lugar. `unscanned` cuenta
 * las que se eligieron así en un traslado parcial: ahí importa cuál caja se toma.
 */
export function moveSelection(lines: readonly MoveLine[], quantities: Readonly<Record<string, string>>, scanned: ReadonlySet<string>) {
    const codes: string[] = [];
    const invalid: string[] = [];
    let unscanned = 0;
    for (const line of lines) {
        const quantity = moveQuantity(quantities[line.variantId], line.limit);
        if (quantity == null) { invalid.push(line.variantId); continue; }
        const first = line.codes.filter(code => scanned.has(code));
        codes.push(...[...first, ...line.codes.filter(code => !scanned.has(code))].slice(0, quantity));
        if (quantity < line.codes.length) unscanned += Math.max(0, quantity - first.length);
    }
    return { codes, invalid, unscanned };
}

/** Lo que sale de cada cuadro del origen y lo que entra en el destino, para los dos dibujos. */
export function movePending(rows: readonly MovableRow[], codes: readonly string[], to: Place | null): { leaving: ShelfPendingCount[]; adding: ShelfPendingCount[] } {
    const chosen = new Set(codes);
    const leaving = rows.map(row => ({ level: row.level, column: row.column, adding: 0, leaving: row.codes.filter(code => chosen.has(code)).length })).filter(row => row.leaving > 0);
    return { leaving, adding: to && codes.length ? [{ ...to, adding: codes.length, leaving: 0 }] : [] };
}
