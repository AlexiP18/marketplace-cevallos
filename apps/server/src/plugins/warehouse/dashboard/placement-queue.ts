import { parsePositionCode, positionCode, type ShelfCellCount, type ShelfPendingCount } from '../shelf-layout';
import type { ProductInfo } from './product-info';
import type { ShelfProduct } from './warehouse-queries';

/** ECOMM-214: cajas leídas que esperan «Guardar». Puro: la pantalla y las pruebas usan las mismas reglas. */
export type PlacementTarget = { /** QR de la percha. */ shelf: string; shelfCode: string; level: number | null; column: number | null };
export type QueuedBox = { code: string; sku: string; product: ProductInfo | null; target: PlacementTarget; /** ECOMM-216: lugar del que sale, si ya estaba en una percha. */ from?: { shelfCode: string; position: string } | null; /** Por qué no se pudo guardar. */ error?: string };
/** Dónde está hoy la caja leída. */
export type BoxPlace = { state: string | null; shelfCode: string | null; position: string | null; relocationPending: boolean };
export type StageOutcome = 'added' | 'moved' | 'repeated' | 'already-there';

export const targetKey = (target: PlacementTarget) => `${target.shelf}|${target.level}|${target.column}`;
export const targetText = (target: PlacementTarget) => [target.shelfCode, positionCode(target)].filter(Boolean).join(' ');
export const boxesText = (count: number) => count === 1 ? '1 caja' : `${count} cajas`;

/**
 * Agrega una caja a la lista. Leída otra vez para otro lugar, cambia de lugar; para el mismo, no se repite. Si ya está
 * guardada justo ahí, no hay nada que guardar (y sale de la lista si esperaba otro lugar).
 */
export function stageBox(queue: readonly QueuedBox[], box: QueuedBox, place: BoxPlace): { queue: QueuedBox[]; outcome: StageOutcome } {
    const rest = queue.filter(item => item.code !== box.code);
    if (place.state === 'EN_PERCHA' && !place.relocationPending && place.shelfCode === box.target.shelfCode && (place.position ?? '') === positionCode(box.target)) return { queue: rest, outcome: 'already-there' };
    const previous = queue.find(item => item.code === box.code);
    if (previous && targetKey(previous.target) === targetKey(box.target)) return { queue: queue.map(item => item === previous ? box : item), outcome: 'repeated' };
    return { queue: [box, ...rest], outcome: previous ? 'moved' : 'added' };
}

/** ECOMM-216: percha y posición de las que sale una caja leída; `null` si no estaba en ninguna. */
export const boxOrigin = (place: BoxPlace) => place.state === 'EN_PERCHA' && place.shelfCode ? { shelfCode: place.shelfCode, position: place.position ?? '' } : null;

/**
 * ECOMM-216: lo que cambia en cada lugar de una percha cuando se guarden las cajas leídas: las que entran y las que salen.
 * Una caja que vuelve a su mismo lugar (por reubicar) no cambia la cuenta.
 */
export function pendingAt(queue: readonly QueuedBox[], shelfCode: string): ShelfPendingCount[] {
    const places = new Map<string, ShelfPendingCount>();
    const add = (position: string, key: 'adding' | 'leaving') => {
        const entry = places.get(position) ?? { ...parsePositionCode(position), adding: 0, leaving: 0 };
        entry[key] += 1;
        places.set(position, entry);
    };
    for (const { from, target } of queue) {
        const position = positionCode(target);
        if (from && from.shelfCode === target.shelfCode && from.position === position) continue;
        if (target.shelfCode === shelfCode) add(position, 'adding');
        if (from?.shelfCode === shelfCode) add(from.position, 'leaving');
    }
    return [...places.values()];
}

/** Un producto en un lugar de la percha. */
export const productKey = (row: { sku: string; level: number | null; column: number | null }) => `${row.sku}|${positionCode(row)}`;
/** ECOMM-217: cajas leídas de un producto para un lugar: cuántas vienen de otro, cuántas ya estaban ahí y cuántas fallaron al guardar. */
export type PendingProduct = ShelfProduct & { moved: number; confirming: number; failed: number };
const staysPut = ({ from, target }: QueuedBox) => from?.shelfCode === target.shelfCode && from.position === positionCode(target);

/** ECOMM-217: las cajas leídas para una percha, por producto y lugar, con la última lectura primero. */
export function pendingProducts(queue: readonly QueuedBox[], shelfCode: string): PendingProduct[] {
    const rows = new Map<string, PendingProduct>();
    for (const box of queue) {
        if (box.target.shelfCode !== shelfCode) continue;
        const { level, column } = box.target;
        const key = productKey({ sku: box.sku, level, column });
        const row = rows.get(key) ?? { variantId: box.product?.variantId ?? '', sku: box.sku, variantName: box.product?.variantName ?? '', level, column, pairs: 0, picked: 0, relocation: 0, product: box.product, moved: 0, confirming: 0, failed: 0 };
        row.pairs += 1;
        if (staysPut(box)) row.confirming += 1; else if (box.from) row.moved += 1;
        if (box.error) row.failed += 1;
        rows.set(key, row);
    }
    return [...rows.values()];
}

/** ECOMM-217: cajas guardadas de una percha que salen de su lugar al guardar, por `productKey`. */
export function leavingProducts(queue: readonly QueuedBox[], shelfCode: string) {
    const counts = new Map<string, number>();
    for (const box of queue) {
        if (box.from?.shelfCode !== shelfCode || staysPut(box)) continue;
        const key = `${box.sku}|${box.from.position}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
}

/** ECOMM-217: los productos de una percha con una caja ya guardada, para que no desaparezca hasta que el servidor responda. */
export function withSavedProduct(rows: readonly ShelfProduct[], shelfCode: string, box: QueuedBox): ShelfProduct[] {
    const { from, target } = box;
    const left = from?.shelfCode === shelfCode
        ? rows.map(row => productKey(row) === `${box.sku}|${from.position}` ? { ...row, pairs: row.pairs - 1 } : row).filter(row => row.pairs > 0)
        : [...rows];
    if (target.shelfCode !== shelfCode) return left;
    const { level, column } = target;
    const key = productKey({ sku: box.sku, level, column });
    if (left.some(row => productKey(row) === key)) return left.map(row => productKey(row) === key ? { ...row, pairs: row.pairs + 1 } : row);
    return [...left, { variantId: box.product?.variantId ?? '', sku: box.sku, variantName: box.product?.variantName ?? '', level, column, pairs: 1, picked: 0, relocation: 0, product: box.product }];
}

type MapCell = ShelfCellCount & { shelfId: string; picked: number };
type MapData = { shelves: Array<{ id: string; code: string; pairs: number }>; cells: MapCell[] };
/**
 * ECOMM-216: el mapa de perchas con una caja ya guardada. Se aplica al guardar cada una, para que los cuadros no bajen y
 * vuelvan a subir mientras termina el resto; al final la pantalla vuelve a pedir el mapa al servidor.
 */
export function withSavedBox<T extends MapData>(map: T, box: QueuedBox): T {
    const idOf = (code: string) => map.shelves.find(shelf => shelf.code === code)?.id;
    const change = (cells: MapCell[], shelfCode: string, position: string, by: 1 | -1) => {
        const shelfId = idOf(shelfCode);
        if (!shelfId) return cells;
        const { level, column } = parsePositionCode(position);
        const at = cells.findIndex(cell => cell.shelfId === shelfId && cell.level === level && cell.column === column);
        if (at < 0) return by > 0 ? [...cells, { shelfId, level, column, pairs: 1, picked: 0, relocation: 0 }] : cells;
        return cells.map((cell, index) => index === at ? { ...cell, pairs: Math.max(0, cell.pairs + by) } : cell);
    };
    const { from, target } = box;
    const cells = change(from ? change(map.cells, from.shelfCode, from.position, -1) : map.cells, target.shelfCode, positionCode(target), 1);
    const shelves = map.shelves.map(shelf => ({ ...shelf, pairs: shelf.pairs + (shelf.code === target.shelfCode ? 1 : 0) - (shelf.code === from?.shelfCode ? 1 : 0) }));
    return { ...map, shelves, cells };
}

/** «P-A01 N2-C1 (3) y P-A01 N1 (1)», en el orden en que se leyeron. */
export function queueSummary(queue: readonly QueuedBox[]) {
    const counts = new Map<string, number>();
    for (const box of [...queue].reverse()) counts.set(targetText(box.target), (counts.get(targetText(box.target)) ?? 0) + 1);
    const parts = [...counts].map(([text, count]) => counts.size === 1 ? text : `${text} (${count})`);
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0] ?? '';
}
