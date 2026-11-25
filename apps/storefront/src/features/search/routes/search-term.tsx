import {LayoutGrid} from 'lucide-react';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {PageHero, type PageHeroStat} from '@/components/page-hero';
import {Link} from '@/platform/i18n/navigation';
import {getTopCollections} from '@/features/collections/data';
import {CollectionIcon} from '@/features/collections/collection-icon';
import {getWorkshopProductCounts, getWorkshops} from '@/features/seller/workshops/data';

interface SearchTermProps {
    searchParams: Promise<{
        q?: string
    }>;
}

/**
 * Encabezado del catálogo al detal (ECOMM-117), con el estilo de categorías y talleres (ECOMM-88): qué se está
 * viendo, cuántos modelos y talleres hay, y accesos a las categorías. Antes solo decía «Buscar».
 */
export async function SearchTerm({searchParams}: SearchTermProps) {
    const searchParamsResolved = await searchParams;
    const searchTerm = typeof searchParamsResolved.q === 'string' ? searchParamsResolved.q.trim() : '';
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Search'});
    const [workshops, counts, collections] = await Promise.all([
        getWorkshops(locale).catch(() => []),
        getWorkshopProductCounts(locale).catch(() => ({} as Record<string, number>)),
        getTopCollections(locale),
    ]);
    const models = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const stats: PageHeroStat[] = searchTerm ? [] : [
        ...(models ? [{label: t('heroModels'), value: models}] : []),
        ...(workshops.length ? [{label: t('heroWorkshops'), value: workshops.length}] : []),
    ];

    return <PageHero id="catalog-title" eyebrow={t('heroEyebrow')} icon={LayoutGrid}
                     title={searchTerm ? t('resultsFor', {query: searchTerm}) : t('heroTitle')}
                     description={searchTerm ? t('heroResultsDescription') : t('heroDescription')} stats={stats}>
        {searchTerm ? <Link href="/search" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#0F172A] hover:bg-[#F3E4D8]">
            {t('heroClear')}
        </Link> : collections.length > 0 && <nav aria-label={t('heroExplore')}>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{t('heroExplore')}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
                {collections.map(collection => <li key={collection.slug}>
                    <Link href={`/collection/${collection.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:border-white hover:bg-white hover:text-[#0F172A]">
                        <CollectionIcon slug={collection.slug}/>{collection.name}
                    </Link>
                </li>)}
            </ul>
        </nav>}
    </PageHero>;
}

export function SearchTermSkeleton() {
    return <div className="mb-8 h-72 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" aria-hidden="true"/>;
}
