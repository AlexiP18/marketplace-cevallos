import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {BandTitle, BandTrail} from '@/features/collections/rack-band';
import {MAP_STREETS} from './cevallos-map';
import {CevallosPlan} from './cevallos-plan';
import type {WorkshopSummary} from './data';
import {workshopStreets} from './workshop-streets';

/** Con más calles rotuladas, los nombres se encimarían: las demás se resaltan igual, sin rótulo aparte. */
const MAX_STREETS = 6;

/**
 * Encabezado de Talleres (ECOMM-245): el plano del centro de Cevallos con las calles que tienen talleres, cuántos
 * talleres y modelos hay, cómo se compra y la invitación a vender. Solo usa las direcciones que los talleres muestran.
 */
export async function WorkshopsHero({workshops, models, locale}: {workshops: WorkshopSummary[]; models: number | null; locale: string}) {
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const addresses = workshops.filter(workshop => workshop.storefront?.showAddress ?? true).map(workshop => workshop.address ?? '');
    const streets = workshopStreets(addresses, MAP_STREETS).slice(0, MAX_STREETS).map(({street}) => street);
    const names = new Intl.ListFormat(toIntlLocale(locale), {type: 'conjunction'}).format(streets.map(street => street.name));

    return <section aria-labelledby="workshops-title" className="paper-band" data-paper="kraft">
        <div className="container mx-auto px-4 pb-6 pt-4 lg:pb-8 lg:pt-5">
            <BandTrail steps={[{label: t('home'), href: '/'}]} current={t('breadcrumb')}/>
            <div className="plan">
                <BandTitle id="workshops-title" className="plan-title">{t('listTitle')}</BandTitle>
                <div className="plan-copy">
                    {workshops.length > 0 && <p>{models ? t('hero.facts', {workshops: workshops.length, models}) : t('hero.factsWorkshops', {workshops: workshops.length})} {t('hero.how')}</p>}
                    <p className="mt-1"><Link href="/seller-registration" className="band-link">{t('hero.sellCta')}</Link></p>
                </div>
                <div className="plan-map"><CevallosPlan streets={streets} label={streets.length ? t('hero.map', {streets: names}) : t('hero.mapEmpty')} station={t('hero.station')}/></div>
                <div className="plan-legend">
                    {streets.length > 0 && <span className="plan-key">{t('hero.streets')}</span>}
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{t('hero.osm')}<span className="sr-only"> ({t('opensInNewTab')})</span></a>
                </div>
            </div>
        </div>
    </section>;
}
