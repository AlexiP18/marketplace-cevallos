import {BadgePercent} from 'lucide-react';
import {getFormatter, getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {getProductWorkshop} from '@/features/seller/workshops/data';
import {lastDay} from './campaign-banner';
import {getActiveCampaigns} from './data';

/**
 * ECOMM-235: en la ficha, la campaña del taller del producto: el descuento que aplica el carrito y el envío gratis de
 * su parte. Nada si el taller no se sumó a una campaña vigente.
 */
export async function ProductCampaign({productSlug}: {productSlug: string}) {
    const locale = await getRouteLocale();
    const [campaigns, workshop] = await Promise.all([getActiveCampaigns(), getProductWorkshop(productSlug, locale)]);
    if (!workshop) return null;
    const mine = campaigns.filter(campaign => campaign.workshops.some(item => item.slug === workshop.slug));
    const discount = mine.filter(campaign => campaign.percent).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
    const shipping = mine.find(campaign => campaign.freeShippingMinimum != null);
    if (!discount && !shipping) return null;
    const t = await getTranslations({locale, namespace: 'Campaigns'});
    const format = await getFormatter({locale});
    // Mismo formato que `Price` en las tarjetas y el carrito.
    const money = (cents: number) => new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency: 'USD'}).format(cents / 100);
    const lead = discount ?? shipping!;
    const until = t('until', {date: format.dateTime(lastDay(lead), {day: 'numeric', month: 'long', timeZone: 'America/Guayaquil'})});
    return <section data-product-campaign="" aria-labelledby="product-campaign-title" className="mb-4 flex gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3">
        <BadgePercent className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true"/>
        <div className="min-w-0 space-y-1 text-sm">
            <h2 id="product-campaign-title" className="font-semibold [overflow-wrap:anywhere]">{discount ? t('productTitle', {name: discount.name, percent: discount.percent ?? 0}) : lead.name}</h2>
            {discount && <p>{t('productText', {until})}</p>}
            {shipping && <p>{shipping.freeShippingMinimum ? t('productShipping', {amount: money(shipping.freeShippingMinimum)}) : t('productShippingAlways')}</p>}
        </div>
    </section>;
}
