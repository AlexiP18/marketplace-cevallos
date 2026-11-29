'use client';

import {type ReactNode, useEffect, useId, useState, useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {EyeOff, LogIn, PenLine, ShoppingBag, Star, Trash2} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Link, usePathname} from '@/platform/i18n/navigation';
import {deleteReviewAction, submitReviewAction} from './actions';
import type {MyReview, ReviewEligibility} from './data';
import {REVIEW_LIMITS, reviewFormError, type ReviewKind} from './rating';
import {ReviewStars} from './review-stars';

type Draft = {rating: number; title: string; body: string};

/**
 * Formulario del cliente (ECOMM-78): solo quien compró el producto o en el taller puede opinar, una vez por
 * producto o taller; puede editar o eliminar su opinión. El servidor valida la sesión, la compra y los textos.
 */
export function ReviewComposer({kind, reviewKey, eligibility}: {kind: ReviewKind; reviewKey: string; eligibility: ReviewEligibility}) {
    const t = useTranslations('Reviews');
    const router = useRouter();
    const pathname = usePathname();
    const [mine, setMine] = useState<MyReview | null>(eligibility.myReview);
    const [editing, setEditing] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [pending, startTransition] = useTransition();
    useEffect(() => setMine(eligibility.myReview), [eligibility.myReview]);

    if (eligibility.reason === 'LOGIN_REQUIRED') {
        return <Notice icon={<LogIn className="size-4" aria-hidden="true"/>} text={t('loginRequired')}>
            <Link href={`/sign-in?redirectTo=${encodeURIComponent(pathname)}`} className={buttonVariants({size: 'sm'})}>{t('signIn')}</Link>
        </Notice>;
    }
    if (eligibility.reason === 'NOT_PURCHASED') {
        return <Notice icon={<ShoppingBag className="size-4" aria-hidden="true"/>} text={kind === 'PRODUCT' ? t('notPurchasedProduct') : t('notPurchasedWorkshop')}/>;
    }
    if (!eligibility.canReview) return null;

    const done = (message: string) => {
        toast.success(message);
        router.refresh();
    };

    if (!editing && mine) {
        return <div className="space-y-3 rounded-2xl border bg-card p-4">
            <p className="text-sm font-semibold">{t('yourReview')}</p>
            <ReviewStars rating={mine.rating} label={t('starsAria', {rating: mine.rating})}/>
            {mine.title && <p className="font-medium">{mine.title}</p>}
            <p className="line-clamp-4 whitespace-pre-line break-words text-sm text-muted-foreground">{mine.body}</p>
            {mine.status === 'HIDDEN' && <p className="flex gap-2 rounded-md bg-muted px-3 py-2 text-xs" role="status">
                <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true"/>{t('hiddenNotice', {reason: mine.hiddenReason ?? ''})}
            </p>}
            {confirmDelete ? <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('deleteConfirm')}>
                <span className="text-sm">{t('deleteConfirm')}</span>
                <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => startTransition(async () => {
                    const result = await deleteReviewAction(kind, reviewKey, mine.id);
                    if (!result.ok) { toast.error(result.error || t('unexpectedError')); return; }
                    setMine(null); setConfirmDelete(false); done(t('deleted'));
                })}>{t('delete')}</Button>
                <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmDelete(false)}>{t('cancel')}</Button>
            </div> : <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}><PenLine className="size-4" aria-hidden="true"/>{t('edit')}</Button>
                <Button type="button" size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" aria-hidden="true"/>{t('delete')}</Button>
            </div>}
        </div>;
    }

    if (!editing) {
        return <Button type="button" className="w-full" onClick={() => setEditing(true)}><PenLine className="size-4" aria-hidden="true"/>{t('writeTitle')}</Button>;
    }

    return <ReviewForm kind={kind} initial={mine ? {rating: mine.rating, title: mine.title, body: mine.body} : {rating: 0, title: '', body: ''}}
                       isUpdate={!!mine} pending={pending} onCancel={() => setEditing(false)}
                       onSubmit={draft => startTransition(async () => {
                           const result = await submitReviewAction(kind, reviewKey, draft);
                           if (!result.review) { toast.error(result.error || t('unexpectedError')); return; }
                           const updated = !!mine;
                           setMine(result.review); setEditing(false); done(updated ? t('updated') : t('saved'));
                       })}/>;
}

function Notice({icon, text, children}: {icon: ReactNode; text: string; children?: ReactNode}) {
    return <div className="space-y-3 rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
        <p className="flex gap-2">{icon}<span>{text}</span></p>
        {children}
    </div>;
}

function ReviewForm({kind, initial, isUpdate, pending, onCancel, onSubmit}: {
    kind: ReviewKind; initial: Draft; isUpdate: boolean; pending: boolean; onCancel: () => void; onSubmit: (draft: Draft) => void;
}) {
    const t = useTranslations('Reviews');
    const id = useId();
    const [draft, setDraft] = useState(initial);
    const [hover, setHover] = useState(0);
    const [showError, setShowError] = useState(false);
    const error = reviewFormError(draft.rating, draft.body, draft.title);
    const errorText = error === 'rating' ? t('errorRating')
        : error === 'bodyShort' ? t('errorBodyShort', {min: REVIEW_LIMITS.bodyMin})
            : error === 'bodyLong' ? t('errorBodyLong', {max: REVIEW_LIMITS.bodyMax})
                : error === 'titleLong' ? t('errorTitleLong', {max: REVIEW_LIMITS.titleMax}) : '';
    const shown = hover || draft.rating;

    return <form className="space-y-4 rounded-2xl border bg-card p-4" noValidate onSubmit={event => {
        event.preventDefault();
        if (error) { setShowError(true); return; }
        onSubmit({...draft, title: kind === 'PRODUCT' ? draft.title : ''});
    }}>
        <p className="text-sm font-semibold">{isUpdate ? t('yourReview') : t('writeTitle')}</p>
        <fieldset>
            <legend className="mb-1 text-sm font-medium">{t('ratingLegend')}</legend>
            <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map(value => <label key={value} className="cursor-pointer rounded-md p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring" onMouseEnter={() => setHover(value)}>
                    <input type="radio" name={`${id}-rating`} value={value} checked={draft.rating === value} className="sr-only"
                           onChange={() => setDraft(current => ({...current, rating: value}))}/>
                    <Star aria-hidden="true" className={`size-8 transition-colors ${value <= shown ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/50'}`}/>
                    <span className="sr-only">{t('ratingOption', {rating: value})}</span>
                </label>)}
            </div>
        </fieldset>
        {kind === 'PRODUCT' && <div className="space-y-1">
            <label htmlFor={`${id}-title`} className="text-sm font-medium">{t('titleLabel')}</label>
            <Input id={`${id}-title`} value={draft.title} maxLength={REVIEW_LIMITS.titleMax}
                   onChange={event => setDraft(current => ({...current, title: event.target.value}))}/>
        </div>}
        <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={`${id}-body`} className="text-sm font-medium">{t('bodyLabel')}</label>
                <span className="text-xs text-muted-foreground">{t('charCount', {count: draft.body.trim().length, max: REVIEW_LIMITS.bodyMax})}</span>
            </div>
            <Textarea id={`${id}-body`} value={draft.body} rows={5} className="min-h-28" aria-describedby={`${id}-hint`}
                      aria-invalid={showError && (error === 'bodyShort' || error === 'bodyLong') ? true : undefined}
                      onChange={event => setDraft(current => ({...current, body: event.target.value}))}/>
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">{kind === 'PRODUCT' ? t('bodyHintProduct') : t('bodyHintWorkshop')}</p>
        </div>
        {showError && errorText && <p role="alert" className="text-sm text-destructive">{errorText}</p>}
        <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>{pending ? t('submitting') : isUpdate ? t('update') : t('submit')}</Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>{t('cancel')}</Button>
        </div>
    </form>;
}
