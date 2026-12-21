import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getCatalogSlug, getCollectionRack} from '@/features/collections/data';
import {BandTrail, RackBand} from '@/features/collections/rack-band';
import {getWorkshopProductCounts, getWorkshops} from '@/features/seller/workshops/data';

interface SearchTermProps {
    searchParams: Promise<{
        q?: string
    }>;
}

/**
 * Encabezado del catálogo al detal (ECOMM-117) con la percha de las categorías (ECOMM-245): cuántos modelos y talleres
 * hay y un zapato por categoría que lleva a su página. Al buscar, solo dice qué se buscó, para dejar cerca los resultados.
 */
export async function SearchTerm({searchParams}: SearchTermProps) {
    const searchParamsResolved = await searchParams;
    const searchTerm = typeof searchParamsResolved.q === 'string' ? searchParamsResolved.q.trim() : '';
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Search'});
    const home = {label: t('heroHome'), href: '/'};

    if (searchTerm) return <section aria-labelledby="catalog-title" className="paper-band">
        <div className="container mx-auto px-4 pb-5 pt-4 lg:pb-7 lg:pt-5">
            <BandTrail steps={[home, {label: t('heroTitle'), href: '/search'}]} current={t('heroSearch')}/>
            <h1 id="catalog-title" className="band-title band-title-text mt-2">{t('resultsFor', {query: searchTerm})}</h1>
            <p className="mt-2"><Link href="/search" className="band-link">{t('heroClear')}</Link></p>
        </div>
    </section>;

    const [workshops, counts, catalogSlug] = await Promise.all([
        getWorkshops(locale).catch(() => []),
        getWorkshopProductCounts(locale).catch(() => ({} as Record<string, number>)),
        getCatalogSlug(locale),
    ]);
    const models = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const rack = catalogSlug ? await getCollectionRack(catalogSlug, locale).catch(() => []) : [];

    return <RackBand id="catalog-title" paper="catalog" title={t('heroTitle')} trail={<BandTrail steps={[home]} current={t('heroTitle')}/>}
                     navLabel={t('heroCategories')}
                     items={rack.map(item => ({href: `/collection/${item.slug}`, label: item.label, detail: t('heroCount', {count: item.count}), photo: item.photo}))}>
        {models > 0 && workshops.length > 0 && <p>{t('heroFacts', {models, workshops: workshops.length})}</p>}
    </RackBand>;
}
