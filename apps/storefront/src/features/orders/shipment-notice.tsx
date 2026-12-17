'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {PackageCheck, Store} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {InkStamp, StampSurface} from '@/components/ui/ink-stamp';
import {buttonVariants} from '@/components/ui/button-variants';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Link} from '@/platform/i18n/navigation';
import {playFeedback} from '@/features/shopping/preferences';
import {readRecentShipments, type ShipmentEntry} from './progress-actions';
import {SHIPPED_ANNOUNCED_KEY, shipmentsToAnnounce} from './shipment-rules.mjs';
import {PaymentApprovedDialog, usePaymentApprovedNotice} from './payment-notice';

/** Cada cuánto «Mis pedidos» revisa si algún taller despachó. */
export const SHIPMENT_POLL_MS = 30000;

function readAnnounced(): string[] {
    try { return JSON.parse(localStorage.getItem(SHIPPED_ANNOUNCED_KEY) ?? '[]') as string[]; } catch { return []; }
}
function writeAnnounced(codes: string[]) {
    try { localStorage.setItem(SHIPPED_ANNOUNCED_KEY, JSON.stringify(codes.slice(-200))); } catch { /* sin almacenamiento: se avisa en esta visita */ }
}

/**
 * ECOMM-177: abre el modal cuando un taller despacha los pares del comprador. Lo usan el detalle del pedido (con el
 * avance que ya consulta) y «Mis pedidos» (con `ShipmentWatcher`). Cada pedido de taller se avisa una vez por navegador.
 */
export function useShipmentNotice(entries: ShipmentEntry[]) {
    const [shipped, setShipped] = useState<ShipmentEntry[]>([]);
    const key = entries.filter(entry => entry.stage === 'SHIPPED').map(entry => entry.orderCode).join(',');
    useEffect(() => {
        if (!key) return;
        const announced = readAnnounced();
        const fresh = shipmentsToAnnounce(entries, announced);
        if (!fresh.length) return;
        writeAnnounced([...announced, ...fresh.map(entry => entry.orderCode)]);
        setShipped(fresh);
        playFeedback('success');
    }, [key]);
    return {shipped, close: () => setShipped([])};
}

export function ShippedDialog({shipped, onClose, showOrderLink = false}: {shipped: ShipmentEntry[]; onClose: () => void; showOrderLink?: boolean}) {
    const t = useTranslations('OrderProgress');
    const single = shipped.length === 1 ? shipped[0] : null;
    return <Dialog open={shipped.length > 0} onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent className="sm:max-w-md" data-shipped-notice>
            <StampSurface className="space-y-3">
                {shipped[0] && <div className="flex justify-center pt-4 pb-3"><InkStamp label={t('SHIPPED')} tone="transit" stampKey={`shipped-${shipped[0].orderCode}`} slamOnMount/></div>}
                <div className="min-w-0 space-y-1">
                    <DialogTitle>{single ? t('shippedTitle') : t('shippedTitleMany', {count: shipped.length})}</DialogTitle>
                    <DialogDescription>{single ? t('shippedBody', {workshop: single.workshop, orderCode: single.orderCode}) : t('shippedBodyMany')}</DialogDescription>
                </div>
            </StampSurface>
            {!single && <ul className="space-y-2" aria-label={t('byWorkshop')}>
                {shipped.map(entry => <li key={entry.orderCode} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                    <Store className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
                    <span className="min-w-0 flex-1 truncate font-medium">{entry.workshop}</span>
                    <span className="font-mono text-xs text-muted-foreground">{entry.orderCode}</span>
                </li>)}
            </ul>}
            <p className="flex items-start gap-2 text-sm text-muted-foreground"><PackageCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{t('shippedHint')}</p>
            <div className="flex flex-wrap justify-end gap-2">
                {showOrderLink && <Link href={`/account/orders/${encodeURIComponent(shipped[0]?.parentCode ?? '')}`} onClick={onClose} className={buttonVariants({variant: 'outline', className: 'min-h-11'})}>{t('shippedView')}</Link>}
                <DialogClose render={<Button className="min-h-11"/>}>{t('shippedOk')}</DialogClose>
            </div>
        </DialogContent>
    </Dialog>;
}

/** ECOMM-177: en «Mis pedidos», revisa cada 30 s los pedidos recientes y avisa si un taller despachó. ECOMM-189: y si aprobó el pago. */
export function ShipmentWatcher() {
    const [entries, setEntries] = useState<ShipmentEntry[]>([]);
    useEffect(() => {
        let active = true;
        const check = () => { if (!document.hidden) void readRecentShipments().then(next => { if (active) setEntries(next); }); };
        check();
        const timer = window.setInterval(check, SHIPMENT_POLL_MS);
        return () => { active = false; window.clearInterval(timer); };
    }, []);
    const {shipped, close} = useShipmentNotice(entries);
    const approvals = usePaymentApprovedNotice(entries);
    return <>
        <ShippedDialog shipped={shipped} onClose={close} showOrderLink/>
        {!shipped.length && <PaymentApprovedDialog approved={approvals.approved} onClose={approvals.close} showOrderLink/>}
    </>;
}
