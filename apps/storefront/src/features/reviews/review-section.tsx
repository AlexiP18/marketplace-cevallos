import {Suspense} from 'react';
import {MessageSquareText} from 'lucide-react';
import {getFormatter, getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {getReviewEligibility, getReviews} from './data';
import {distributionRows, type ReviewKind} from './rating';
import {ReviewComposer} from './review-composer';
import {ReviewList} from './review-list';
import {ReviewStars} from './review-stars';

/**
 * Opiniones de compradores (ECOMM-78) de un producto (`reviewKey` = id) o de un taller (`reviewKey` = slug):
 * resumen con distribución, formulario del cliente y lista paginada. Las publicadas se guardan en caché;
 * la elegibilidad usa la sesión y se resuelve aparte.
 */
export async function ReviewSection({kind, reviewKey}: {kind: ReviewKind; reviewKey: string}) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Reviews'});
    const format = await getFormatter({locale});
    const {summary, list} = await getReviews(kind, reviewKey);
    const average = format.number(summary.average, {minimumFractionDigits: 1, maximumFractionDigits: 1});

    return <section id="opiniones" aria-labelledby="reviews-title" className="scroll-mt-32">
        <h2 id="reviews-title" className="mb-6 flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <MessageSquareText className="size-6 text-primary" aria-hidden="true"/>{kind === 'PRODUCT' ? t('titleProduct') : t('titleWorkshop')}
        </h2>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_1fr]">
            <div className="space-y-5">
                <div className="rounded-2xl border bg-card p-5">
                    <p className="text-4xl font-bold">{summary.count ? average : '—'}</p>
                    <ReviewStars rating={summary.average} label={t('starsAria', {rating: average})} size="size-5"/>
                    <p className="mt-1 text-sm text-muted-foreground">{summary.count ? t('average', {average}) + ' · ' : ''}{t('count', {count: summary.count})}</p>
                    {summary.count > 0 && <ul className="mt-4 space-y-1.5">
                        {distributionRows(summary.distribution).map(row => <li key={row.stars} className="flex items-center gap-2 text-xs">
                            <span className="w-3 text-right font-mono" aria-hidden="true">{row.stars}</span>
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                                <span className="block h-full rounded-full bg-amber-400" style={{width: `${row.percent}%`}}/>
                            </span>
                            <span className="w-6 text-right font-mono text-muted-foreground" aria-hidden="true">{row.count}</span>
                            <span className="sr-only">{t('distributionRow', {stars: row.stars, count: row.count})}</span>
                        </li>)}
                    </ul>}
                </div>
                <Suspense fallback={null}><ComposerSlot kind={kind} reviewKey={reviewKey}/></Suspense>
            </div>
            <ReviewList kind={kind} reviewKey={reviewKey} initialItems={list.items} total={list.totalItems}/>
        </div>
    </section>;
}

async function ComposerSlot({kind, reviewKey}: {kind: ReviewKind; reviewKey: string}) {
    const eligibility = await getReviewEligibility(kind, reviewKey);
    return <ReviewComposer kind={kind} reviewKey={reviewKey} eligibility={eligibility}/>;
}

export function ReviewSectionSkeleton() {
    return <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_1fr]" aria-hidden="true">
        <div className="h-48 animate-pulse rounded-2xl bg-muted"/>
        <div className="space-y-3"><div className="h-28 animate-pulse rounded-xl bg-muted"/><div className="h-28 animate-pulse rounded-xl bg-muted"/></div>
    </div>;
}
