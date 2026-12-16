import {BadgePercent} from 'lucide-react';
import {getFormatter, getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {getActiveCampaigns, type ActiveCampaign} from './data';

/** Último día completo de la campaña (su fin es exclusivo), en Ecuador. */
export function lastDay(campaign: Pick<ActiveCampaign, 'endsAt'>) {
    return new Date(new Date(campaign.endsAt).getTime() - 1);
}

/**
 * ECOMM-235: aviso de la campaña de temporada vigente, sobre el encabezado y fuera de la parte fija, así no tapa el foco
 * al bajar. Muestra la campaña que termina antes; sin campañas no ocupa espacio.
 */
export async function CampaignBanner() {
    const [campaign] = await getActiveCampaigns();
    if (!campaign) return null;
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Campaigns'});
    const format = await getFormatter({locale});
    // Mismo formato que `Price` en las tarjetas y el carrito.
    const money = (cents: number) => new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency: 'USD'}).format(cents / 100);
    const parts = [
        campaign.percent ? t('discount', {percent: campaign.percent, count: campaign.workshops.length}) : null,
        campaign.freeShippingMinimum != null ? (campaign.freeShippingMinimum ? t('freeShipping', {amount: money(campaign.freeShippingMinimum)}) : t('freeShippingAlways')) : null,
    ].filter(Boolean);
    const until = t('until', {date: format.dateTime(lastDay(campaign), {day: 'numeric', month: 'long', timeZone: 'America/Guayaquil'})});
    return <aside aria-label={t('bannerLabel')} data-campaign-banner="" className="border-b bg-primary text-primary-foreground">
        <div className="container mx-auto flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
            <p className="flex min-w-0 items-start gap-2">
                <BadgePercent className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
                <span className="min-w-0 [overflow-wrap:anywhere]"><strong className="font-semibold">{campaign.name}</strong>: {parts.join(' · ')}, {until}.</span>
            </p>
            <p className="hidden min-w-0 text-xs opacity-90 md:block">
                {t('joinedWorkshopsLabel')}{' '}
                {campaign.workshops.map((workshop, index) => <span key={workshop.slug}>
                    {index > 0 && ', '}
                    <Link href={`/workshops/${workshop.slug}`} className="rounded-sm underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">{workshop.name}</Link>
                </span>)}
            </p>
        </div>
    </aside>;
}
