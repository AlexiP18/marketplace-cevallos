import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {readFragment} from '@/platform/vendure/graphql';
import {FeaturedProductsQuery, ProductCardFragment} from '@/features/products/graphql';

export interface ShowcasePhoto {src: string; name: string}

/** Fotos de productos publicados, para decorar (ECOMM-213, el pie). Si la consulta falla, una lista vacía. */
export async function getShowcasePhotos(locale: string, take: number): Promise<ShowcasePhoto[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('products');
    try {
        const result = await query(FeaturedProductsQuery, {input: {take: 12, skip: 0, groupByProduct: true}}, {languageCode: locale});
        return result.data.search.items.map(item => readFragment(ProductCardFragment, item))
            .flatMap(product => product.productAsset ? [{src: product.productAsset.preview, name: product.productName}] : [])
            .slice(0, take);
    } catch {
        return [];
    }
}
