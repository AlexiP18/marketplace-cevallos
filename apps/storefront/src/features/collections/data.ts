import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {getShoePhoto, type ShoePhotoData} from '@/features/products/shoe-photos';
import {CollectionHeroQuery, CollectionRackQuery, GetTopCollectionsQuery} from './graphql';
import {lowestPrice, shortName, sizeRange, subcategories} from './collection-facts';
import {candidatePhotos, pickModels} from './rack';

async function cachedTopCollections(locale: string) {
    'use cache';
    cacheLife('days');
    cacheTag(`collections-${locale}`);

    const result = await query(GetTopCollectionsQuery, undefined, {languageCode: locale});
    const roots = result.data.collections.items;
    const children = roots.length === 1 ? roots[0].children : null;
    return children?.length ? {catalogSlug: roots[0].slug, categories: children} : {catalogSlug: null, categories: roots};
}

/** Categorías del menú: Hombre, Mujer, Niños e Infantil. */
export async function getTopCollections(locale: string) {
    try {return (await cachedTopCollections(locale)).categories;} catch {return [];}
}

/** Colección que reúne a todas las categorías («Calzado»), si existe. */
export async function getCatalogSlug(locale: string): Promise<string | null> {
    try {return (await cachedTopCollections(locale)).catalogSlug;} catch {return null;}
}

const CollectionSizesQuery = parse(`query CollectionSizes($collectionSlug: String) {
    footwearFilterValues(collectionSlug: $collectionSlug) { talla }
}`) as unknown as TadaDocumentNode<{footwearFilterValues: {talla: string[]}}, {collectionSlug: string}>;

export interface CollectionHeroData {
    /** Nombre corto: en una subcategoría, sin el de su categoría («Botas», no «Hombre - Botas»). */
    name: string;
    description: string | null;
    /** Categoría del menú a la que pertenece; `null` si ya es una de ellas. */
    parent: {slug: string; name: string} | null;
    models: number;
    sizes: {min: string; max: string} | null;
    lowestPrice: number | null;
    currencyCode: string;
    /** Foto de un modelo de la categoría, para el inicio (ECOMM-227). */
    image: string | null;
}

/**
 * Cifras del encabezado de una categoría (ECOMM-88), del mismo catálogo que la cuadrícula: modelos (productos
 * agrupados), rango de tallas con existencias y precio más bajo.
 */
export async function getCollectionHero(slug: string, locale: string, currencyCode: string): Promise<CollectionHeroData | null> {
    'use cache';
    cacheLife('hours');
    cacheTag(`collection-${slug}-${locale}-${currencyCode}`);
    cacheTag('collection');

    const scope = {collectionSlug: slug, groupByProduct: true};
    const [result, sizes, categories] = await Promise.all([
        query(CollectionHeroQuery, {slug, sample: {...scope, take: 1}, cheapest: {...scope, take: 1, sort: {price: 'ASC' as const}}}, {languageCode: locale, currencyCode}),
        query(CollectionSizesQuery, {collectionSlug: slug}, {languageCode: locale}).catch(() => null),
        getTopCollections(locale),
    ]);
    const {collection, sample, cheapest} = result.data;
    if (!collection) return null;
    const parent = categories.some(category => category.slug === slug) ? undefined : categories.find(category => category.slug === collection.parent?.slug);
    return {
        name: parent ? shortName(parent.name, collection.name) : collection.name,
        description: collection.description?.replace(/<[^>]*>/g, '').trim() || null,
        parent: parent ? {slug: parent.slug, name: parent.name} : null,
        models: sample.totalItems,
        sizes: sizeRange(sizes?.data.footwearFilterValues.talla ?? []),
        lowestPrice: lowestPrice(cheapest.items.map(item => item.priceWithTax)),
        currencyCode: cheapest.items[0]?.currencyCode ?? currencyCode,
        image: sample.items[0]?.productAsset?.preview ?? null,
    };
}

export interface RackItem {
    slug: string;
    label: string;
    count: number;
    photo: ShoePhotoData | null;
}

/**
 * Percha del encabezado (ECOMM-245): un zapato real por cada estilo con modelos de una categoría, con su contorno medido
 * para apoyarlo en la línea. La comparten la categoría y sus subcategorías.
 */
export async function getCollectionRack(slug: string, locale: string): Promise<RackItem[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('collection');

    const result = await query(CollectionRackQuery, {slug, models: {collectionSlug: slug, groupByProduct: true, take: 48}}, {languageCode: locale});
    const {collection, search} = result.data;
    if (!collection) return [];
    const groups = subcategories(collection.name, collection.children ?? [], search.collections);
    const models = search.items.map(item => ({id: String(item.productId), name: item.productName, image: item.productAsset?.preview ?? null, collectionIds: item.collectionIds}));
    const photos = new Map<string, ShoePhotoData>();
    await Promise.all(candidatePhotos(groups, models).map(async src => {
        const photo = await getShoePhoto(src);
        if (photo) photos.set(src, photo);
    }));
    const picked = pickModels(groups, models, photos);
    return groups.map(({id, ...group}) => ({...group, photo: picked.get(id)?.photo ?? null}));
}
