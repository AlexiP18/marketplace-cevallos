import { matchesPickLine } from './pick-line-search';

/**
 * ECOMM-149: estado de cada pedido en Alistamiento, para la lista de tarjetas. Módulo puro (lo prueba node:test).
 */
export type PickShelf = { shelfId: string; code: string; quantity: number; scanned: number };
export type PickLine = { id: string; variantId: string; sku: string; productName: string; productCode: string; variantName: string; quantity: number; scanned: number; unlocated: number; shelves: PickShelf[] };
export type PickOrderCard = { id: string; code: string; state: string; placedAt?: string; customer?: { name: string } | null; lines: PickLine[] };
export type PickStatus = 'READY' | 'IN_PROGRESS' | 'PENDING' | 'BLOCKED';

export function pickSummary(order: PickOrderCard) {
    const pairs = order.lines.reduce((sum, line) => sum + line.quantity, 0);
    const scanned = order.lines.reduce((sum, line) => sum + Math.min(line.scanned, line.quantity), 0);
    const blocked = order.lines.some(line => line.unlocated > 0);
    const status: PickStatus = blocked ? 'BLOCKED' : pairs > 0 && scanned >= pairs ? 'READY' : scanned > 0 ? 'IN_PROGRESS' : 'PENDING';
    return { pairs, scanned, status, percent: pairs ? Math.round(scanned * 100 / pairs) : 0 };
}

/** ECOMM-149: fecha del pedido en las tarjetas («3 dic 2026, 14:05»); vacío si no hay fecha válida. */
export function pickDate(value?: string | null) {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }) : '';
}

/** ECOMM-149: el modal de escaneo sigue abierto hasta validar todos los pares del pedido. */
export const pickComplete = (order: PickOrderCard | null | undefined) => !order || pickSummary(order).status === 'READY';

export const PICK_STATUS_LABELS: Record<PickStatus, string> = { READY: 'Listo', IN_PROGRESS: 'Alistando', PENDING: 'Por alistar', BLOCKED: 'Sin percha' };

/** Primero lo que se puede alistar (en curso, luego por alistar), después lo bloqueado y al final lo listo. */
const ORDER: Record<PickStatus, number> = { IN_PROGRESS: 0, PENDING: 1, BLOCKED: 2, READY: 3 };
export function sortPickOrders<T extends PickOrderCard>(orders: T[]): T[] {
    return [...orders].sort((a, b) => ORDER[pickSummary(a).status] - ORDER[pickSummary(b).status]);
}

/** Busca por cliente (ECOMM-149), código del pedido, producto, código del producto, variante o SKU de sus líneas. */
export function matchesPickOrder(order: PickOrderCard, query: string) {
    if (!query.trim()) return true;
    const folded = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');
    if (order.customer?.name && folded(order.customer.name).includes(folded(query.trim()))) return true;
    return order.lines.some(line => matchesPickLine({ ...line, orderCode: order.code }, query)) || matchesPickLine({ orderCode: order.code, productName: '', productCode: '', variantName: '', sku: '', scanned: 0, quantity: 0 }, query);
}

/**
 * Línea y percha a la que va un QR leído para un pedido: la elegida en el detalle si es de esa variante, o la primera
 * percha pendiente de esa variante. `null` si el par no corresponde a nada pendiente del pedido.
 */
export function pickTarget(order: PickOrderCard, variantId: string, preferred?: { lineId: string; shelfId: string } | null) {
    const chosen = preferred && order.lines.find(line => line.id === preferred.lineId && String(line.variantId) === String(variantId));
    const chosenShelf = chosen?.shelves.find(shelf => shelf.shelfId === preferred!.shelfId && shelf.scanned < shelf.quantity);
    if (chosen && chosenShelf) return { lineId: chosen.id, shelfId: chosenShelf.shelfId };
    for (const line of order.lines) {
        if (String(line.variantId) !== String(variantId)) continue;
        const shelf = line.shelves.find(item => item.scanned < item.quantity);
        if (shelf) return { lineId: line.id, shelfId: shelf.shelfId };
    }
    return null;
}
