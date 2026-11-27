/**
 * ECOMM-145: búsqueda de líneas de alistamiento por código del pedido, nombre o código del producto, variante o SKU, sin
 * distinguir mayúsculas ni tildes. Cada palabra escrita debe aparecer en alguno de esos datos.
 */
export type PickLineSearchable = { orderCode: string; productName: string; productCode: string; variantName: string; sku: string; scanned: number; quantity: number };

const plain = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function matchesPickLine(line: PickLineSearchable, query: string) {
    const haystack = plain([line.orderCode, line.productName, line.productCode, line.variantName, line.sku].join(' '));
    return plain(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

export function pickLineLabel(line: PickLineSearchable) {
    return `${line.orderCode} · ${line.productName}${line.productCode ? ` (${line.productCode})` : ''} · ${line.variantName} · ${line.scanned}/${line.quantity}`;
}
