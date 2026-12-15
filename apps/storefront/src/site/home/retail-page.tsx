import {routing} from '@/platform/i18n/routing';
import type {Metadata} from "next";
import {Suspense} from "react";
import {getRouteLocale} from "@/platform/i18n/server";
import {HeroSection} from "@/site/home/hero-section";
import {FeaturedProducts} from '@/features/products/featured-products';
import {SITE_NAME, SITE_URL, buildCanonicalUrl} from "@/config/metadata";
import {CategoryNavigation} from './category-navigation';
import {HoverFeatures} from './hover-features';
import {WorkshopTicker} from './workshop-ticker';
import {WorkshopDirectory} from '@/features/seller/discovery';
import {Truck, PackageCheck, Footprints} from 'lucide-react';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Home'});
    const ogLocale = toOgLocale(locale);
    const ogImageUrl = buildCanonicalUrl(`/${locale}/opengraph-image`);

    return {
        title: {
            absolute: `${SITE_NAME} - ${t('pageTitle')}`,
        },
        description: t('description'),
        alternates: {
            // Canónica con el prefijo del idioma, como en productos y colecciones: «/» solo redirige a /es.
            canonical: buildCanonicalUrl(`/${locale}`),
            // ECOMM-110: los idiomas van en los metadatos; el middleware ya no añade cabeceras Link. `x-default`
            // apunta a la raíz, igual que la cabecera que enviaba next-intl.
            languages: {
                ...Object.fromEntries(routing.locales.map((l) => [l, buildCanonicalUrl(`/${l}`)])),
                'x-default': buildCanonicalUrl('/'),
            },
        },
        openGraph: {
            title: `${SITE_NAME} - ${t('pageTitle')}`,
            description: t('ogDescription'),
            type: "website",
            locale: ogLocale,
            url: SITE_URL,
            images: [
                {
                    url: ogImageUrl,
                    width: 1200,
                    height: 630,
                    alt: `${SITE_NAME}: ${t('pageTitle')}`,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            images: [ogImageUrl],
        },
    };
}

export default async function Home() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Home'});

    return <div>
        <HeroSection/>
        {/* ECOMM-227: los talleres en una cinta de logos, justo bajo el hero. */}
        <Suspense><WorkshopTicker/></Suspense>
        <Suspense><CategoryNavigation/></Suspense>
        <Suspense><FeaturedProducts/></Suspense>
        {/* ECOMM-213: tres accesos con efecto al pasar el cursor o enfocar; cada uno lleva a lo que describe. */}
        <section className="border-y bg-card" aria-label={t('whyShopWithUs')}>
            <HoverFeatures className="container mx-auto sm:px-4" features={[
                {icon: <Footprints/>, href: '/search', title: t('features.bestPrices.title'), description: t('features.bestPrices.description')},
                {icon: <Truck/>, href: '/account/orders', title: t('features.fastDelivery.title'), description: t('features.fastDelivery.description')},
                {icon: <PackageCheck/>, href: '/workshops', title: t('features.highQuality.title'), description: t('features.highQuality.description')},
            ]}/>
        </section>
        <Suspense><WorkshopDirectory/></Suspense>
        <section className="container mx-auto px-4 pb-12">
            <div className="maker-invitation flex flex-col justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center md:p-8">
                <div><h2 className="text-xl font-semibold">{t('sellTitle')}</h2><p className="mt-2 max-w-xl text-sm leading-relaxed">{t('sellDescription')}</p></div>
                <Link href="/seller-registration" className="shrink-0 self-start rounded-lg bg-white px-5 py-3 text-sm font-semibold text-slate-900 sm:self-center">{t('sellAction')}</Link>
            </div>
        </section>
    </div>;
}
