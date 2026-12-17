import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {CollectionHeroQuery, GetTopCollectionsQuery} from './graphql';
import {lowestPrice, sizeRange, subcategories} from './collection-facts';

async function cachedTopCollections(locale: string) {
    'use cache';
    cacheLife('days');
    cacheTag(`collections-${locale}`);

    const result = await query(GetTopCollectionsQuery, undefined, {languageCode: locale});
    const roots = result.data.collections.items;
    const children = roots.length === 1 ? roots[0].children : null;
    return children?.length ? children : roots;
}

export async function getTopCollections(locale: string) {
    try {return await cachedTopCollections(locale);} catch {return [];}
}

const CollectionSizesQuery = parse(`query CollectionSizes($collectionSlug: String) {
    footwearFilterValues(collectionSlug: $collectionSlug) { talla }
}`) as unknown as TadaDocumentNode<{footwearFilterValues: {talla: string[]}}, {collectionSlug: string}>;

export interface CollectionHeroData {
    name: string;
    description: string | null;
    models: number;
    sizes: {min: string; max: string} | null;
    lowestPrice: number | null;
    currencyCode: string;
    subcategories: Array<{slug: string; label: string; count: number}>;
    /** ECOMM-244: hasta tres modelos con foto y su precio más bajo, para la galería del encabezado. */
    samples: Array<{id: string; name: string; slug: string; image: string; price: number | null; currencyCode: string}>;
}

/**
 * Cifras y muestras del encabezado de una categoría (ECOMM-88), del mismo catálogo que la cuadrícula: modelos
 * (productos agrupados), rango de tallas con existencias, precio más bajo, subcategorías con modelos y tres fotos.
 */
export async function getCollectionHero(slug: string, locale: string, currencyCode: string): Promise<CollectionHeroData | null> {
    'use cache';
    cacheLife('hours');
    cacheTag(`collection-${slug}-${locale}-${currencyCode}`);
    cacheTag('collection');

    const scope = {collectionSlug: slug, groupByProduct: true};
    const [result, sizes] = await Promise.all([
        query(CollectionHeroQuery, {slug, sample: {...scope, take: 3}, cheapest: {...scope, take: 1, sort: {price: 'ASC' as const}}}, {languageCode: locale, currencyCode}),
        query(CollectionSizesQuery, {collectionSlug: slug}, {languageCode: locale}).catch(() => null),
    ]);
    const {collection, sample, cheapest} = result.data;
    if (!collection) return null;
    return {
        name: collection.name,
        description: collection.description?.replace(/<[^>]*>/g, '').trim() || null,
        models: sample.totalItems,
        sizes: sizeRange(sizes?.data.footwearFilterValues.talla ?? []),
        lowestPrice: lowestPrice(cheapest.items.map(item => item.priceWithTax)),
        currencyCode: cheapest.items[0]?.currencyCode ?? currencyCode,
        subcategories: subcategories(collection.name, collection.children ?? [], sample.collections),
        samples: sample.items.filter(item => item.productAsset?.preview)
            .map(item => ({id: String(item.productId), name: item.productName, slug: item.slug, image: item.productAsset!.preview, price: lowestPrice([item.priceWithTax]), currencyCode: item.currencyCode})),
    };
}
