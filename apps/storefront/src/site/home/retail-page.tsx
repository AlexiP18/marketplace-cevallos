import {routing} from '@/platform/i18n/routing';
import type {Metadata} from "next";
import {Suspense} from "react";
import {getRouteLocale} from "@/platform/i18n/server";
import {HeroSection} from "@/site/home/hero-section";
import {FeaturedProducts} from '@/features/products/featured-products';
import {SITE_NAME, SITE_URL, buildCanonicalUrl} from "@/config/metadata";
import {CategoryNavigation} from './category-navigation';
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
        <Suspense><CategoryNavigation/></Suspense>
        <Suspense><FeaturedProducts/></Suspense>
        <section className="border-y bg-card">
            <div className="container mx-auto grid gap-6 px-4 py-8 sm:grid-cols-3">
                {[{icon: Footprints, key: 'bestPrices'}, {icon: Truck, key: 'fastDelivery'}, {icon: PackageCheck, key: 'highQuality'}].map(({icon: Icon, key}) =>
                    <div key={key} className="flex items-start gap-3"><Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true"/><div><h2 className="text-sm font-semibold">{t(`features.${key}.title`)}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(`features.${key}.description`)}</p></div></div>)}
            </div>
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
