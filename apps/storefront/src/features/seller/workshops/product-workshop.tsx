import Image from 'next/image';
import {Store, ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {getProductWorkshop} from './data';

/** Taller dueño del producto, con enlace a su página; no muestra nada si no hay un único taller activo. */
export async function ProductWorkshop({productSlug}: {productSlug: string}) {
    const locale = await getRouteLocale();
    const workshop = await getProductWorkshop(productSlug, locale);
    if (!workshop) return null;
    const t = await getTranslations({locale, namespace: 'Workshops'});
    return <Link href={`/workshops/${workshop.slug}`} className="group mb-6 flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary">
        <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
            {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="48px" className="object-contain p-1"/> : <Store className="size-5 text-slate-600" aria-hidden="true"/>}
        </span>
        <span className="min-w-0 flex-1">
            <span className="block text-xs uppercase tracking-wide text-muted-foreground">{t('productWorkshop')}</span>
            <span className="block truncate font-semibold">{workshop.businessName}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary group-hover:underline underline-offset-4">{t('productWorkshopLink')}<ArrowRight className="size-4" aria-hidden="true"/></span>
    </Link>;
}
