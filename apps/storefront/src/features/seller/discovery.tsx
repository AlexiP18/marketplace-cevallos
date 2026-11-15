import Image from 'next/image';
import {Store, ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {getWorkshops} from './workshops/data';

const HOME_LIMIT = 6;

/** Sección de talleres del inicio: los primeros en orden alfabético, con enlace a su página y al listado completo. */
export async function WorkshopDirectory() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const workshops = await getWorkshops(locale);
    if (!workshops.length) return null;
    return <section id="talleres" className="container mx-auto px-4 py-10 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h2 className="text-2xl font-semibold tracking-tight">{t('title')}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t('description')}</p>
            </div>
            <Link href="/workshops" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline">{t('viewAll', {count: workshops.length})}<ArrowRight className="size-4" aria-hidden="true"/></Link>
        </div>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workshops.slice(0, HOME_LIMIT).map(workshop => <li key={workshop.id}>
                <Link href={`/workshops/${workshop.slug}`} className="group flex h-full items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary">
                    <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
                        {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="56px" className="object-contain p-1"/> : <Store className="size-6 text-slate-600" aria-hidden="true"/>}
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-semibold leading-snug">{workshop.businessName}</h3>
                        <span className="mt-1 inline-flex items-center gap-1 text-sm text-primary group-hover:underline underline-offset-4">{t('viewWorkshop')}<ArrowRight className="size-3.5" aria-hidden="true"/></span>
                    </div>
                </Link>
            </li>)}
        </ul>
    </section>;
}
