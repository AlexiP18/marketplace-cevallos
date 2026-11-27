'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {CheckCircle, Clock, CreditCard, PackageCheck, ScanLine, Search, Truck, XCircle, type LucideIcon} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {useRouter} from '@/platform/i18n/navigation';
import {readOrderProgress, type OrderProgress, type OrderStage} from './progress-actions';

const STAGES: Record<OrderStage, {color: string; icon: LucideIcon}> = {
    PENDING_PAYMENT: {color: 'bg-yellow-100 text-yellow-800', icon: CreditCard},
    PAYMENT_REVIEW: {color: 'bg-amber-100 text-amber-900', icon: Search},
    PAYMENT_APPROVED: {color: 'bg-green-100 text-green-800', icon: CheckCircle},
    PICKING: {color: 'bg-blue-100 text-blue-800', icon: ScanLine},
    SHIPPED: {color: 'bg-purple-100 text-purple-800', icon: Truck},
    DELIVERED: {color: 'bg-emerald-100 text-emerald-800', icon: PackageCheck},
    CANCELLED: {color: 'bg-red-100 text-red-800', icon: XCircle},
};
/** Cada cuánto se consulta el avance; con el pedido ya entregado o cancelado no hace falta seguir. */
export const PROGRESS_POLL_MS = 15000;
const FINAL: OrderStage[] = ['DELIVERED', 'CANCELLED'];

export function StageBadge({stage}: {stage: OrderStage}) {
    const t = useTranslations('OrderProgress');
    const config = STAGES[stage] ?? {color: 'bg-gray-100 text-gray-800', icon: Clock};
    const Icon = config.icon;
    return <Badge className={config.color} variant="secondary" data-order-stage={stage}><Icon className="mr-1 h-3 w-3" aria-hidden="true"/>{t(stage)}</Badge>;
}

/**
 * ECOMM-143: avance del pedido junto a su código («Pendiente de pago», «Pago aprobado», «Alistamiento», «Despachado»…).
 * Se actualiza solo mientras el taller avanza; cuando cambia el estado del pedido, se recarga el detalle (pago, plazo).
 */
export function OrderProgressBadge({code, initial, initialState}: {code: string; initial: OrderProgress | null; initialState: string}) {
    const t = useTranslations('OrderProgress');
    const router = useRouter();
    const [progress, setProgress] = useState(initial);
    const state = useRef(initialState);
    const stage = progress?.stage ?? 'PENDING_PAYMENT';
    useEffect(() => {
        if (FINAL.includes(stage)) return;
        const timer = window.setInterval(() => {
            if (document.hidden) return;
            void readOrderProgress(code).then(result => {
                if (!result) return;
                setProgress(result.progress);
                if (result.state !== state.current) { state.current = result.state; router.refresh(); }
            });
        }, PROGRESS_POLL_MS);
        return () => window.clearInterval(timer);
    }, [code, stage, router]);
    const several = (progress?.workshops.length ?? 0) > 1;
    return <div className="flex flex-col items-end gap-2" data-order-progress>
        <span role="status" aria-live="polite"><StageBadge stage={stage}/></span>
        {several && <ul className="space-y-1 text-right text-xs" aria-label={t('byWorkshop')}>
            {progress!.workshops.map(item => <li key={item.orderCode} className="flex flex-wrap items-center justify-end gap-2">
                <span className="text-muted-foreground">{item.workshop}</span>
                <StageBadge stage={item.stage}/>
                {item.stage === 'PICKING' && <span className="text-muted-foreground">{t('pairs', {scanned: item.scanned, pairs: item.pairs})}</span>}
            </li>)}
        </ul>}
        {!several && progress?.workshops[0]?.stage === 'PICKING' && <span className="text-xs text-muted-foreground">{t('pairs', {scanned: progress.workshops[0].scanned, pairs: progress.workshops[0].pairs})}</span>}
        {!FINAL.includes(stage) && <span className="text-[11px] text-muted-foreground">{t('live')}</span>}
    </div>;
}
