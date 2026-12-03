/**
 * ECOMM-177: partes del envío del pedido para el resumen del checkout: el envío comunitario (un costo para los talleres
 * que lo comparten) y el envío aparte de cada taller, con el transportista que eligió el comprador. Solo se devuelve si
 * todas las partes tienen precio y su suma es el envío del pedido; si no coincide, el resumen muestra solo el total.
 * @param {{groups: Array<{channelId: string, workshop: string, options: Array<{carrierId: string, price: number}>}>, community: {channelIds: string[], options: Array<{carrierId: string, price: number}>} | null, selected: {community: boolean, choices: Array<{channelId: string, carrierId: string}>} | null} | null | undefined} quote
 * @param {number} shippingTotal
 * @returns {Array<{kind: 'community' | 'separate', key: string, workshops: string[], price: number}> | null}
 */
export function shippingBreakdown(quote, shippingTotal) {
    const selected = quote?.selected;
    if (!quote || !selected || !selected.choices.length) return null;
    const communityIds = selected.community && quote.community ? quote.community.channelIds : [];
    /** @type {Array<{kind: 'community' | 'separate', key: string, workshops: string[], price: number}>} */
    const parts = [];
    if (communityIds.length) {
        const choice = selected.choices.find(item => communityIds.includes(item.channelId));
        const option = choice ? quote.community?.options.find(item => item.carrierId === choice.carrierId) : undefined;
        if (!option) return null;
        const workshops = quote.groups.filter(group => communityIds.includes(group.channelId)).map(group => group.workshop);
        parts.push({kind: 'community', key: 'community', workshops, price: option.price});
    }
    for (const group of quote.groups.filter(item => !communityIds.includes(item.channelId))) {
        const choice = selected.choices.find(item => item.channelId === group.channelId);
        const option = choice ? group.options.find(item => item.carrierId === choice.carrierId) : undefined;
        if (!option) return null;
        parts.push({kind: 'separate', key: group.channelId, workshops: [group.workshop], price: option.price});
    }
    const sum = parts.reduce((total, part) => total + part.price, 0);
    return parts.length > 1 || parts[0]?.kind === 'community' ? (sum === shippingTotal ? parts : null) : null;
}

/**
 * ECOMM-177: lo que descuentan las promociones sobre el envío (por ejemplo, «Envío gratis»): la diferencia entre el
 * precio de cada envío y su precio con descuento.
 * @param {Array<{priceWithTax: number, discountedPriceWithTax?: number | null}>} shippingLines
 * @returns {number}
 */
export function shippingDiscount(shippingLines) {
    return (shippingLines ?? []).reduce((total, line) => total + Math.max(0, line.priceWithTax - (line.discountedPriceWithTax ?? line.priceWithTax)), 0);
}
