'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {favoriteSummary, type FavoriteDetail, type FavoriteProductRow} from './favorites-model.mjs';

const favoritesQuery = parse(`query FavoriteProducts($ids: [String!]!, $productIds: [ID!]!) {
    products(options: {filter: {id: {in: $ids}}, take: 30}) {
        items { id name slug featuredAsset { preview } variants { priceWithTax currencyCode stockLevel options { name group { code } } } }
    }
    productWorkshops(productIds: $productIds) { productId workshopName workshopSlug }
}`) as unknown as TadaDocumentNode<{
    products: {items: FavoriteProductRow[]};
    productWorkshops: Array<{productId: string; workshopName: string; workshopSlug: string}>;
}, {ids: string[]; productIds: string[]}>;

/**
 * ECOMM-140: datos actuales de los favoritos para el panel lateral: foto, precio, taller, disponibilidad y tallas con
 * stock. Los favoritos viven en el navegador; esto solo los completa. Un producto que ya no está publicado no vuelve.
 */
export async function getFavoriteDetails(ids: string[]): Promise<Record<string, FavoriteDetail>> {
    const clean = [...new Set(ids)].filter(id => /^\d{1,10}$/.test(id)).slice(0, 30);
    if (!clean.length) return {};
    try {
        const {data} = await query(favoritesQuery, {ids: clean, productIds: clean}, {fetch: {cache: 'no-store'}});
        const workshops = new Map(data.productWorkshops.map(row => [row.productId, row]));
        return Object.fromEntries(data.products.items.map(product => [product.id, favoriteSummary(product, workshops.get(product.id) ?? null)]));
    } catch (error) {
        console.error('Favoritos no disponibles:', error instanceof Error ? error.message : String(error));
        return {};
    }
}
