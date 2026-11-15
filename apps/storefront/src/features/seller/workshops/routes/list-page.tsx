import type {Metadata} from 'next';
import Image from 'next/image';
import {Store, MapPin, ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {routing} from '@/platform/i18n/routing';
import {getRouteLocale} from '@/platform/i18n/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';
import {SITE_NAME, buildCanonicalUrl} from '@/config/metadata';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb';
import {getWorkshops} from '../data';
import {workshopHeaderTheme} from '../theme';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const title = t('listMetaTitle');
    return {
        title,
        description: t('listDescription'),
        alternates: {
            canonical: buildCanonicalUrl(`/${locale}/workshops`),
            languages: Object.fromEntries(routing.locales.map(l => [l, buildCanonicalUrl(`/${l}/workshops`)])),
        },
        openGraph: {title: `${title} | ${SITE_NAME}`, description: t('listDescription'), type: 'website', locale: toOgLocale(locale), url: buildCanonicalUrl(`/${locale}/workshops`)},
    };
}

export default async function WorkshopListPage() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const workshops = await getWorkshops(locale);

    return <div className="container mx-auto px-4 py-8">
        <Breadcrumb className="mb-6">
            <BreadcrumbList>
                <BreadcrumbItem><BreadcrumbLink render={<Link href="/"/>}>{t('home')}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator/>
                <BreadcrumbItem><BreadcrumbPage>{t('breadcrumb')}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
        <header className="mb-8 max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight">{t('listTitle')}</h1>
            <p className="mt-2 text-muted-foreground">{t('listDescription')}</p>
            <p className="mt-2 text-sm text-muted-foreground">{t('count', {count: workshops.length})}</p>
        </header>
        {workshops.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workshops.map(workshop => {
                const theme = workshopHeaderTheme(workshop.storefront);
                return <li key={workshop.id}>
                <Link href={`/workshops/${workshop.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    {/* Franja con el fondo elegido por el taller (ECOMM-68); sin personalización, un tono neutro. */}
                    <div className="relative isolate h-16 bg-muted" style={theme?.backgroundCss ? {background: theme.backgroundCss} : undefined} aria-hidden="true">
                        {theme?.image && <>
                            <Image src={theme.image} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="-z-20 object-cover"/>
                            <div className="absolute inset-0 -z-10 bg-black" style={{opacity: theme.overlay}}/>
                        </>}
                    </div>
                    <div className="flex flex-1 flex-col p-5 pt-0">
                        <div className="-mt-8 flex items-end gap-4">
                            <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white shadow-sm">
                                {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="64px" className="object-contain p-1"/> : <Store className="size-7 text-slate-600" aria-hidden="true"/>}
                            </div>
                            <h2 className="pb-1 text-lg font-semibold leading-snug">{workshop.businessName}</h2>
                        </div>
                        {workshop.storefront?.tagline && <p className="mt-3 line-clamp-2 text-sm">{workshop.storefront.tagline}</p>}
                        {workshop.address && (workshop.storefront?.showAddress ?? true) && <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{workshop.address}</p>}
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary group-hover:underline underline-offset-4">{t('viewWorkshop')}<ArrowRight className="size-4" aria-hidden="true"/></span>
                    </div>
                </Link>
            </li>;
            })}
        </ul> : <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">{t('empty')}</p>}
    </div>;
}
