import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {getWorkshops} from '@/features/seller/workshops/data';
import {WordmarkTicker} from '@/components/ui/wordmark-ticker';

/** ECOMM-227: los talleres del marketplace en una cinta de logos bajo el hero; cada uno enlaza a su página. */
export async function WorkshopTicker() {
    const locale = await getRouteLocale();
    const [t, workshops] = await Promise.all([getTranslations({locale, namespace: 'Home'}), getWorkshops(locale).catch(() => [])]);
    if (!workshops.length) return null;
    // Primero los que tienen logo: la cinta se lee mejor con marcas que con iniciales.
    const logos = [...workshops]
        .sort((a, b) => Number(Boolean(b.logo)) - Number(Boolean(a.logo)))
        .map(workshop => ({name: workshop.businessName, href: `/workshops/${workshop.slug}`, logo: workshop.logo?.preview ? `${workshop.logo.preview}?w=96&h=96&mode=resize&format=webp` : null}));
    return <div className="border-b bg-card py-4">
        <WordmarkTicker className="container px-4" logos={logos} title={t('tickerTitle', {count: logos.length})} labels={{pause: t('tickerPause'), play: t('tickerPlay')}}/>
    </div>;
}
