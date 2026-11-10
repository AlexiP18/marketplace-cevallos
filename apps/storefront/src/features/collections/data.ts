import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {GetTopCollectionsQuery} from './graphql';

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
