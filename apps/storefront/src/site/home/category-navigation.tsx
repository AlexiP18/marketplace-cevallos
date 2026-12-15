import {getCollectionHero, getTopCollections} from '@/features/collections/data';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {Link} from '@/platform/i18n/navigation';
import {ArrowRight} from 'lucide-react';
import {InteractiveImageAccordion, type AccordionPanel} from '@/components/ui/interactive-image-accordion';
import {buttonVariants} from '@/components/ui/button-variants';

/**
 * ECOMM-227: «¿Qué calzado buscas?» como acordeón de imágenes: cada categoría con una foto de su catálogo, la cantidad
 * de modelos y el precio más bajo, y enlace a su página. Sin foto, el panel queda en el color de fondo; una categoría sin modelos no aparece.
 */
export async function CategoryNavigation() {
    const locale = await getRouteLocale();
    const [t, currencyCode] = await Promise.all([getTranslations({locale, namespace: 'Home'}), getActiveCurrencyCode()]);
    // El mismo formato que los precios del resto de la tienda (`usePriceText`).
    const money = (cents: number, currency: string) => new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency}).format(cents / 100);
    const categories = (await getTopCollections(locale)).slice(0, 6);
    if (!categories.length) return null;
    const heroes = await Promise.all(categories.map(category => getCollectionHero(category.slug, locale, currencyCode).catch(() => null)));
    const panels: Array<AccordionPanel & {models: number | null}> = categories.map((category, index) => {
        const hero = heroes[index];
        const sample = hero?.samples[0];
        let image: string | null = null;
        if (sample) {
            const url = new URL(sample.image);
            url.searchParams.set('w', '720');
            url.searchParams.set('h', '900');
            url.searchParams.set('mode', 'crop');
            url.searchParams.set('format', 'webp');
            image = url.toString();
        }
        const models = t('categoryModels', {count: hero?.models ?? 0});
        const detail = hero?.lowestPrice != null
            ? `${models} · ${t('categoryFrom', {price: money(hero.lowestPrice, hero.currencyCode)})}`
            : models;
        return {id: category.id, title: category.name, detail, image, href: `/collection/${category.slug}`, models: hero?.models ?? null};
    })
        // Una categoría vacía no se muestra: el panel no llevaría a ningún modelo. Si no se pudo contar, se queda.
        .filter(panel => panel.models !== 0);
    if (!panels.length) return null;
    return <section className="container mx-auto px-4 pt-10 md:pt-14" aria-labelledby="home-categories-title">
        <InteractiveImageAccordion
            panels={panels}
            label={t('categoriesTitle')}
            intro={<>
                <h2 id="home-categories-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('categoriesTitle')}</h2>
                <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">{t('categoriesDescription')}</p>
                <Link href="/search" className={buttonVariants({size: 'lg', variant: 'outline', className: 'mt-6 gap-2'})}>{t('categoriesAction')}<ArrowRight className="size-4" aria-hidden="true"/></Link>
            </>}
        />
    </section>;
}
