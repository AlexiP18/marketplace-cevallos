import type {Metadata} from 'next';
import type {LucideIcon} from 'lucide-react';
import Image from 'next/image';
import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {cacheLife, cacheTag} from 'next/cache';
import {Store, MapPin, Phone, MessageCircle, Users, Camera, Music2, Globe, Clock, Navigation, Mail} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link, permanentRedirect} from '@/platform/i18n/navigation';
import {routing} from '@/platform/i18n/routing';
import {getRouteLocale} from '@/platform/i18n/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';
import {query} from '@/platform/vendure/api';
import {SITE_NAME, buildCanonicalUrl} from '@/config/metadata';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {SearchProductsQuery} from '@/features/search/graphql';
import {buildSearchInput, getCurrentPage} from '@/features/search/search-helpers';
import {FilterPanel} from '@/features/search/filter-panel';
import {FootwearFiltersData} from '@/features/search/footwear-filters-data';
import {ProductGrid} from '@/features/products/product-grid';
import {ProductGridSkeleton} from '@/features/products/product-grid-skeleton';
import {RatingBadge} from '@/features/reviews/rating-badge';
import {ReviewSection, ReviewSectionSkeleton} from '@/features/reviews/review-section';
import {getWorkshop} from '../data';
import {WorkshopShowcase} from '../showcase';
import {safeGoogleMapsUrl, workshopContactLinks, type WorkshopContactKind} from '../contact';
import {visibleContactLinks, workshopHeaderTheme} from '../theme';

type SearchParams = {[key: string]: string | string[] | undefined};

const CONTACT_ICONS: Record<WorkshopContactKind, LucideIcon> = {
    phone: Phone, whatsapp: MessageCircle, facebook: Users, instagram: Camera, tiktok: Music2, website: Globe,
};

async function getWorkshopProducts(slug: string, searchParams: SearchParams, currencyCode: string, locale: string) {
    'use cache';
    cacheLife('minutes');
    cacheTag('products');
    cacheTag(`workshop-${slug}`);
    return query(SearchProductsQuery, {input: buildSearchInput({searchParams, workshop: slug})}, {languageCode: locale, currencyCode});
}

export async function generateMetadata({params}: PageProps<'/[locale]/workshops/[slug]'>): Promise<Metadata> {
    const {slug} = await params;
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const workshop = await getWorkshop(slug, locale);
    if (!workshop) return {title: t('notFound')};
    const path = `/workshops/${workshop.slug}`;
    const description = workshop.storefront?.tagline || t('metaDescription', {name: workshop.businessName});
    const ogImageUrl = buildCanonicalUrl(`/${locale}${path}/opengraph-image`);
    return {
        title: workshop.businessName,
        description,
        alternates: {
            canonical: buildCanonicalUrl(`/${locale}${path}`),
            languages: Object.fromEntries(routing.locales.map(l => [l, buildCanonicalUrl(`/${l}${path}`)])),
        },
        openGraph: {
            title: `${workshop.businessName} | ${SITE_NAME}`, description, type: 'website', locale: toOgLocale(locale),
            url: buildCanonicalUrl(`/${locale}${path}`),
            images: [{url: ogImageUrl, width: 1200, height: 630, alt: workshop.businessName}],
        },
        twitter: {
            card: 'summary_large_image',
            title: `${workshop.businessName} | ${SITE_NAME}`,
            description,
            images: [ogImageUrl],
        },
    };
}

/** Ruta del taller con los mismos parámetros de búsqueda (filtros, página). */
function workshopPath(slug: string, searchParams: SearchParams) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
        for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, item);
    }
    const search = query.toString();
    return `/workshops/${encodeURIComponent(slug)}${search ? `?${search}` : ''}`;
}

export default async function WorkshopDetailPage({params, searchParams}: PageProps<'/[locale]/workshops/[slug]'>) {
    const {slug} = await params;
    const locale = await getRouteLocale();
    const workshop = await getWorkshop(slug, locale);
    if (!workshop) notFound();
    const searchParamsResolved = await searchParams as SearchParams;
    // ECOMM-184: el enlace con un slug anterior del taller (también el de los QR impresos) lleva al slug actual.
    if (workshop.slug !== slug) permanentRedirect({href: workshopPath(workshop.slug, searchParamsResolved), locale});

    const t = await getTranslations({locale, namespace: 'Workshops'});
    const page = getCurrentPage(searchParamsResolved);
    const productDataPromise = getWorkshopProducts(workshop.slug, searchParamsResolved, await getActiveCurrencyCode(), locale);
    const storefront = workshop.storefront;
    const theme = workshopHeaderTheme(storefront);
    const contacts = visibleContactLinks(workshopContactLinks(workshop.contactPhone, workshop.socialLinks), storefront);
    const showAddress = !!workshop.address && (storefront?.showAddress ?? true);
    // Ubicación en Google Maps (ECOMM-76): acompaña a la dirección y respeta si el taller la oculta.
    const mapsUrl = (storefront?.showAddress ?? true) ? safeGoogleMapsUrl(workshop.socialLinks?.googleMaps) : null;
    // ECOMM-121: correo y teléfono en texto, además de los botones, para copiarlos o anotarlos.
    const phoneText = (storefront?.showPhone ?? true) ? workshop.contactPhone.trim() : '';
    const phoneHref = contacts.find(contact => contact.kind === 'phone')?.href;
    // El servidor ya valida el correo; aquí se vuelve a comprobar antes de armar el enlace `mailto:`.
    const email = workshop.contactEmail && /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(workshop.contactEmail) ? workshop.contactEmail : null;
    const about = storefront?.about ?? '';
    const schedule = storefront?.schedule ?? '';

    return <div className="container mx-auto px-4 py-8">
        <Breadcrumb className="mb-6">
            <BreadcrumbList>
                <BreadcrumbItem><BreadcrumbLink render={<Link href="/"/>}>{t('home')}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator/>
                <BreadcrumbItem><BreadcrumbLink render={<Link href="/workshops"/>}>{t('breadcrumb')}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator/>
                <BreadcrumbItem><BreadcrumbPage>{workshop.businessName}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
        </Breadcrumb>

        {/* Con personalización (ECOMM-68), la cabecera usa el fondo y los colores del taller; si no, el diseño por defecto. */}
        <header className={`relative isolate mb-10 overflow-hidden rounded-2xl border ${theme ? '' : 'bg-card'}`}
                style={theme ? {color: theme.text, ...(theme.backgroundCss ? {background: theme.backgroundCss} : {})} : undefined}>
            {theme?.image && <>
                <Image src={theme.image} alt="" fill sizes="(min-width: 1280px) 1200px, 100vw" className="-z-20 object-cover" priority/>
                <div className="absolute inset-0 -z-10 bg-black" style={{opacity: theme.overlay}} aria-hidden="true"/>
            </>}
            <div className="grid gap-6 p-5 md:grid-cols-[auto_1fr] md:items-center md:p-8">
                <div className="relative grid size-24 place-items-center overflow-hidden rounded-xl border bg-white md:size-32">
                    {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="128px" className="object-contain p-2" priority/> : <Store className="size-10 text-slate-600" aria-hidden="true"/>}
                </div>
                <div className="min-w-0 space-y-4">
                    <div>
                        <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${theme ? 'opacity-80' : 'text-primary'}`}>{t('eyebrow')}</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-tight">{workshop.businessName}</h1>
                        {storefront?.tagline && <p className={`mt-2 text-lg ${theme ? 'opacity-90' : 'text-muted-foreground'}`}>{storefront.tagline}</p>}
                        <Suspense fallback={null}><RatingBadge kind="WORKSHOP" reviewKey={workshop.slug} className="mt-2"/></Suspense>
                    </div>
                    {(showAddress || mapsUrl) && <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${theme ? 'opacity-90' : 'text-muted-foreground'}`}>
                        {showAddress && <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true"/><span><span className="sr-only">{t('address')}: </span>{workshop.address}</span></p>}
                        {mapsUrl && <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center gap-1.5 font-semibold underline underline-offset-4 pointer-coarse:min-h-11 hover:no-underline">
                            <Navigation className="size-4" aria-hidden="true"/>{t('viewOnMaps')}<span className="sr-only"> ({t('opensInNewTab')})</span>
                        </a>}
                    </div>}
                    {(phoneText || email) && <dl className={`flex flex-wrap gap-x-5 gap-y-1.5 text-sm ${theme ? 'opacity-95' : ''}`}>
                        {phoneText && <div className="flex items-center gap-2">
                            <dt><Phone className="size-4 shrink-0" aria-hidden="true"/><span className="sr-only">{t('phoneLabel')}</span></dt>
                            <dd>{phoneHref ? <a href={phoneHref} className="inline-flex min-h-6 items-center font-medium underline-offset-4 pointer-coarse:min-h-11 hover:underline">{phoneText}</a> : <span className="font-medium">{phoneText}</span>}</dd>
                        </div>}
                        {email && <div className="flex min-w-0 items-center gap-2">
                            <dt><Mail className="size-4 shrink-0" aria-hidden="true"/><span className="sr-only">{t('emailLabel')}</span></dt>
                            <dd className="min-w-0 break-all"><a href={`mailto:${email}`} className="inline-flex min-h-6 items-center font-medium underline-offset-4 pointer-coarse:min-h-11 hover:underline">{email}</a></dd>
                        </div>}
                    </dl>}
                    {contacts.length > 0 && <ul className="flex flex-wrap gap-2" aria-label={t('contactTitle')}>
                        {contacts.map(contact => {
                            const Icon = CONTACT_ICONS[contact.kind];
                            const external = contact.kind !== 'phone';
                            return <li key={contact.kind}>
                                <a href={contact.href} {...(external ? {target: '_blank', rel: 'noopener noreferrer'} : {})}
                                   style={theme ? {backgroundColor: theme.primary, color: theme.primaryForeground, borderColor: theme.primary} : undefined}
                                   className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium pointer-coarse:min-h-11 ${theme ? 'hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2' : 'hover:border-primary hover:text-primary'}`}>
                                    <Icon className="size-4" aria-hidden="true"/>
                                    <span>{t(`contactLinks.${contact.kind}`)}</span>
                                    <span className="sr-only">: {contact.label}</span>
                                </a>
                            </li>;
                        })}
                    </ul>}
                </div>
            </div>
            {/* ECOMM-198: sin enlace al catálogo mayorista (la página ya muestra el catálogo del taller); el color de acento
                queda como franja al pie de la cabecera. */}
            {theme && <span aria-hidden="true" data-workshop-accent className="absolute inset-x-0 bottom-0 h-1.5" style={{backgroundColor: theme.accent}}/>}
        </header>

        {/* ECOMM-229: vitrina con modelos al azar del taller, debajo del encabezado. */}
        <Suspense fallback={null}><WorkshopShowcase slug={workshop.slug} locale={locale} accent={theme?.accent}/></Suspense>

        {(about || schedule) && <section className="mb-10 grid gap-4 md:grid-cols-3" aria-label={t('aboutTitle')}>
            {about && <div className={`rounded-2xl border bg-card p-5 md:p-6 ${schedule ? 'md:col-span-2' : 'md:col-span-3'}`}>
                <h2 className="text-lg font-semibold">{t('aboutTitle')}</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{about}</p>
            </div>}
            {schedule && <div className={`rounded-2xl border bg-card p-5 md:p-6 ${about ? '' : 'md:col-span-3'}`}>
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock className="size-5" aria-hidden="true"/>{t('scheduleTitle')}</h2>
                {/* ECOMM-139: una línea por grupo de días (lunes a viernes, sábado, domingo y feriados). */}
                <ul className="mt-3 space-y-1 text-muted-foreground" data-workshop-schedule>{schedule.split('\n').filter(Boolean).map(line => <li key={line}>{line}</li>)}</ul>
            </div>}
        </section>}

        <section aria-labelledby="workshop-products">
            <h2 id="workshop-products" className="mb-6 text-2xl font-semibold tracking-tight">{t('productsTitle', {name: workshop.businessName})}</h2>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
                <FilterPanel>
                    {/* Colores y materiales que este taller tiene publicados (ECOMM-80). */}
                    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-muted"/>}><FootwearFiltersData workshop={workshop.slug}/></Suspense>
                </FilterPanel>
                <div className="lg:col-span-3">
                    <Suspense fallback={<ProductGridSkeleton/>}><ProductGrid productDataPromise={productDataPromise} currentPage={page} take={12}/></Suspense>
                </div>
            </div>
        </section>

        {/* Opiniones de compradores verificados sobre el taller (ECOMM-78) */}
        <div className="mt-16 border-t pt-12">
            <Suspense fallback={<ReviewSectionSkeleton/>}><ReviewSection kind="WORKSHOP" reviewKey={workshop.slug}/></Suspense>
        </div>
    </div>;
}
