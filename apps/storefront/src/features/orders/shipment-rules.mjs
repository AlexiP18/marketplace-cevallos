/** ECOMM-177: pedidos de taller cuyo despacho ya se avisó en este navegador. */
export const SHIPPED_ANNOUNCED_KEY = 'calzarte:shipped-announced';

/**
 * Pedidos de taller recién despachados que hay que avisar: en «Despachado» y sin aviso previo. Los entregados o
 * cancelados no se avisan.
 * @template {{orderCode: string, stage: string}} T
 * @param {T[]} entries
 * @param {string[]} announced
 * @returns {T[]}
 */
export function shipmentsToAnnounce(entries, announced) {
    const seen = new Set(announced);
    return uniqueByOrderCode(entries).filter(entry => entry.stage === 'SHIPPED' && !seen.has(entry.orderCode));
}

/**
 * ECOMM-241: una entrada por pedido de taller, la primera que llega. Evita avisar dos veces la misma tienda.
 * @template {{orderCode: string}} T
 * @param {T[]} entries
 * @returns {T[]}
 */
export function uniqueByOrderCode(entries) {
    const seen = new Set();
    return entries.filter(entry => !seen.has(entry.orderCode) && seen.add(entry.orderCode));
}
