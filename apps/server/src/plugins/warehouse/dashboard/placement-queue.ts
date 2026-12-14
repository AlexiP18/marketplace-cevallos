import { positionCode } from '../shelf-layout';
import type { ProductInfo } from './product-info';

/** ECOMM-214: cajas leídas que esperan «Guardar». Puro: la pantalla y las pruebas usan las mismas reglas. */
export type PlacementTarget = { /** QR de la percha. */ shelf: string; shelfCode: string; level: number | null; column: number | null };
export type QueuedBox = { code: string; sku: string; product: ProductInfo | null; target: PlacementTarget; /** Por qué no se pudo guardar. */ error?: string };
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

/** «P-A01 N2-C1 (3) y P-A01 N1 (1)», en el orden en que se leyeron. */
export function queueSummary(queue: readonly QueuedBox[]) {
    const counts = new Map<string, number>();
    for (const box of [...queue].reverse()) counts.set(targetText(box.target), (counts.get(targetText(box.target)) ?? 0) + 1);
    const parts = [...counts].map(([text, count]) => counts.size === 1 ? text : `${text} (${count})`);
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0] ?? '';
}
