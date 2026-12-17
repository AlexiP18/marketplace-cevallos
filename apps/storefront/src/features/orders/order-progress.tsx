'use client';

import {useEffect, useRef, useState, useTransition, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {AlertTriangle, CheckCircle, Clock, CreditCard, Mail, PackageCheck, Phone, ScanLine, Search, ShoppingCart, Store, Truck, X, XCircle, type LucideIcon} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {InkStamp, StampSurface, type InkStampTone} from '@/components/ui/ink-stamp';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Link, useRouter} from '@/platform/i18n/navigation';
import {whatsappPayHref, WhatsappPayLink} from '@/features/checkout/whatsapp-pay-link';
import {readOrderProgress, rebuyLines, type OrderProgress, type OrderStage, type WorkshopProgress} from './progress-actions';
import {ShippedDialog, useShipmentNotice} from './shipment-notice';
import {PaymentApprovedDialog, usePaymentApprovedNotice} from './payment-notice';

const STAGES: Record<OrderStage, {color: string; icon: LucideIcon}> = {
    PENDING_PAYMENT: {color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/60 dark:text-yellow-200', icon: CreditCard},
    PAYMENT_REVIEW: {color: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200', icon: Search},
    PAYMENT_APPROVED: {color: 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-200', icon: CheckCircle},
    PICKING: {color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200', icon: ScanLine},
    SHIPPED: {color: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200', icon: Truck},
    DELIVERED: {color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200', icon: PackageCheck},
    CANCELLED: {color: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200', icon: XCircle},
};
/** ECOMM-213: tinta del sello según el avance; el texto del sello dice el estado, el color solo acompaña. */
const STAMP_TONES: Record<OrderStage, InkStampTone> = {
    PENDING_PAYMENT: 'warning', PAYMENT_REVIEW: 'warning', PAYMENT_APPROVED: 'success', PICKING: 'info', SHIPPED: 'transit', DELIVERED: 'success', CANCELLED: 'destructive',
};
/** ECOMM-147: rechazos ya mostrados en este navegador, para no repetir el modal en cada visita. */
export const rejectionSeenKey = (orderCode: string) => `calzarte:proof-rejected:${orderCode}`;
type Rejected = WorkshopProgress & {rejection: NonNullable<WorkshopProgress['rejection']>};
export function rejectedWorkshops(progress: OrderProgress | null): Rejected[] {
    return (progress?.workshops ?? []).filter((item): item is Rejected => Boolean(item.rejection));
}
function readSeen(code: string): string[] {
    try { return JSON.parse(window.localStorage.getItem(rejectionSeenKey(code)) ?? '[]') as string[]; } catch { return []; }
}
function writeSeen(code: string, seen: string[]) {
    try { window.localStorage.setItem(rejectionSeenKey(code), JSON.stringify(seen)); } catch { /* sin almacenamiento: se vuelve a mostrar */ }
}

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
export function OrderProgressBadge({code, initial, initialState, children}: {code: string; initial: OrderProgress | null; initialState: string; children?: ReactNode}) {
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
    const rejected = rejectedWorkshops(progress);
    const [rejectionOpen, setRejectionOpen] = useState(false);
    // ECOMM-147: un rechazo nuevo (al cargar o mientras la página está abierta) abre el modal una vez.
    const rejectedKey = rejected.map(item => item.orderCode).join(',');
    useEffect(() => {
        if (!rejectedKey) return;
        const seen = readSeen(code);
        const fresh = rejectedKey.split(',').filter(item => !seen.includes(item));
        if (!fresh.length) return;
        writeSeen(code, [...seen, ...fresh]);
        setRejectionOpen(true);
    }, [code, rejectedKey]);
    // ECOMM-177: cuando un taller despacha (al cargar o mientras la página está abierta), un modal lo avisa una vez.
    const entries = (progress?.workshops ?? []).map(item => ({orderCode: item.orderCode, workshop: item.workshop, stage: item.stage, parentCode: code, approvedAt: item.approvedAt ?? null}));
    const shipments = useShipmentNotice(entries);
    // ECOMM-189: cuando un taller aprueba el comprobante, un modal lo avisa una vez.
    const approvals = usePaymentApprovedNotice(entries);
    const several = (progress?.workshops.length ?? 0) > 1;
    // ECOMM-166: a la derecha del título, el estado general y el «en vivo»; debajo del título y la fecha, una sola fila con
    // el avance de cada taller (antes, una columna de tarjetas junto al estado general, ECOMM-155).
    return <StampSurface><div className="space-y-3" data-order-progress>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">{children}</div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {/* ECOMM-213: el estado general es un sello; se estampa de nuevo cuando el pedido avanza. */}
                <span role="status" aria-live="polite" data-order-stage={stage}><InkStamp label={t(stage)} tone={STAMP_TONES[stage] ?? 'info'} stampKey={stage}/></span>
                {!FINAL.includes(stage) && <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="size-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" aria-hidden="true"/>{t('live')}
                </span>}
                {!several && progress?.workshops[0]?.stage === 'PICKING' && <span className="w-full text-xs text-muted-foreground sm:text-right">{t('pairs', {scanned: progress.workshops[0].scanned, pairs: progress.workshops[0].pairs})}</span>}
                {rejected.length > 0 && <button type="button" onClick={() => setRejectionOpen(true)} data-proof-rejected
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200 dark:hover:bg-red-950/70">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true"/>{t('rejectedShort')} · {t('seeReason')}
                </button>}
            </div>
        </div>
        {several && <ul className="flex flex-wrap gap-2" aria-label={t('byWorkshop')} data-progress-workshops>
            {progress!.workshops.map(item => <li key={item.orderCode} className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border bg-background py-1 pr-1 pl-3 text-xs" data-progress-workshop={item.orderCode}>
                <span className="flex min-w-0 items-center gap-1.5 font-medium"><Store className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/><span className="truncate">{item.workshop}</span></span>
                {item.stage === 'PICKING' && <span className="text-muted-foreground">{t('pairs', {scanned: item.scanned, pairs: item.pairs})}</span>}
                <StageBadge stage={item.stage}/>
            </li>)}
        </ul>}
        {rejected.length > 0 && <ProofRejectedDialog open={rejectionOpen} onOpenChange={setRejectionOpen} rejected={rejected}/>}
        <ShippedDialog shipped={shipments.shipped} onClose={shipments.close}/>
        {!shipments.shipped.length && <PaymentApprovedDialog approved={approvals.approved} onClose={approvals.close}/>}
    </div></StampSurface>;
}

/**
 * ECOMM-147: el taller rechazó el comprobante. Muestra el motivo y lo que puede hacer el comprador: volver a comprar los
 * mismos pares o contactar al taller (WhatsApp, correo, teléfono o su página, según lo que publique).
 */
const linkButton = buttonVariants({variant: 'outline', size: 'sm', className: 'min-h-11 no-underline hover:no-underline'});

export function ProofRejectedDialog({open, onOpenChange, rejected}: {open: boolean; onOpenChange: (open: boolean) => void; rejected: Rejected[]}) {
    const t = useTranslations('OrderProgress');
    const router = useRouter();
    const [pending, start] = useTransition();
    const [busy, setBusy] = useState('');
    const [feedback, setFeedback] = useState<{orderCode: string; text: string} | null>(null);
    function rebuy(item: Rejected) {
        setBusy(item.orderCode); setFeedback(null);
        start(async () => {
            const result = await rebuyLines(item.rejection.rebuy);
            setBusy('');
            if (result.requiresLogin) { router.push('/sign-in'); return; }
            if (!result.added) { setFeedback({orderCode: item.orderCode, text: result.error ? t('rebuyFailed', {error: result.error}) : t('rebuyNone')}); return; }
            if (result.added < result.total) { setFeedback({orderCode: item.orderCode, text: t('rebuyPartial', {added: result.added, total: result.total})}); return; }
            onOpenChange(false);
            router.push('/cart');
        });
    }
    return <Dialog open={open} onOpenChange={onOpenChange}>
        {/* ECOMM-153: cabecera y pie fijos con el contenido desplazable entre ellos, como los demás modales de la tienda. */}
        <DialogContent showCloseButton={false} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg" data-proof-rejected-dialog>
            <header className="flex shrink-0 items-start gap-3 border-b bg-background px-5 py-4" data-dialog-header>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"><XCircle className="size-5" aria-hidden="true"/></span>
                <div className="min-w-0 flex-1">
                    <DialogTitle className="text-lg font-semibold text-red-800 dark:text-red-300">{rejected.length > 1 ? t('rejectedTitleMany', {count: rejected.length}) : t('rejectedTitle')}</DialogTitle>
                    <DialogDescription className="mt-0.5 text-sm text-muted-foreground">{t('rejectedActions')}</DialogDescription>
                </div>
                <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" className="shrink-0"/>}>
                    <X aria-hidden="true"/><span className="sr-only">{t('close')}</span>
                </DialogClose>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" data-dialog-body>
                <ul className="space-y-4">
                    {rejected.map(item => {
                        const contact = item.rejection.workshopContact;
                        const whatsapp = whatsappPayHref(contact?.whatsapp, t('whatsappMessage', {workshop: item.workshop, orderCode: item.orderCode}));
                        return <li key={item.orderCode} className="space-y-3 rounded-lg border p-3 text-sm">
                            <p>{t('rejectedBody', {workshop: item.workshop, orderCode: item.orderCode})}</p>
                            <div className="rounded-md bg-red-50 p-3 text-red-900 dark:bg-red-950/50 dark:text-red-200">
                                <p className="text-xs font-semibold uppercase tracking-wide">{t('rejectedReason')}</p>
                                <p className="mt-1">«{item.rejection.reason}»</p>
                            </div>
                            {item.rejection.rebuy.length > 0 && <div className="space-y-1">
                                <Button type="button" className="w-full" disabled={pending} onClick={() => rebuy(item)}>
                                    <ShoppingCart className="mr-2 h-4 w-4" aria-hidden="true"/>{busy === item.orderCode ? t('rebuyBusy') : t('rebuy')}
                                </Button>
                                <p className="text-xs text-muted-foreground">{t('rebuyHint')}</p>
                            </div>}
                            {feedback?.orderCode === item.orderCode && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{feedback.text}</p>}
                            <div className="flex flex-wrap gap-2">
                                {whatsapp && <WhatsappPayLink href={whatsapp} label={t('contactWhatsapp')}/>}
                                {contact?.email && <a className={linkButton} href={`mailto:${contact.email}?subject=${encodeURIComponent(t('emailSubject', {orderCode: item.orderCode}))}`}><Mail className="mr-1 h-4 w-4" aria-hidden="true"/>{t('contactEmail')}</a>}
                                {contact?.phone && <a className={linkButton} href={`tel:${contact.phone.replace(/\s/g, '')}`}><Phone className="mr-1 h-4 w-4" aria-hidden="true"/>{t('contactPhone', {phone: contact.phone})}</a>}
                                {contact?.slug && <Link className={linkButton} href={`/workshops/${encodeURIComponent(contact.slug)}`}><Store className="mr-1 h-4 w-4" aria-hidden="true"/>{t('workshopPage')}</Link>}
                            </div>
                            {/* ECOMM-173: si el pago era válido, el comprador reclama al taller ante el GAD Cevallos. */}
                            <p className="text-xs text-muted-foreground">
                                {t('claimHint')}{' '}
                                <Link className="font-medium text-foreground underline underline-offset-4" href={`/account/reputation?reclamo=${encodeURIComponent(item.orderCode)}&motivo=PAGO_RECHAZADO`} onClick={() => onOpenChange(false)}>{t('claimLink')}</Link>
                            </p>
                        </li>;
                    })}
                </ul>
            </div>
            <footer className="flex shrink-0 flex-col gap-3 border-t bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between" data-dialog-footer>
                <p className="text-xs text-muted-foreground">{t('rejectedFooterTip')}</p>
                <DialogClose render={<Button type="button" variant="outline" className="shrink-0"/>}>{t('close')}</DialogClose>
            </footer>
        </DialogContent>
    </Dialog>;
}
