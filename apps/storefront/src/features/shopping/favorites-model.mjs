/**
 * ECOMM-140: resumen de un favorito con los datos de la Shop API. Módulo puro (se prueba con node:test).
 *
 * @typedef {{priceWithTax: number, currencyCode: string, stockLevel: string, options: Array<{name: string, group: {code: string}}>}} FavoriteVariant
 * @typedef {{id: string, name: string, slug: string, featuredAsset: {preview: string} | null, variants: FavoriteVariant[]}} FavoriteProductRow
 * @typedef {{image: string | null, priceMin: number | null, priceMax: number | null, currencyCode: string, inStock: boolean, sizes: string[], workshopName: string | null, workshopSlug: string | null}} FavoriteDetail
 */

/** @param {FavoriteProductRow} product @param {{workshopName: string, workshopSlug: string} | null} workshop @returns {FavoriteDetail} */
export function favoriteSummary(product, workshop) {
    const available = product.variants.filter(variant => variant.stockLevel !== 'OUT_OF_STOCK');
    const prices = (available.length ? available : product.variants).map(variant => variant.priceWithTax);
    const sizes = [...new Set(available.flatMap(variant => variant.options.filter(option => option.group.code.startsWith('calzado-talla')).map(option => option.name.trim().replace(',', '.'))))]
        .sort((a, b) => Number(a) - Number(b));
    return {
        image: product.featuredAsset?.preview ?? null,
        priceMin: prices.length ? Math.min(...prices) : null,
        priceMax: prices.length ? Math.max(...prices) : null,
        currencyCode: product.variants[0]?.currencyCode ?? 'USD',
        inStock: available.length > 0,
        sizes,
        workshopName: workshop?.workshopName ?? null,
        workshopSlug: workshop?.workshopSlug ?? null,
    };
}

/** Tallas para mostrar: «38–42» si son consecutivas, si no la lista; vacío sin tallas. */
export function sizesLabel(sizes) {
    if (!sizes.length) return '';
    const numbers = sizes.map(Number);
    const consecutive = numbers.every((value, index) => index === 0 || value - numbers[index - 1] <= 1);
    return consecutive && sizes.length > 2 ? `${sizes[0]}–${sizes[sizes.length - 1]}` : sizes.join(', ');
}
