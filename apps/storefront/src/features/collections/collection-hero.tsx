import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {priceText} from '@/features/pricing/price-text';
import {categoryKey} from './collection-facts';
import {getCollectionRack, type CollectionHeroData} from './data';
import {BandTrail, RackBand} from './rack-band';

/**
 * Encabezado de una categoría (ECOMM-245): su nombre y un zapato por estilo en la misma percha, y una oración con
 * cuántos modelos hay, en qué tallas y desde qué precio. Una subcategoría muestra la percha de su categoría con el
 * estilo actual marcado. Sin modelos todavía, invita a ver todo el calzado en lugar de mostrar cifras vacías.
 */
export async function CollectionHero({slug, hero, locale}: {slug: string; hero: CollectionHeroData; locale: string}) {
    const t = await getTranslations({locale, namespace: 'Collection'});
    const key = categoryKey(slug);
    const rack = hero.parent || hero.models ? await getCollectionRack(hero.parent?.slug ?? slug, locale).catch(() => []) : [];
    const price = hero.lowestPrice !== null ? priceText(locale, hero.lowestPrice, hero.currencyCode) : null;
    const facts = !price ? t('hero.modelCount', {count: hero.models})
        : !hero.sizes ? t('hero.factsPlain', {count: hero.models, price})
            : hero.sizes.min === hero.sizes.max ? t('hero.factsOneSize', {count: hero.models, size: hero.sizes.min, price})
                : t('hero.facts', {count: hero.models, min: hero.sizes.min, max: hero.sizes.max, price});

    return <RackBand id="collection-title" paper={key ?? 'catalog'} title={hero.name}
                     trail={<BandTrail current={hero.name} steps={[{label: t('home'), href: '/'}, ...(hero.parent ? [{label: hero.parent.name, href: `/collection/${hero.parent.slug}`}] : [])]}/>}
                     navLabel={t('hero.styles', {name: hero.parent?.name ?? hero.name})}
                     items={rack.map(item => ({href: `/collection/${item.slug}`, label: item.label, detail: t('hero.modelCount', {count: item.count}), photo: item.photo, current: item.slug === slug}))}>
        {hero.models ? <p>{facts}</p> : <>
            <p>{t('hero.empty')}</p>
            <p className="mt-2"><Link href="/search" className="band-link">{t('hero.emptyCta')}</Link></p>
        </>}
        {!key && hero.description && <p className="mt-2">{hero.description}</p>}
    </RackBand>;
}
