import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {GetProductDetailQuery, GetProductStockQuery} from '@/features/products/graphql';

/**
 * Datos de la ficha, en caché por horas. El idioma llega como argumento: la ficha lo lee de la ruta y el panel de la
 * tarjeta (ECOMM-233), que corre como acción de servidor, de la petición.
 */
export async function getProductData(slug: string, currencyCode: string, locale: string) {
    'use cache';
    cacheLife('hours');
    cacheTag(`product-${slug}-${locale}-${currencyCode}`);
    cacheTag('products');

    return await query(GetProductDetailQuery, {slug}, {languageCode: locale, currencyCode});
}

/** ECOMM-171: sin caché, para no ofrecer un par que otro comprador ya reservó o que la bodega descontó. */
export async function getLiveStock(slug: string) {
    try {
        const result = await query(GetProductStockQuery, {slug});
        return result.data.product?.variants ?? null;
    } catch {
        return null;
    }
}

/** `saleableQuantity` es un campo propio de la Shop API (ECOMM-225); el esquema de ejemplo no lo tiene. */
const ProductCardStockQuery = parse(`
    query ProductCardStock($ids: [String!]!, $take: Int!) {
        products(options: {filter: {id: {in: $ids}}, take: $take}) {
            items {
                id
                variants {
                    saleableQuantity
                }
            }
        }
    }
`) as unknown as TadaDocumentNode<{products: {items: Array<{id: string; variants: Array<{saleableQuantity: number}>}>}}, {ids: string[]; take: number}>;

/**
 * ECOMM-233: pares que se pueden comprar de cada producto de una lista, sumando sus variantes. Sin caché, como la
 * ficha; las listas no la esperan: la tarjeta la lee dentro de `Suspense` y mientras tanto muestra lo del buscador.
 * Si falla, devuelve un objeto vacío y la tarjeta se queda con lo del buscador.
 */
export async function getProductCardStock(productIds: string[]): Promise<Record<string, number>> {
    const ids = [...new Set(productIds.map(String))];
    if (!ids.length) return {};
    try {
        const result = await query(ProductCardStockQuery, {ids, take: ids.length});
        return Object.fromEntries(result.data.products.items.map(product => [
            String(product.id),
            product.variants.reduce((sum, variant) => sum + Math.max(0, variant.saleableQuantity ?? 0), 0),
        ]));
    } catch {
        return {};
    }
}
