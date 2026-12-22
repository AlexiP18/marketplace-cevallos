'use client';

import {CheckCircle, Clock, XCircle, type LucideIcon} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Tooltip} from '@/components/ui/tooltip';
import type {OrderIndexWorkshop} from './graphql';

const OUTCOMES: Record<OrderIndexWorkshop['outcome'], {icon: LucideIcon; tone: string}> = {
    CONFIRMED: {icon: CheckCircle, tone: 'text-green-700 dark:text-green-300'},
    PENDING: {icon: Clock, tone: 'text-amber-700 dark:text-amber-300'},
    WORKSHOP: {icon: XCircle, tone: 'text-red-700 dark:text-red-300'},
    CUSTOMER: {icon: XCircle, tone: 'text-muted-foreground'},
};

/** ECOMM-247: talleres de una compra con sus pares. El ícono dice cómo quedó cada uno; el texto va al pasar el cursor. */
export function OrderWorkshopBadges({workshops}: {workshops: OrderIndexWorkshop[]}) {
    const t = useTranslations('Account');
    return <ul className="flex flex-wrap gap-1.5" aria-label={t('headerWorkshops', {count: workshops.length || 1})} data-order-workshops>
        {workshops.map(workshop => {
            const {icon: Icon, tone} = OUTCOMES[workshop.outcome];
            const outcome = t(`orderOutcome.${workshop.outcome}`);
            return <li key={workshop.orderCode} className="max-w-full">
                <Tooltip content={outcome}>
                    <span className="inline-flex min-h-6 max-w-full items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium" data-workshop-outcome={workshop.outcome}>
                        <Icon className={`size-3.5 shrink-0 ${tone}`} aria-hidden="true"/>
                        <span className="truncate">{workshop.name || t('workshopUnnamed')}</span>
                        {workshop.pairs > 0 && <span className="shrink-0 tabular-nums text-muted-foreground">{t('workshopPairs', {count: workshop.pairs})}</span>}
                        <span className="sr-only">{outcome}</span>
                    </span>
                </Tooltip>
            </li>;
        })}
    </ul>;
}
