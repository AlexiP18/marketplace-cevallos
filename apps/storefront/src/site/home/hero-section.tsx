import {buttonVariants} from '@/components/ui/button-variants';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {ArrowRight} from 'lucide-react';
import {Suspense} from 'react';
import {FeaturedProductSpotlight} from '@/features/products/featured-products';

export async function HeroSection() {
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Hero'});
    return <section className="marketplace-hero">
        <div className="container mx-auto grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] items-center gap-4 px-4 py-8 md:gap-12 md:py-12">
            <div className="max-w-xl">
                <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{t('title')} <span>{t('titleHighlight')}</span></h1>
                <p className="mt-4 max-w-md text-sm leading-relaxed sm:text-base">{t('subtitle')}</p>
                <Link href="/search" className={buttonVariants({size: 'lg', className: 'mt-6 gap-2 px-4 sm:px-6'})}>
                    {t('shopNow')}<ArrowRight className="size-4 shrink-0" aria-hidden="true"/>
                </Link>
            </div>
            <Suspense fallback={<div className="h-56 rounded-2xl bg-white/60 animate-pulse motion-reduce:animate-none"/>}>
                <FeaturedProductSpotlight/>
            </Suspense>
        </div>
    </section>;
}
