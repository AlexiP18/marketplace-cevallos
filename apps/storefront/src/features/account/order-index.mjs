/**
 * ECOMM-247: grupos de «Mis pedidos». Una compra a varios talleres está en el grupo de cada uno: con un taller pagado y
 * otro cancelado, sale en «Confirmados» y en los cancelados.
 */
export const ORDER_GROUPS = /** @type {const} */ ([
    {id: 'confirmados', outcome: 'CONFIRMED'},
    {id: 'pendientes', outcome: 'PENDING'},
    {id: 'cancelados-taller', outcome: 'WORKSHOP'},
    {id: 'cancelados-mios', outcome: 'CUSTOMER'},
]);

/** @param {string | string[] | undefined} value */
export function orderGroup(value) {
    return ORDER_GROUPS.find(group => group.id === value) ?? null;
}

/**
 * @template {{workshops: {outcome: string}[]}} T
 * @param {T[]} entries @param {string | undefined} outcome
 */
export function entriesWith(entries, outcome) {
    return outcome ? entries.filter(entry => entry.workshops.some(workshop => workshop.outcome === outcome)) : entries;
}

/**
 * Página pedida, dentro de las que hay.
 * @template T
 * @param {T[]} entries @param {string | string[] | undefined} page @param {number} size
 */
export function pageOf(entries, page, size) {
    const totalPages = Math.max(1, Math.ceil(entries.length / size));
    const wanted = Number.parseInt(String(Array.isArray(page) ? page[0] : page), 10);
    const current = Math.min(totalPages, Math.max(1, Number.isNaN(wanted) ? 1 : wanted));
    return {current, totalPages, items: entries.slice((current - 1) * size, current * size)};
}

/**
 * Número de orden de un pedido, por su código o el de uno de sus talleres (los correos enlazan a cualquiera).
 * @param {{code: string, number: number, workshops: {orderCode: string}[]}[]} entries @param {string} code
 */
export function orderNumberOf(entries, code) {
    return entries.find(entry => entry.code === code || entry.workshops.some(workshop => workshop.orderCode === code))?.number ?? null;
}
