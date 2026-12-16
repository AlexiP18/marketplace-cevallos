import {ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {getWorkshopProductCounts, getWorkshops} from './workshops/data';
import {WorkshopRing, type WorkshopSlide} from './workshops/workshop-ring';

/**
 * Talleres del inicio (ECOMM-89): el logo, el nombre, la cantidad de productos y el enlace de cada taller activo, más
 * el acceso al listado completo. Desde ECOMM-232 se muestran en un anillo 3D en vez del carrusel continuo.
 */
export async function WorkshopDirectory() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const [workshops, counts] = await Promise.all([getWorkshops(locale), getWorkshopProductCounts(locale)]);
    if (!workshops.length) return null;
    const slides: WorkshopSlide[] = workshops.map(workshop => {
        const count = counts[workshop.slug] ?? 0;
        return {
            id: workshop.id,
            slug: workshop.slug,
            name: workshop.businessName,
            logo: workshop.logo?.preview ?? null,
            count,
            products: t('carousel.products', {count: counts[workshop.slug] ?? 0}),
            unit: t('ring.unit', {count}),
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
        <WorkshopRing slides={slides} labels={{
            region: t('carousel.region'), roledescription: t('carousel.roledescription'), view: t('viewWorkshop'),
            previous: t('ring.previous'), next: t('ring.next'), position: t.raw('ring.position') as string,
        }}/>
    </section>;
}
