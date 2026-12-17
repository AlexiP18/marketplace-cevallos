import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {getWorkshopStats, getWorkshops, type WorkshopStats} from '@/features/seller/workshops/data';
import {workshopHeaderTheme} from '@/features/seller/workshops/theme';
import {WordmarkTicker} from '@/components/ui/wordmark-ticker';

/**
 * ECOMM-227: los talleres del marketplace en una cinta bajo el hero; cada uno enlaza a su página. ECOMM-244: cada taller es
 * una tarjeta con su logo centrado sobre el fondo de su página, su lema o dirección, los modelos publicados y el precio
 * desde.
 */
export async function WorkshopTicker() {
    const locale = await getRouteLocale();
    const [t, workshops, currencyCode] = await Promise.all([getTranslations({locale, namespace: 'Home'}), getWorkshops(locale).catch(() => []), getActiveCurrencyCode()]);
    if (!workshops.length) return null;
    const stats = await Promise.all(workshops.map(workshop => getWorkshopStats(workshop.slug, locale, currencyCode).catch((): WorkshopStats | null => null)));
    const money = (cents: number, currency: string) => new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency}).format(cents / 100);
    const sized = (url: string, side: number) => `${url}?w=${side}&h=${side}&mode=resize&format=webp`;
    // Primero los que tienen logo y modelos: la cinta se lee mejor con marcas y cifras que con iniciales.
    const logos = workshops
        .map((workshop, index) => ({workshop, stat: stats[index]}))
        .sort((a, b) => Number(Boolean(b.workshop.logo)) - Number(Boolean(a.workshop.logo)) || (b.stat?.models ?? 0) - (a.stat?.models ?? 0))
        .map(({workshop, stat}) => {
            const theme = workshopHeaderTheme(workshop.storefront);
            const address = (workshop.storefront?.showAddress ?? true) ? workshop.address : '';
            return {
                name: workshop.businessName,
                href: `/workshops/${workshop.slug}`,
                logo: workshop.logo?.preview ? sized(workshop.logo.preview, 192) : null,
                background: theme?.backgroundCss ?? null,
                backgroundImage: theme?.image ? `${theme.image}?w=512&h=224&mode=crop&format=webp` : null,
                detail: workshop.storefront?.tagline || address || null,
                models: stat ? t('tickerModels', {count: stat.models}) : null,
                from: stat?.lowestPrice != null ? t('tickerFrom', {price: money(stat.lowestPrice, stat.currencyCode)}) : null,
            };
        });
    return <div className="border-b bg-card py-4">
        <WordmarkTicker className="container px-4" logos={logos} title={t('tickerTitle', {count: logos.length})} labels={{pause: t('tickerPause'), play: t('tickerPlay')}}/>
    </div>;
}
