'use client';

import {useEffect, useRef, useState, useTransition, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {AlertTriangle, CheckCircle, Clock, Clock3, CreditCard, Mail, PackageCheck, Phone, ScanLine, Search, ShoppingCart, Store, Truck, X, XCircle, type LucideIcon} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {InkStamp, StampSurface, type InkStampTone} from '@/components/ui/ink-stamp';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Link, useRouter} from '@/platform/i18n/navigation';
import {WhatsappGlyph, whatsappPayHref} from '@/features/checkout/whatsapp-pay-link';
import {Tooltip} from '@/components/ui/tooltip';
import {cn} from '@/lib/utils';
import {formatClock} from './reservation-clock.mjs';
import {useWorkshopReservations, type WorkshopReservation} from './reservation-countdown';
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

/** ECOMM-247: fila de un taller en la cabecera del pedido. */
function WorkshopRow({item, reservation, onRejection}: {item: WorkshopProgress; reservation?: WorkshopReservation; onRejection: () => void}) {
    const t = useTranslations('OrderProgress');
    const tReservation = useTranslations('OrderReservation');
    const pending = reservation?.status === 'PENDING';
    // La reserva vencida y la cancelada terminan en «Cancelado»: el texto distingue cuál fue.
    const ended = item.stage !== 'CANCELLED' ? null : reservation?.status === 'EXPIRED' ? tReservation('expired') : reservation?.status === 'CANCELLED' ? tReservation('cancelled') : null;
    return <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5" data-progress-workshop={item.orderCode}>
        {item.logo
            ? <img src={`${item.logo.preview}?preset=tiny`} alt="" className="size-10 shrink-0 rounded-md border bg-white object-contain p-0.5" loading="lazy"/>
            : <span className="grid size-10 shrink-0 place-items-center rounded-md border bg-muted" aria-hidden="true"><Store className="size-4 text-muted-foreground"/></span>}
        <div className="min-w-0 flex-1 basis-40">
            <p className="truncate text-sm font-semibold">{item.workshop}</p>
            <p className="font-mono text-xs text-muted-foreground wrap-anywhere">{item.orderCode}</p>
            {/* Al tocar no hay cursor que pasar: ahí el texto se ve siempre. */}
            {ended && <p className="hidden text-xs text-muted-foreground pointer-coarse:block" aria-hidden="true">{ended}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
            {item.stage === 'PICKING' && <span className="text-xs text-muted-foreground">{t('pairs', {scanned: item.scanned, pairs: item.pairs})}</span>}
            {pending && (reservation.seconds
                ? <span role="timer" aria-live="off" aria-label={tReservation('pending', {clock: formatClock(reservation.seconds)})} className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums" data-reservation-row><Clock3 className="size-3.5" aria-hidden="true"/>{formatClock(reservation.seconds)}</span>
                : <span className="text-xs text-muted-foreground" data-reservation-row>{tReservation('deadlineReached')}</span>)}
            {ended
                ? <Tooltip content={ended}><span tabIndex={0} className="inline-flex min-h-6 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" data-reservation-ended={reservation?.status}><StageBadge stage={item.stage}/><span className="sr-only">{ended}</span></span></Tooltip>
                : <StageBadge stage={item.stage}/>}
            {item.rejection && <Tooltip content={`${t('rejectedShort')} · ${t('seeReason')}`}>
                <button type="button" onClick={onRejection} data-proof-rejected aria-label={t('rejectedOpen', {workshop: item.workshop})}
                    className="grid size-8 place-items-center rounded-full border border-red-300 bg-red-50 text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:size-11 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200 dark:hover:bg-red-950/70">
                    <AlertTriangle className="size-4" aria-hidden="true"/>
                </button>
            </Tooltip>}
        </div>
    </li>;
}

/**
 * ECOMM-143: avance del pedido junto a su código («Pendiente de pago», «Pago aprobado», «Alistamiento», «Despachado»…).
 * Se actualiza solo mientras el taller avanza; cuando cambia el estado del pedido, se recarga el detalle (pago, plazo).
 */
export function OrderProgressBadge({code, initial, initialState, children}: {code: string; initial: OrderProgress | null; initialState: string; children?: ReactNode}) {
    const t = useTranslations('OrderProgress');
    const tReservation = useTranslations('OrderReservation');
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
    // ECOMM-247: desde la fila de un taller, el modal abre solo su rechazo; el aviso automático los muestra todos.
    const [rejectionOf, setRejectionOf] = useState<string | null>(null);
    // ECOMM-147: un rechazo nuevo (al cargar o mientras la página está abierta) abre el modal una vez.
    const rejectedKey = rejected.map(item => item.orderCode).join(',');
    useEffect(() => {
        if (!rejectedKey) return;
        const seen = readSeen(code);
        const fresh = rejectedKey.split(',').filter(item => !seen.includes(item));
        if (!fresh.length) return;
        setRejectionOf(null);
        writeSeen(code, [...seen, ...fresh]);
        setRejectionOpen(true);
    }, [code, rejectedKey]);
    // ECOMM-177: cuando un taller despacha (al cargar o mientras la página está abierta), un modal lo avisa una vez.
    const entries = (progress?.workshops ?? []).map(item => ({orderCode: item.orderCode, workshop: item.workshop, stage: item.stage, parentCode: code, approvedAt: item.approvedAt ?? null}));
    const shipments = useShipmentNotice(entries);
    // ECOMM-189: cuando un taller aprueba el comprobante, un modal lo avisa una vez.
    const approvals = usePaymentApprovedNotice(entries);
    const {reservations, failed} = useWorkshopReservations(code);
    const shownRejections = rejected.filter(item => !rejectionOf || item.orderCode === rejectionOf);
    // ECOMM-166: a la derecha del título, el estado general y el «en vivo». ECOMM-247: debajo, una fila por taller con su
    // logo, su código, su plazo y su estado; el comprobante rechazado se avisa en la fila de su taller.
    return <StampSurface><div className="space-y-3" data-order-progress>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">{children}</div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {/* ECOMM-213: el estado general es un sello; se estampa de nuevo cuando el pedido avanza. */}
                <span role="status" aria-live="polite" data-order-stage={stage}><InkStamp label={t(stage)} tone={STAMP_TONES[stage] ?? 'info'} stampKey={stage}/></span>
                {!FINAL.includes(stage) && <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="size-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" aria-hidden="true"/>{t('live')}
                </span>}
            </div>
        </div>
        {progress && progress.workshops.length > 0 && <ul className="divide-y rounded-lg border bg-background" aria-label={t('byWorkshop')} data-progress-workshops>
            {progress.workshops.map(item => <WorkshopRow key={item.orderCode} item={item} reservation={reservations.get(item.orderCode)}
                onRejection={() => { setRejectionOf(item.orderCode); setRejectionOpen(true); }}/>)}
        </ul>}
        {failed && <p role="alert" className="text-sm text-destructive">{tReservation('unavailable')}</p>}
        {rejected.length > 0 && <ProofRejectedDialog open={rejectionOpen} onOpenChange={setRejectionOpen} rejected={shownRejections}/>}
        <ShippedDialog shipped={shipments.shipped} onClose={shipments.close}/>
        {!shipments.shipped.length && <PaymentApprovedDialog approved={approvals.approved} onClose={approvals.close}/>}
    </div></StampSurface>;
}

/**
 * ECOMM-147: el taller rechazó el comprobante. Muestra el motivo y lo que puede hacer el comprador: volver a comprar los
 * mismos pares o contactar al taller (WhatsApp, correo, teléfono o su página, según lo que publique).
 */
const contactIcon = cn(buttonVariants({variant: 'outline', size: 'icon'}), 'size-11 rounded-full no-underline hover:no-underline');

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
                            {/* ECOMM-247: los contactos son íconos en círculos; el nombre va al pasar el cursor y para lectores de pantalla. */}
                            <div className="flex flex-wrap justify-center gap-3" data-rejection-contacts>
                                {whatsapp && <Tooltip content={t('contactWhatsapp')}><a className="grid size-11 place-items-center rounded-full bg-[#0E6F3A] text-white transition-colors hover:bg-[#0A562C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F3A]" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={t('contactWhatsapp')}><WhatsappGlyph/></a></Tooltip>}
                                {contact?.email && <Tooltip content={t('contactEmail')}><a className={contactIcon} aria-label={t('contactEmail')} href={`mailto:${contact.email}?subject=${encodeURIComponent(t('emailSubject', {orderCode: item.orderCode}))}`}><Mail className="size-5" aria-hidden="true"/></a></Tooltip>}
                                {contact?.phone && <Tooltip content={t('contactPhone', {phone: contact.phone})}><a className={contactIcon} aria-label={t('contactPhone', {phone: contact.phone})} href={`tel:${contact.phone.replace(/\s/g, '')}`}><Phone className="size-5" aria-hidden="true"/></a></Tooltip>}
                                {contact?.slug && <Tooltip content={t('workshopPage')}><Link className={contactIcon} aria-label={t('workshopPage')} href={`/workshops/${encodeURIComponent(contact.slug)}`}><Store className="size-5" aria-hidden="true"/></Link></Tooltip>}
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
