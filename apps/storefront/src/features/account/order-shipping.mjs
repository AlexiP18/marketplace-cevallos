/**
 * ECOMM-159: envío y productos del detalle de un pedido en «Mis pedidos». Módulo puro (lo prueba node:test).
 */

/**
 * @typedef {{channelId: string, workshop: string, carrier: string, kind: string, logo: {preview: string} | null, price: number,
 *   community: boolean, consolidator: string | null, consolidatorWhatsapp?: string | null}} ShippingDetail
 */

/**
 * El envío comunitario es una sola parte con su costo total (no se muestra cómo se reparte entre los talleres); cada
 * taller que envía por separado es otra parte, con su transportista y su costo.
 * @param {ShippingDetail[]} details
 */
export function shippingParts(details) {
    const members = details.filter(detail => detail.community);
    const first = members[0];
    const community = first ? {
        price: members.reduce((sum, detail) => sum + detail.price, 0),
        carrier: first.carrier, kind: first.kind, logo: first.logo,
        workshops: members.map(detail => detail.workshop),
        consolidator: first.consolidator, whatsapp: first.consolidatorWhatsapp ?? null,
    } : null;
    return {community, separate: details.filter(detail => !detail.community)};
}

/**
 * Productos agrupados por taller, en el orden en que aparecen. Los que no tienen taller van al final, sin encabezado.
 * @template T
 * @param {T[]} lines
 * @param {(line: T) => {code: string, name: string} | null | undefined} workshopOf
 * @returns {Array<{workshop: {code: string, name: string} | null, lines: T[]}>}
 */
export function linesByWorkshop(lines, workshopOf) {
    /** @type {Map<string, {workshop: {code: string, name: string} | null, lines: T[]}>} */
    const groups = new Map();
    for (const line of lines) {
        const workshop = workshopOf(line) ?? null;
        const key = workshop ? `taller:${workshop.code}` : 'sin-taller';
        const group = groups.get(key) ?? {workshop, lines: []};
        group.lines.push(line);
        groups.set(key, group);
    }
    const all = [...groups.values()];
    return [...all.filter(group => group.workshop), ...all.filter(group => !group.workshop)];
}

/**
 * ECOMM-166: costo del envío del pedido. `list` es lo que cuestan los envíos elegidos; `final`, lo que paga el comprador
 * después de las promociones de envío (por ejemplo, «Envío gratis sobre $50»). Sin líneas de envío, el costo sale del
 * detalle por taller.
 * @param {{shippingLines?: Array<{priceWithTax: number}> | null, shippingWithTax: number}} order
 * @param {Array<{price: number}>} [details]
 * @returns {{list: number, final: number, discount: number}}
 */
export function shippingCost(order, details = []) {
    const lines = order.shippingLines ?? [];
    const list = lines.length
        ? lines.reduce((sum, line) => sum + line.priceWithTax, 0)
        : details.reduce((sum, detail) => sum + detail.price, 0);
    const final = Math.min(order.shippingWithTax, list);
    return {list, final, discount: Math.max(0, list - final)};
}

/**
 * ECOMM-166: talleres del pedido, sin repetir y en el orden de sus productos, con su `slug` para enlazar su página.
 * @param {Array<{code: string, name: string, slug?: string | null} | null | undefined>} workshops
 * @returns {Array<{code: string, name: string, slug: string | null}>}
 */
export function orderWorkshops(workshops) {
    const seen = new Map();
    for (const workshop of workshops) {
        if (workshop && !seen.has(workshop.code)) seen.set(workshop.code, {code: workshop.code, name: workshop.name, slug: workshop.slug || null});
    }
    return [...seen.values()];
}
