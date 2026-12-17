import { MAX_REPRINT_BATCHES, receiptReprintSearch } from '../../labeling/shared/receipt-reprint';
import type { ProductInfo } from './product-info';

export type PendingReceipt = { id: string; createdAt: string; variantId: string; sku: string; quantity: number; pending: number; unprinted: number; labelBatchId: string; reason: string; groupId: string | null; groupName: string | null; orderNumber: number; product: ProductInfo | null };
export type PendingLegacy = { variantId: string; sourceLocationId: string; sku: string; sourceName: string; onHand: number; allocated: number; product: ProductInfo | null };
export type PendingReception = { receipts: PendingReceipt[]; legacy: PendingLegacy[] };

/** Fila del panel: un ingreso con pares en recepción o el stock anterior sin QR de una variante. `receipt` falta en el segundo. */
export type PendingRow = { key: string; sku: string; product: ProductInfo | null; pairs: number; receipt?: PendingReceipt; legacy?: PendingLegacy };
/**
 * ECOMM-221: una orden de ingreso reúne lo que se guardó junto. Está «Etiquetada» cuando ya se generaron las etiquetas de
 * todos sus pares sin percha; `SIN_QR` es el stock anterior, que todavía no tiene orden.
 */
export type OrderStatus = 'POR_ETIQUETAR' | 'ETIQUETADA' | 'SIN_QR';
export type PendingOrder = { id: string; name: string; number: number; createdAt: string; status: OrderStatus; pairs: number; unprinted: number; rows: PendingRow[] };

/** Nombre de una orden: el que se le puso al unificarla o su número. */
export const orderName = (receipt: { groupName: string | null; orderNumber: number }) => receipt.groupName || `Orden n.º ${receipt.orderNumber}`;
export const orderKeyOf = (receipt: { id: string; groupId: string | null }) => receipt.groupId ?? `r:${receipt.id}`;

/** Órdenes del panel, de la más reciente a la más antigua, y al final el stock anterior sin QR. Los pares reservados no cuentan. */
export function pendingOrders({ receipts, legacy }: PendingReception): PendingOrder[] {
    const orders = new Map<string, PendingOrder>();
    for (const receipt of receipts) {
        const id = orderKeyOf(receipt);
        const order = orders.get(id) ?? { id, name: orderName(receipt), number: receipt.orderNumber, createdAt: receipt.createdAt, status: 'ETIQUETADA' as const, pairs: 0, unprinted: 0, rows: [] };
        order.rows.push({ key: `r:${receipt.id}`, sku: receipt.sku, product: receipt.product, pairs: receipt.pending, receipt });
        order.pairs += receipt.pending;
        order.unprinted += receipt.unprinted;
        if (receipt.createdAt > order.createdAt) order.createdAt = receipt.createdAt;
        if (order.unprinted) order.status = 'POR_ETIQUETAR';
        orders.set(id, order);
    }
    const withoutQr = legacy.filter(row => row.onHand > row.allocated).map(row => ({ key: `l:${row.variantId}:${row.sourceLocationId}`, sku: row.sku, product: row.product, pairs: row.onHand - row.allocated, legacy: row }));
    const order = (a: PendingRow, b: PendingRow) => (a.product?.productName ?? a.sku).localeCompare(b.product?.productName ?? b.sku, 'es')
        || (a.product?.attributes.color ?? '').localeCompare(b.product?.attributes.color ?? '', 'es') || a.sku.localeCompare(b.sku, 'es', { numeric: true });
    const list = [...orders.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.number - a.number);
    const total = withoutQr.reduce((sum, row) => sum + row.pairs, 0);
    if (withoutQr.length) list.push({ id: 'sin-qr', name: 'Stock anterior sin QR', number: 0, createdAt: '', status: 'SIN_QR', pairs: total, unprinted: total, rows: withoutQr });
    return list.map(item => ({ ...item, rows: [...item.rows].sort(order) }));
}

export const matchesPending = (row: PendingRow, search: string) => {
    const words = search.trim().toLocaleLowerCase('es').split(/\s+/).filter(Boolean);
    const { product } = row;
    const text = [row.sku, product?.productName, product?.productCode, product?.variantName, ...Object.entries(product?.attributes ?? {}).flat(), row.receipt && orderName(row.receipt), row.receipt?.reason].join(' ').toLocaleLowerCase('es');
    return words.every(word => text.includes(word));
};

/** Etiquetas por PDF que admite la hoja. */
const MAX_LABELS = 1000;
export type LabelSheet = { key: string; title: string; pairs: number; search: Record<string, string> };

/**
 * Enlaces a Etiquetas de las cajas sin percha elegidas. Etiquetas trabaja con un producto por hoja, así que hay uno por
 * producto, en partes si pasa de lo que admite un PDF. El stock sin QR no entra: primero necesita su orden. Con `orderId`,
 * Etiquetas ofrece volver a esa orden. ECOMM-223: `pairs` son las cajas sin imprimir, salvo en una reimpresión.
 */
export function labelSheets(rows: Array<{ labelBatchId: string; variantId: string; pairs: number; product: Pick<ProductInfo, 'productId' | 'productName'> | null; sku: string }>, onlyReception = true, orderId = '', reprint = false): LabelSheet[] {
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
        pairs: entries.reduce((sum, entry) => sum + entry.pairs, 0), search: { ...receiptReprintSearch(entries, onlyReception, reprint), ...(orderId ? { orden: orderId } : {}) },
    })));
}
