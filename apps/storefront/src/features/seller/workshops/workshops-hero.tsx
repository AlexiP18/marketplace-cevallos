import Image from 'next/image';
import {ArrowRight, CreditCard, Handshake, Layers, Store} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {PageHero, type PageHeroStat} from '@/components/page-hero';
import {Link} from '@/platform/i18n/navigation';
import type {WorkshopSummary} from './data';

const LOGO_LIMIT = 6;
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toLocaleUpperCase()).join('');

/**
 * Encabezado de Talleres (ECOMM-88): cuántos talleres y modelos hay, cómo se compra y un mosaico de logos que lleva a
 * cada taller, con la invitación a vender en el marketplace.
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
    // En móvil la lista de talleres está justo debajo: el mosaico solo se muestra desde pantallas medianas.
    const shown = workshops.slice(0, LOGO_LIMIT);

    const aside = <div className="space-y-3">
        {shown.length > 0 && <ul className="hidden grid-cols-3 gap-3 sm:grid" aria-label={t('hero.logos')}>
            {shown.map(workshop => <li key={workshop.id}>
                <Link href={`/workshops/${workshop.slug}`} className="group flex aspect-square flex-col items-center justify-center gap-2 rounded-xl bg-white p-3 text-center text-[#0F172A] shadow-lg ring-1 ring-white/20 transition-transform motion-safe:hover:-translate-y-0.5">
                    <span className="relative grid size-12 place-items-center overflow-hidden rounded-lg bg-[#F3E4D8] text-sm font-bold text-[#843210] sm:size-14" aria-hidden="true">
                        {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="56px" className="bg-white object-contain p-1"/> : initials(workshop.businessName) || <Store className="size-6"/>}
                    </span>
                    <span className="line-clamp-2 text-xs font-semibold leading-tight">{workshop.businessName}</span>
                </Link>
            </li>)}
        </ul>}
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
