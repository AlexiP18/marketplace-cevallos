import {buttonVariants} from '@/components/ui/button-variants';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {ArrowRight} from 'lucide-react';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {getHeroWheelProducts} from '@/features/products/featured-products';
import {HeroWheel} from './hero-wheel';

/**
 * ECOMM-227: hero del inicio con la rueda de fotos: calzado del catálogo al azar, cada foto con su nombre y precio y
 * enlace a su ficha. El título, el texto y el botón quedan arriba a la izquierda; las fotos suben a la derecha.
 */
export async function HeroSection() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Hero'});
    const products = await getHeroWheelProducts(await getActiveCurrencyCode()).catch(() => []);
    return <HeroWheel products={products} labels={{region: t('wheelLabel'), pause: t('wheelPause'), play: t('wheelPlay'), from: t('wheelFrom')}}>
        <header className="photo-wheel-copy relative z-10 px-[4vw] pt-[9svh] pb-10 sm:pt-[12svh]">
            <div className="max-w-[min(40rem,100%)] [animation:wheel-rise_1.1s_cubic-bezier(0.22,1,0.36,1)_both]">
                <p className="photo-wheel-eyebrow mb-3">{t('origin')}</p>
                <h1 className="text-[clamp(2.25rem,4.6vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
                    <span className="block">{t('title')}</span>
                    <span className="photo-wheel-muted block">{t('titleHighlight')}</span>
                </h1>
                <p className="photo-wheel-muted mt-4 max-w-md text-sm leading-relaxed sm:text-base">{t('subtitle')}</p>
                <Link href="/search" className={buttonVariants({size: 'lg', className: 'mt-6 gap-2 px-5 sm:px-6'})}>
                    {t('shopNow')}<ArrowRight className="size-4 shrink-0" aria-hidden="true"/>
                </Link>
            </div>
        </header>
    </HeroWheel>;
}
