'use client';

import {useLocale, useTranslations} from 'next-intl';
import {RotateCcw} from 'lucide-react';
import {CardPile} from '@/components/ui/card-pile';
import {BellQuiet} from '@/components/ui/bell-quiet';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {Link} from '@/platform/i18n/navigation';
import type {BuyerNotice} from './buyer-notices.mjs';
import {appealHref} from './strike-notice-model.mjs';

const ACTIONS = {
    PENDING_PAYMENT: 'actionPay', REJECTED: 'actionReason', STRIKE: 'actionAppeal',
    PAYMENT_APPROVED: 'actionOrder', PICKING: 'actionOrder', SHIPPED: 'actionOrder', DELIVERED: 'actionOrder', CANCELLED: 'actionOrder',
} as const;

/** La pila de avisos del comprador, con un enlace a lo que puede hacer en cada uno. */
export function BuyerNoticesPile({notices, hiddenCount, onDismiss, onDismissAll, onRestore, onNavigate}: {
    notices: BuyerNotice[]; hiddenCount: number; onDismiss: (id: string) => void; onDismissAll: () => void; onRestore: () => void; onNavigate: () => void;
}) {
    const t = useTranslations('BuyerNotices');
    const locale = useLocale();
    const href = (notice: BuyerNotice) => notice.parentCode ? `/account/orders/${encodeURIComponent(notice.parentCode)}` : appealHref({orderCode: notice.orderCode});
    return <>
        <div className="flex min-h-11 items-center justify-between gap-3">
            <div>
                <p className="font-semibold">{t('title')}</p>
                <p className="text-xs text-muted-foreground" aria-live="polite">{t('unread', {count: notices.length})}</p>
            </div>
            {notices.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={onDismissAll}>{t('dismissAll')}</Button>}
        </div>
        <div className="px-1">
            <CardPile
                items={notices.map(notice => ({
                    id: notice.id,
                    tone: notice.tone,
                    title: t(`${notice.kind}.title`, {workshop: notice.workshop}),
                    body: t(`${notice.kind}.body`, {workshop: notice.workshop, orderCode: notice.orderCode, reason: notice.reason}),
                    time: notice.at ? new Date(notice.at).toLocaleString(locale, {dateStyle: 'medium', timeStyle: 'short'}) : undefined,
                    action: <Link href={href(notice)} onClick={onNavigate} className={buttonVariants({variant: 'outline', size: 'sm', className: 'no-underline hover:no-underline'})}>{t(ACTIONS[notice.kind])}</Link>,
                }))}
                labels={{hint: t('hint'), dismiss: title => t('dismiss', {title}), emptyTitle: t('emptyTitle'), emptyBody: t('emptyBody')}}
                onDismiss={item => onDismiss(item.id)}
                emptyArt={<BellQuiet label={t('quietBell')} className="max-w-36"/>}
                emptyAction={hiddenCount > 0 && <Button type="button" variant="ghost" size="sm" onClick={onRestore}><RotateCcw className="size-4" aria-hidden="true"/>{t('restore', {count: hiddenCount})}</Button>}
            />
        </div>
    </>;
}
