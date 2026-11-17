import Image from 'next/image';
import {ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {PageHero, type PageHeroStat} from '@/components/page-hero';
import {Link} from '@/platform/i18n/navigation';
import {Price} from '@/features/pricing/price';
import {collectionTheme} from './collection-icon';
import {categoryKey, isRootCategory} from './collection-facts';
import type {CollectionHeroData} from './data';

/** Mosaico de hasta tres modelos: el primero ocupa dos columnas. Cada foto lleva a su producto. */
function SampleCollage({samples}: {samples: CollectionHeroData['samples']}) {
    const tile = (index: number) => samples.length === 1 ? 'col-span-3 row-span-2'
        : index === 0 ? 'col-span-2 row-span-2' : samples.length === 2 ? 'row-span-2' : '';
    return <ul className="grid h-56 grid-cols-3 grid-rows-2 gap-3 sm:h-64">
        {samples.map((sample, index) => <li key={sample.id} className={tile(index)}>
            <Link href={`/product/${sample.slug}`} className="group relative block h-full overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-white/20">
                <Image src={sample.image} alt={sample.name} fill sizes={index === 0 ? '(min-width: 1024px) 28vw, 66vw' : '(min-width: 1024px) 14vw, 33vw'}
                       className="object-contain p-3 transition-transform duration-300 motion-safe:group-hover:scale-105"/>
            </Link>
        </li>)}
    </ul>;
}

/**
 * Encabezado de una categoría (ECOMM-88): ícono y color de la categoría, presentación, cifras del catálogo
 * (modelos, tallas, precio desde), subcategorías con modelos y fotos de muestra. Sin modelos todavía, invita a
 * recorrer el catálogo en lugar de mostrar cifras vacías.
 */
export async function CollectionHero({slug, hero, locale}: {slug: string; hero: CollectionHeroData; locale: string}) {
    const t = await getTranslations({locale, namespace: 'Collection'});
    const {icon, accent} = collectionTheme(slug);
    const key = categoryKey(slug);
    const description = isRootCategory(slug) && key ? t(`hero.taglines.${key}`) : hero.description;
    const stats: PageHeroStat[] = hero.models ? [
        {label: t('hero.models', {count: hero.models}), value: hero.models},
        ...(hero.sizes ? [{label: t('hero.sizes'), value: hero.sizes.min === hero.sizes.max ? hero.sizes.min : `${hero.sizes.min}–${hero.sizes.max}`}] : []),
        ...(hero.lowestPrice !== null ? [{label: t('hero.from'), value: <Price value={hero.lowestPrice} currencyCode={hero.currencyCode}/>}] : []),
    ] : [];

    return <PageHero id="collection-title" eyebrow={t('hero.eyebrow')} title={hero.name} description={description} icon={icon} accent={accent} stats={stats}
                     aside={hero.samples.length ? <SampleCollage samples={hero.samples}/> : undefined}>
        {hero.models === 0 && <div className="max-w-xl">
            <p className="text-sm text-white/80">{t('hero.empty')}</p>
            <Link href="/search" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0F172A] hover:bg-[#F3E4D8]">
                {t('hero.emptyCta')}<ArrowRight className="size-4" aria-hidden="true"/>
            </Link>
        </div>}
        {hero.subcategories.length > 0 && <nav aria-label={t('hero.explore')}>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{t('hero.explore')}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
                {hero.subcategories.map(sub => <li key={sub.slug}>
                    <Link href={`/collection/${sub.slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/5 py-1.5 pl-4 pr-1.5 text-sm font-medium text-white transition-colors hover:border-white hover:bg-white hover:text-[#0F172A]">
                        {sub.label}
                        <span className="grid min-w-7 place-items-center rounded-full bg-white/15 px-2 py-0.5 text-xs tabular-nums" aria-hidden="true">{sub.count}</span>
                        <span className="sr-only">{t('hero.modelCount', {count: sub.count})}</span>
                    </Link>
                </li>)}
            </ul>
        </nav>}
    </PageHero>;
}
