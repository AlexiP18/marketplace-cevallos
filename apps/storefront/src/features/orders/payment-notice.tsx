'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {toast} from 'sonner';
import {CheckCircle2, Store} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {InkStamp, StampSurface} from '@/components/ui/ink-stamp';
import {buttonVariants} from '@/components/ui/button-variants';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Link} from '@/platform/i18n/navigation';
import {playFeedback} from '@/features/shopping/preferences';
import type {OrderProgress, ShipmentEntry} from './progress-actions';
import {APPROVED_ANNOUNCED_KEY, CONFIRMED_ANNOUNCED_KEY, approvalsToAnnounce, paymentsConfirmed} from './payment-rules.mjs';

function readList(key: string): string[] {
    try { return JSON.parse(localStorage.getItem(key) ?? '[]') as string[]; } catch { return []; }
}
function writeList(key: string, codes: string[]) {
    try { localStorage.setItem(key, JSON.stringify(codes.slice(-200))); } catch { /* sin almacenamiento: se avisa en esta visita */ }
}

/**
 * ECOMM-189: abre el modal cuando un taller aprueba el comprobante. Lo usan el detalle del pedido (con el avance que ya
 * consulta) y «Mis pedidos» (con `ShipmentWatcher`). Cada pedido de taller se avisa una vez por navegador.
 */
export function usePaymentApprovedNotice(entries: ShipmentEntry[]) {
    const [approved, setApproved] = useState<ShipmentEntry[]>([]);
    const key = entries.filter(entry => entry.approvedAt).map(entry => `${entry.orderCode}:${entry.stage}`).join(',');
    useEffect(() => {
        if (!key) return;
        const announced = readList(APPROVED_ANNOUNCED_KEY);
        const fresh = approvalsToAnnounce(entries, announced);
        if (!fresh.length) return;
        writeList(APPROVED_ANNOUNCED_KEY, [...announced, ...fresh.map(entry => entry.orderCode)]);
        setApproved(fresh);
        playFeedback('success');
        // `key` resume los pedidos con pago aprobado y su avance: el efecto corre solo cuando cambia alguno.
    }, [key]);
    return {approved, close: () => setApproved([])};
}

export function PaymentApprovedDialog({approved, onClose, showOrderLink = false}: {approved: ShipmentEntry[]; onClose: () => void; showOrderLink?: boolean}) {
    const t = useTranslations('OrderProgress');
    const single = approved.length === 1 ? approved[0] : null;
    return <Dialog open={approved.length > 0} onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent className="sm:max-w-md" data-payment-approved-notice>
            <StampSurface className="space-y-3">
                {approved[0] && <div className="flex justify-center pt-4 pb-3"><InkStamp label={t('PAYMENT_APPROVED')} tone="success" stampKey={`approved-${approved[0].orderCode}`} slamOnMount/></div>}
                <div className="min-w-0 space-y-1">
                    <DialogTitle>{single ? t('approvedTitle') : t('approvedTitleMany', {count: approved.length})}</DialogTitle>
                    <DialogDescription>{single ? t('approvedBody', {workshop: single.workshop, orderCode: single.orderCode}) : t('approvedBodyMany')}</DialogDescription>
                </div>
            </StampSurface>
            {!single && <ul className="space-y-2" aria-label={t('byWorkshop')}>
                {approved.map(entry => <li key={entry.orderCode} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                    <Store className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
                    <span className="min-w-0 flex-1 truncate font-medium">{entry.workshop}</span>
                    <span className="font-mono text-xs text-muted-foreground">{entry.orderCode}</span>
                </li>)}
            </ul>}
            <p className="text-sm text-muted-foreground">{t('approvedHint')}</p>
            <div className="flex flex-wrap justify-end gap-2">
                {showOrderLink && <Link href={`/account/orders/${encodeURIComponent(approved[0]?.parentCode ?? '')}`} onClick={onClose} className={buttonVariants({variant: 'outline', className: 'min-h-11'})}>{t('shippedView')}</Link>}
                <DialogClose render={<Button className="min-h-11"/>}>{t('shippedOk')}</DialogClose>
            </div>
        </DialogContent>
    </Dialog>;
}

/**
 * ECOMM-189: con el pago de todos los talleres vigentes confirmado y antes del despacho, el detalle del pedido lo dice en
 * lugar de «Tu pago está en revisión», y un aviso flotante arriba a la derecha lo comunica una vez por pedido.
 */
export function PaymentsConfirmed({orderCode, progress}: {orderCode: string; progress: OrderProgress | null}) {
    const t = useTranslations('OrderProgress');
    const confirmed = paymentsConfirmed(progress);
    useEffect(() => {
        if (!confirmed) return;
        const announced = readList(CONFIRMED_ANNOUNCED_KEY);
        if (announced.includes(orderCode)) return;
        writeList(CONFIRMED_ANNOUNCED_KEY, [...announced, orderCode]);
        toast.success(t('confirmedTitle'), {description: t('confirmedToast'), position: 'top-right', duration: 8000});
    }, [confirmed, orderCode, t]);
    if (!confirmed || !progress) return null;
    const workshops = progress.workshops.filter(item => item.stage !== 'CANCELLED');
    return <section role="status" data-payments-confirmed className="mb-6 space-y-3 rounded-xl border border-emerald-600/40 bg-emerald-50 p-4 text-sm dark:bg-emerald-950/30">
        <div className="flex gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true"/>
            <div>
                <h2 className="font-semibold">{t('confirmedTitle')}</h2>
                <p className="text-muted-foreground">{t(workshops.length > 1 ? 'confirmedBody' : 'confirmedBodySingle')}</p>
            </div>
        </div>
        <ul className="divide-y rounded-lg border bg-background">
            {workshops.map(item => <li key={item.orderCode} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="flex min-w-0 items-center gap-1.5 font-medium"><Store className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/><span className="truncate">{item.workshop}</span></span>
                <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-4" aria-hidden="true"/>{t(item.stage)}</span>
            </li>)}
        </ul>
    </section>;
}
