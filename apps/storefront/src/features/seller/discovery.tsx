import {ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {getWorkshopProductCounts, getWorkshops} from './workshops/data';
import {workshopHeaderTheme} from './workshops/theme';
import {WorkshopCarousel, type WorkshopSlide} from './workshops/workshop-carousel';

/**
 * Talleres del inicio (ECOMM-89): carrusel continuo con el logo, el nombre, la cantidad de productos y el enlace de
 * cada taller activo, más el acceso al listado completo.
 */
export async function WorkshopDirectory() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const [workshops, counts] = await Promise.all([getWorkshops(locale), getWorkshopProductCounts(locale)]);
    if (!workshops.length) return null;
    const slides: WorkshopSlide[] = workshops.map(workshop => {
        const theme = workshopHeaderTheme(workshop.storefront);
        return {
            id: workshop.id,
            slug: workshop.slug,
            name: workshop.businessName,
            logo: workshop.logo?.preview ?? null,
            products: t('carousel.products', {count: counts[workshop.slug] ?? 0}),
            band: theme ? {css: theme.backgroundCss, image: theme.image, overlay: theme.overlay} : null,
        };
    });
    return <section id="talleres" className="container mx-auto px-4 py-10 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3 pr-14">
            <div>
                <h2 className="text-2xl font-semibold tracking-tight">{t('title')}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t('description')}</p>
            </div>
            <Link href="/workshops" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline">{t('viewAll', {count: workshops.length})}<ArrowRight className="size-4" aria-hidden="true"/></Link>
        </div>
        <WorkshopCarousel slides={slides} labels={{region: t('carousel.region'), roledescription: t('carousel.roledescription'), pause: t('carousel.pause'), play: t('carousel.play'), view: t('viewWorkshop')}}/>
    </section>;
}
