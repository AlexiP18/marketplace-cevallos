'use client';

import {useEffect, useState, useTransition} from 'react';
import {BadgeCheck, Store} from 'lucide-react';
import {useFormatter, useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {loadMoreReviewsAction} from './actions';
import type {PublicReview} from './data';
import type {ReviewKind} from './rating';
import {ReviewStars} from './review-stars';

/** Opiniones publicadas, de la más reciente a la más antigua, con «Ver más» y la respuesta pública del taller. */
export function ReviewList({kind, reviewKey, initialItems, total}: {kind: ReviewKind; reviewKey: string; initialItems: PublicReview[]; total: number}) {
    const t = useTranslations('Reviews');
    const format = useFormatter();
    const [items, setItems] = useState(initialItems);
    const [pending, startTransition] = useTransition();
    // Tras publicar o editar, el servidor vuelve a enviar la primera página.
    useEffect(() => setItems(initialItems), [initialItems]);
    const date = (value: string) => format.dateTime(new Date(value), {dateStyle: 'medium'});

    if (!items.length) {
        return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{kind === 'PRODUCT' ? t('emptyProduct') : t('emptyWorkshop')}</p>;
    }
    return <div className="space-y-4">
        <ul className="space-y-4">
            {items.map(review => <li key={review.id} className="rounded-xl border bg-card p-4 sm:p-5">
                <article className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <ReviewStars rating={review.rating} label={t('starsAria', {rating: review.rating})}/>
                        {review.title && <h3 className="font-semibold">{review.title}</h3>}
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{review.authorName}</span>
                        <time dateTime={review.createdAt}>{date(review.createdAt)}</time>
                        {review.updatedAt.slice(0, 10) !== review.createdAt.slice(0, 10) && <span>({t('edited')})</span>}
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><BadgeCheck className="size-3.5" aria-hidden="true"/>{t('verified')}</span>
                    </p>
                    <p className="whitespace-pre-line break-words leading-relaxed">{review.body}</p>
                    {review.response && <div className="mt-3 rounded-lg border-l-4 border-primary bg-muted/50 px-3 py-2 text-sm">
                        <p className="flex items-center gap-1.5 text-xs font-semibold"><Store className="size-3.5" aria-hidden="true"/>{t('responseFrom', {workshop: review.workshopName})}</p>
                        <p className="mt-1 whitespace-pre-line break-words">{review.response}</p>
                    </div>}
                </article>
            </li>)}
        </ul>
        {items.length < total && <Button type="button" variant="outline" disabled={pending} className="w-full sm:w-auto"
            onClick={() => startTransition(async () => {
                const next = await loadMoreReviewsAction(kind, reviewKey, items.length);
                setItems(current => [...current, ...next.filter(review => !current.some(existing => existing.id === review.id))]);
            })}>
            {pending ? t('loading') : t('loadMore')}
        </Button>}
    </div>;
}
