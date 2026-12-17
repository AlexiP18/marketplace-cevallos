import {ArrowRight, CreditCard, Handshake, Layers, Store} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {PageHero, type PageHeroStat} from '@/components/page-hero';
import {FluidExpandingGrid, type FluidGridItem} from '@/components/ui/fluid-expanding-grid';
import {Link} from '@/platform/i18n/navigation';
import type {WorkshopSummary} from './data';
import {workshopHeaderTheme} from './theme';

const GALLERY_LIMIT = 3;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toLocaleUpperCase()).join('');

/**
 * Encabezado de Talleres (ECOMM-88): cuántos talleres y modelos hay, cómo se compra y un mosaico de logos que lleva a
 * cada taller, con la invitación a vender en el marketplace. ECOMM-244: el mosaico pasa a una galería que amplía el taller
 * elegido, con su logo centrado sobre el fondo de su página.
 */
export async function WorkshopsHero({workshops, models, locale}: {workshops: WorkshopSummary[]; models: number | null; locale: string}) {
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const stats: PageHeroStat[] = [
        {label: t('hero.workshops', {count: workshops.length}), value: workshops.length},
        ...(models ? [{label: t('hero.models', {count: models}), value: models}] : []),
    ];
    const benefits = [
        {icon: Handshake, text: t('hero.benefits.direct')},
        {icon: Layers, text: t('hero.benefits.wholesale')},
        {icon: CreditCard, text: t('hero.benefits.payments')},
    ];
    // Primero los que tienen logo: la galería se lee mejor con marcas que con iniciales.
    const shown = [...workshops].sort((a, b) => Number(Boolean(b.logo)) - Number(Boolean(a.logo))).slice(0, GALLERY_LIMIT);
    const gallery: FluidGridItem[] = shown.map(workshop => {
        const theme = workshopHeaderTheme(workshop.storefront);
        return {
            id: workshop.id, title: workshop.businessName, href: `/workshops/${workshop.slug}`,
            subtitle: workshop.storefront?.tagline || ((workshop.storefront?.showAddress ?? true) ? workshop.address : '') || undefined,
            media: {kind: 'logo', src: workshop.logo?.preview ?? null, initials: initials(workshop.businessName), background: theme?.backgroundCss, backgroundImage: theme?.image},
            expandLabel: t('hero.expand', {name: workshop.businessName}), linkLabel: t('hero.view', {name: workshop.businessName}),
        };
    });

    const aside = <div className="space-y-3">
        {gallery.length > 0 && <FluidExpandingGrid id="workshops-gallery" items={gallery} label={t('hero.logos')}/>}
        <Link href="/seller-registration" className="flex flex-col items-start gap-3 rounded-xl border border-white/20 bg-white/5 p-4 transition-colors hover:border-white hover:bg-white/10 sm:flex-row sm:items-center sm:justify-between">
            <span>
                <span className="block text-sm font-semibold text-white">{t('hero.sellTitle')}</span>
                <span className="mt-0.5 block text-sm text-white/70">{t('hero.sellBody')}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0F172A]">{t('hero.sellCta')}<ArrowRight className="size-4" aria-hidden="true"/></span>
        </Link>
    </div>;

    return <PageHero id="workshops-title" eyebrow={t('hero.eyebrow')} title={t('listTitle')} description={t('hero.description')} icon={Store} stats={stats} aside={aside}>
        <ul className="grid gap-2">
            {benefits.map(({icon: Icon, text}) => <li key={text} className="flex items-center gap-3 text-sm text-white/85">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10" aria-hidden="true"><Icon className="size-4 text-[#F3B48C]"/></span>{text}
            </li>)}
        </ul>
    </PageHero>;
}
