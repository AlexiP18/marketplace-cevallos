import type {MetadataRoute} from 'next';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {cacheLife, cacheTag} from 'next/cache';
import {buildCanonicalUrl} from '@/config/metadata';
import {getTopCollections} from '@/features/collections/data';
import {getWorkshops} from '@/features/seller/workshops/data';
import {routing} from '@/platform/i18n/routing';
import {query} from '@/platform/vendure/api';

const STATIC_PUBLIC_PATHS = [
    '',
    '/search',
    '/workshops',
    '/seller-registration',
    '/help',
    '/tratamiento-de-datos',
] as const;

const SitemapProductsQuery = parse(`query SitemapProducts {
    search(input: {take: 100, groupByProduct: true}) {
        items { slug }
    }
}`) as TadaDocumentNode<{search: {items: Array<{slug: string}>}}, Record<string, never>>;

async function getSitemapProductSlugs(locale: string): Promise<string[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('products');
    try {
        const res = await query(SitemapProductsQuery, {}, {languageCode: locale});
        return [...new Set(res.data.search.items.map(item => item.slug).filter(Boolean))];
    } catch {
        return [];
    }
}

async function getCollectionSlugs(locale: string): Promise<string[]> {
    try {
        const collections = await getTopCollections(locale);
        return [...new Set(collections.map(item => item.slug).filter(Boolean))];
    } catch {
        return [];
    }
}

async function getWorkshopSlugs(locale: string): Promise<string[]> {
    try {
        const workshops = await getWorkshops(locale);
        return [...new Set(workshops.map(item => item.slug).filter(Boolean))];
    } catch {
        return [];
    }
}

function localizedAlternates(suffix: string): Record<string, string> {
    return Object.fromEntries(
        routing.locales.map(locale => [locale, buildCanonicalUrl(`/${locale}${suffix}`)]),
    );
}

function buildLocalizedEntries(
    suffix: string,
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'],
    priority: number,
): MetadataRoute.Sitemap {
    const languages = localizedAlternates(suffix);
    return routing.locales.map(locale => ({
        url: buildCanonicalUrl(`/${locale}${suffix}`),
        changeFrequency,
        priority,
        alternates: {languages},
    }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const defaultLocale = routing.defaultLocale;
    const [collectionSlugs, workshopSlugs, productSlugs] = await Promise.all([
        getCollectionSlugs(defaultLocale),
        getWorkshopSlugs(defaultLocale),
        getSitemapProductSlugs(defaultLocale),
    ]);

    const entries: MetadataRoute.Sitemap = [];

    for (const path of STATIC_PUBLIC_PATHS) {
        entries.push(
            ...buildLocalizedEntries(
                path,
                path === '' ? 'daily' : 'weekly',
                path === '' ? 1 : path === '/search' || path === '/workshops' ? 0.85 : 0.6,
            ),
        );
    }

    for (const slug of collectionSlugs) {
        entries.push(...buildLocalizedEntries(`/collection/${encodeURIComponent(slug)}`, 'weekly', 0.8));
    }

    for (const slug of workshopSlugs) {
        entries.push(...buildLocalizedEntries(`/workshops/${encodeURIComponent(slug)}`, 'weekly', 0.8));
    }

    for (const slug of productSlugs) {
        entries.push(...buildLocalizedEntries(`/product/${encodeURIComponent(slug)}`, 'daily', 0.9));
    }

    return entries;
}
