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
