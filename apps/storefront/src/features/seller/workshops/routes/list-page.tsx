import type {Metadata} from 'next';
import Image from 'next/image';
import {Store, MapPin, ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {routing} from '@/platform/i18n/routing';
import {getRouteLocale} from '@/platform/i18n/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';
import {SITE_NAME, buildCanonicalUrl} from '@/config/metadata';
import {TiltEffect} from '@/components/ui/tilt-effect';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb';
import {getPublishedModelCount, getWorkshops} from '../data';
import {WorkshopsHero} from '../workshops-hero';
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
    const [workshops, models] = await Promise.all([getWorkshops(locale), getPublishedModelCount(locale)]);

    return <div className="container mx-auto px-4 py-8">
        <Breadcrumb className="mb-6">
            <BreadcrumbList>
                <BreadcrumbItem><BreadcrumbLink render={<Link href="/"/>}>{t('home')}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator/>
                <BreadcrumbItem><BreadcrumbPage>{t('breadcrumb')}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>
        <WorkshopsHero workshops={workshops} models={models} locale={locale}/>
        {workshops.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workshops.map(workshop => {
                const theme = workshopHeaderTheme(workshop.storefront);
                // ECOMM-244: la tarjeta se inclina hacia el cursor; con pantalla táctil o «reducir movimiento» queda quieta.
                return <li key={workshop.id}><TiltEffect className="h-full">
                <Link href={`/workshops/${workshop.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] hover:border-primary hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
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
            </TiltEffect></li>;
            })}
        </ul> : <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">{t('empty')}</p>}
    </div>;
}
