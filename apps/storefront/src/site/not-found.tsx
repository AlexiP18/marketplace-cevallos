import {getRouteLocale} from '@/platform/i18n/server';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {getTopCollections} from '@/features/collections/data';
import {getWorkshops} from '@/features/seller/workshops/data';
import {NotFoundView} from './not-found-view';

export default async function NotFound() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'NotFound'});
    // Si las categorías o los talleres no cargan, los accesos principales mantienen navegable la página.
    const [collections, workshops] = await Promise.all([
        getTopCollections(locale).catch(() => []),
        getWorkshops(locale).catch(() => []),
    ]);
    const pages = [
        {title: t('browseProducts'), href: '/search', section: t('sectionStore')},
        {title: t('exploreWorkshops'), href: '/workshops', section: t('sectionStore')},
        {title: t('quick.orders.title'), href: '/account/orders', section: t('sectionAccount')},
        {title: t('pageProfile'), href: '/account/profile', section: t('sectionAccount')},
        {title: t('pageCart'), href: '/cart', section: t('sectionStore')},
        {title: t('quick.help.title'), href: '/help', section: t('sectionStore')},
        {title: t('pageSell'), href: '/seller-registration', section: t('sectionStore')},
        ...collections.map(collection => ({title: collection.name, href: `/collection/${collection.slug}`, section: t('sectionCategory')})),
        ...workshops.map(workshop => ({title: workshop.businessName, href: `/workshops/${workshop.slug}`, section: t('sectionWorkshop')})),
    ];

    return (
        <div className="container mx-auto flex min-h-[calc(100vh-12rem)] items-center px-4 py-12">
            <NotFoundView pages={pages}>
                {collections.length > 0 && <div className="mt-6">
                    <p className="mb-3 text-sm font-semibold">{t('popularCollections')}</p>
                    <div className="flex flex-wrap gap-2">
                        {collections.slice(0, 6).map(collection => <Link key={collection.id} href={`/collection/${collection.slug}`} className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-medium no-underline hover:border-primary hover:no-underline">{collection.name}</Link>)}
                    </div>
                </div>}
            </NotFoundView>
        </div>
    );
}
