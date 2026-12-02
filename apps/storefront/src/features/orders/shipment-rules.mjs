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
    return entries.filter(entry => entry.stage === 'SHIPPED' && !seen.has(entry.orderCode));
}
