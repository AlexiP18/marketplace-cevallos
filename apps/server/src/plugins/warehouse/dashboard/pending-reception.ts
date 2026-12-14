import { MAX_REPRINT_BATCHES, receiptReprintSearch } from '../../labeling/shared/receipt-reprint';
import type { ProductInfo } from './product-info';

export type PendingReceipt = { id: string; createdAt: string; variantId: string; sku: string; quantity: number; pending: number; unprinted: number; labelBatchId: string; reason: string; groupId: string | null; groupName: string | null; /** ECOMM-214: percha prevista al registrar el ingreso. */ destinationShelfCode?: string | null; product: ProductInfo | null };
export type PendingLegacy = { variantId: string; sourceLocationId: string; sku: string; sourceName: string; onHand: number; allocated: number; product: ProductInfo | null };
export type PendingReception = { receipts: PendingReceipt[]; legacy: PendingLegacy[] };

/** Fila del panel: un ingreso con pares en recepción o el stock anterior sin QR de una variante. `receipt` falta en el segundo. */
export type PendingRow = { key: string; sku: string; product: ProductInfo | null; pairs: number; receipt?: PendingReceipt; legacy?: PendingLegacy };
export type PendingGroup = { id: string; name: string; rows: PendingRow[] };

/** Filas del panel: primero los ingresos unidos, cada uno con sus variantes, y después el resto (`id` vacío). Los pares reservados no cuentan. */
export function pendingGroups({ receipts, legacy }: PendingReception): PendingGroup[] {
    const groups = new Map<string, PendingGroup>();
    const single: PendingGroup = { id: '', name: '', rows: [] };
    for (const receipt of receipts) {
        const row = { key: `r:${receipt.id}`, sku: receipt.sku, product: receipt.product, pairs: receipt.pending, receipt };
        if (!receipt.groupId) { single.rows.push(row); continue; }
        const group = groups.get(receipt.groupId) ?? { id: receipt.groupId, name: receipt.groupName ?? '', rows: [] };
        group.rows.push(row);
        groups.set(receipt.groupId, group);
    }
    for (const row of legacy) if (row.onHand > row.allocated) single.rows.push({ key: `l:${row.variantId}:${row.sourceLocationId}`, sku: row.sku, product: row.product, pairs: row.onHand - row.allocated, legacy: row });
    const order = (a: PendingRow, b: PendingRow) => (a.product?.productName ?? a.sku).localeCompare(b.product?.productName ?? b.sku, 'es')
        || (a.product?.attributes.color ?? '').localeCompare(b.product?.attributes.color ?? '', 'es') || a.sku.localeCompare(b.sku, 'es', { numeric: true });
    return [...groups.values(), single].filter(group => group.rows.length).map(group => ({ ...group, rows: group.rows.sort(order) }));
}

/** ECOMM-214: percha de destino común de las filas; vacío si no tienen o si van a perchas distintas. */
export function commonDestination(rows: PendingRow[]) {
    const codes = new Set(rows.map(row => row.receipt?.destinationShelfCode ?? ''));
    return codes.size === 1 ? [...codes][0] : '';
}

export const matchesPending = (row: PendingRow, search: string) => {
    const words = search.trim().toLocaleLowerCase('es').split(/\s+/).filter(Boolean);
    const { product } = row;
    const text = [row.sku, product?.productName, product?.productCode, product?.variantName, ...Object.entries(product?.attributes ?? {}).flat(), row.receipt?.groupName, row.receipt?.reason, row.receipt?.destinationShelfCode].join(' ').toLocaleLowerCase('es');
    return words.every(word => text.includes(word));
};

/** Etiquetas por PDF que admite la hoja. */
const MAX_LABELS = 1000;
export type LabelSheet = { key: string; title: string; pairs: number; search: Record<string, string> };

/**
 * Enlaces a Etiquetas de las cajas sin percha elegidas. Etiquetas trabaja con un producto por hoja, así que hay uno por
 * producto, en partes si pasa de lo que admite un PDF. El stock sin QR no entra: primero necesita su ingreso.
 */
export function labelSheets(rows: Array<{ labelBatchId: string; variantId: string; pairs: number; product: ProductInfo | null; sku: string }>, onlyReception = true): LabelSheet[] {
    const products = new Map<string, { title: string; parts: Array<Array<{ batch: string; variantId: string; pairs: number }>> }>();
    for (const row of rows) {
        if (row.pairs < 1) continue;
        const id = row.product?.productId ?? row.variantId;
        const product = products.get(id) ?? { title: row.product?.productName || row.sku, parts: [[]] };
        products.set(id, product);
        const last = product.parts[product.parts.length - 1];
        const used = last.reduce((sum, entry) => sum + entry.pairs, 0);
        const entry = { batch: row.labelBatchId, variantId: row.variantId, pairs: row.pairs };
        if (last.length && (used + row.pairs > MAX_LABELS || last.length >= MAX_REPRINT_BATCHES)) product.parts.push([entry]);
        else last.push(entry);
    }
    return [...products].flatMap(([id, { title, parts }]) => parts.map((entries, index) => ({
        key: `${id}-${index}`, title: parts.length > 1 ? `${title}, parte ${index + 1} de ${parts.length}` : title,
        pairs: entries.reduce((sum, entry) => sum + entry.pairs, 0), search: receiptReprintSearch(entries, onlyReception),
    })));
}
