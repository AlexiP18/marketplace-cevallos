import {buttonVariants} from '@/components/ui/button-variants';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {ArrowRight, MapPin} from 'lucide-react';
import {Suspense} from 'react';
import {FeaturedProductSpotlight} from '@/features/products/featured-products';

export async function HeroSection() {
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Hero'});
    return (
        <section className="overflow-hidden border-b bg-amber-50/70 dark:bg-amber-950/10">
            <div className="container mx-auto grid items-center gap-12 px-4 py-16 md:grid-cols-[1.3fr_1fr] md:py-24">
                <div className="max-w-2xl">
                    <p className="mb-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-900 dark:text-amber-300">
                        <MapPin className="size-4" aria-hidden="true"/> {t('origin')}
                    </p>
                    <h1 className="font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                        {t('title')}{' '}<span className="text-amber-800 dark:text-amber-300">{t('titleHighlight')}</span>
                    </h1>
                    <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">{t('subtitle')}</p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <Link href="/search" className={buttonVariants({size: 'lg', className: 'gap-3 px-6'})}>
                            {t('shopNow')} <ArrowRight className="size-4" aria-hidden="true"/>
                        </Link>
                        <Link href="/seller-registration" className={buttonVariants({variant: 'outline', size: 'lg', className: 'px-6'})}>{t('sellWithUs')}</Link>
                    </div>
                </div>
                <div className="relative rounded-3xl border border-amber-900/15 bg-amber-100/60 p-6 dark:bg-amber-900/15 lg:p-8">
                    <p className="text-xs font-semibold uppercase tracking-[0.25em]">{t('origin')}</p>
                    <p className="mb-5 mt-3 font-serif text-2xl">{t('craftTitle')}</p>
                    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted motion-reduce:animate-none"/>}>
                        <FeaturedProductSpotlight/>
                    </Suspense>
                    <p className="mt-6 border-t border-amber-900/15 pt-4 text-xs uppercase tracking-[0.2em]">{t('footnote')}</p>
                </div>
            </div>
        </section>
    );
}
