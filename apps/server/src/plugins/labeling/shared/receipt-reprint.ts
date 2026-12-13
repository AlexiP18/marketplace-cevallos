/**
 * ECOMM-205: contrato del enlace a Etiquetas para imprimir los QR ya emitidos de uno o varios ingresos de bodega. Lo
 * arman Bodega (un ingreso) y Catálogo (los ingresos de la tabla de combinaciones); lo lee Etiquetas. Puro.
 *   Un ingreso:  ?lote=<uuid>&variante=<id>&pares=<n>
 *   Varios:      ?lotes=<uuid>:<id>:<n>,<uuid>:<id>:<n>
 * ECOMM-212: una variante puede tener varios ingresos, y `solo=recepcion` imprime nada más las cajas sin percha.
 */
export type ReceiptReprintEntry = { batch: string; variantId: string; pairs: number };

const BATCH = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
/** Ingresos por PDF. */
export const MAX_REPRINT_BATCHES = 200;

export function receiptReprintSearch(entries: ReceiptReprintEntry[], onlyReception = false): Record<string, string> {
    const only: Record<string, string> = onlyReception ? { solo: 'recepcion' } : {};
    if (entries.length === 1) return { lote: entries[0].batch, variante: entries[0].variantId, pares: String(entries[0].pairs), ...only };
    return { lotes: entries.map(entry => `${entry.batch}:${entry.variantId}:${entry.pairs}`).join(','), ...only };
}

/** Lee la lista `lotes`; vacía si falta o si algún ingreso no es válido. Sin lotes repetidos. */
export function parseReprintList(value: string): ReceiptReprintEntry[] {
    const parts = value.replace(/^"(.*)"$/, '$1').split(',').filter(Boolean);
    if (!parts.length || parts.length > MAX_REPRINT_BATCHES) return [];
    const entries = parts.map(part => {
        const [batch, variantId, pairs] = part.split(':');
        return { batch, variantId, pairs: Number(pairs) };
    });
    if (entries.some(entry => !BATCH.test(entry.batch ?? '') || !/^\d+$/.test(entry.variantId ?? '') || !Number.isInteger(entry.pairs) || entry.pairs < 1)) return [];
    if (new Set(entries.map(entry => entry.batch)).size !== entries.length) return [];
    return entries;
}
