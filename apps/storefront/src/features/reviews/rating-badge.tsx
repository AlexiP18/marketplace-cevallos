import {getFormatter, getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {getReviews} from './data';
import {ReviewStars} from './review-stars';
import type {ReviewKind} from './rating';

/** Promedio y cantidad de opiniones junto al nombre, con enlace a la sección (#opiniones). Sin opiniones no muestra nada. */
export async function RatingBadge({kind, reviewKey, className = ''}: {kind: ReviewKind; reviewKey: string; className?: string}) {
    const {summary} = await getReviews(kind, reviewKey);
    if (!summary.count) return null;
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Reviews'});
    const format = await getFormatter({locale});
    const average = format.number(summary.average, {minimumFractionDigits: 1, maximumFractionDigits: 1});
    return <a href="#opiniones" className={`inline-flex min-h-6 items-center gap-2 text-sm underline-offset-4 pointer-coarse:min-h-11 hover:underline ${className}`}>
        <ReviewStars rating={summary.average} label={t('starsAria', {rating: average})}/>
        <span className="font-semibold">{average}</span>
        <span className="opacity-80">({t('ratingLink', {count: summary.count})})</span>
    </a>;
}
