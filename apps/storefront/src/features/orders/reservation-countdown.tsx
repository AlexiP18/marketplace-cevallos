'use client';

import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import {toast} from 'sonner';
import {useTranslations} from 'next-intl';
import {ArrowRight, Clock3, Minimize2, Store} from 'lucide-react';
import {Link, usePathname} from '@/platform/i18n/navigation';
import {readOrderReservations, type OrderReservation} from './reservation-actions';
import {formatClock, LOW_TIME_SECONDS, PAID_ANNOUNCED_KEY, paidToAnnounce, pendingTimers, remainingFraction, RESERVATION_CHANGED_EVENT, RESERVATION_DEADLINE_EVENT, RESERVATION_DEADLINE_KEY, reservationSecondsLeft, soonestPendingReservation, visibleReservations} from './reservation-clock.mjs';

/** Avisa a los contadores de que la reserva cambió (se reservó o se liberó) para que la lean de nuevo. */
export function announceReservationChange() {
    window.dispatchEvent(new Event(RESERVATION_CHANGED_EVENT));
}

type ReservationState = {rows: OrderReservation[] | null; elapsed: number; failed: boolean};
type ReservationFeed = {state: ReservationState; listeners: Set<() => void>; stop: () => void};
const EMPTY: ReservationState = {rows: null, elapsed: 0, failed: false};
const feeds = new Map<string, ReservationFeed>();

/**
 * Una sola lectura de las reservas por pedido, compartida por todos los contadores de la página (el aviso y el
 * flotante): cada 15 s, al instante cuando la tienda anuncia un cambio, y un único reloj de 1 s. Así no se duplican
 * las consultas y los contadores marcan siempre el mismo tiempo.
 */
function startFeed(key: string, orderCode: string, activeOrder: boolean): ReservationFeed {
    const feed: ReservationFeed = {state: EMPTY, listeners: new Set(), stop: () => {}};
    let receivedAt = 0;
    let stopped = false;
    // Revisión de la MR: la consulta periódica y el aviso de cambio pueden cruzarse. Solo cuenta la respuesta más reciente,
    // para que una respuesta anterior a la reserva no reemplace la nueva y deje el contador vacío o con otra hora.
    let latest = 0;
    const update = (next: Partial<ReservationState>) => {
        feed.state = {...feed.state, ...next};
        feed.listeners.forEach(listener => listener());
    };
    const refresh = async () => {
        const request = ++latest;
        const started = performance.now();
        try {
            const rows = await readOrderReservations(activeOrder ? undefined : orderCode);
            if (!stopped && request === latest) {
                receivedAt = started;
                update({rows, elapsed: 0, failed: false});
                if (activeOrder) markActiveDeadline(rows);
            }
        } catch { if (!stopped && request === latest) update({failed: true}); }
    };
    void refresh();
    // ECOMM-247: una reserva pagada, vencida o cancelada ya no cambia; un pedido sin plazos pendientes no se vuelve a consultar.
    const settled = () => !activeOrder && feed.state.rows !== null && feed.state.rows.every(row => row.status !== 'PENDING');
    const poll = window.setInterval(() => { if (!settled()) void refresh(); }, 15000);
    const tick = window.setInterval(() => { if (feed.state.rows && !settled()) update({elapsed: performance.now() - receivedAt}); }, 1000);
    window.addEventListener(RESERVATION_CHANGED_EVENT, refresh);
    feed.stop = () => {
        stopped = true;
        window.clearInterval(poll);
        window.clearInterval(tick);
        window.removeEventListener(RESERVATION_CHANGED_EVENT, refresh);
        feeds.delete(key);
    };
    return feed;
}

/**
 * ECOMM-123: guarda en el navegador cuándo vence la reserva del pedido activo. El contador global solo consulta el
 * servidor si esa marca existe, así la tienda no pregunta por reservas a quien no tiene ninguna.
 */
function markActiveDeadline(rows: OrderReservation[]) {
    const soonest = soonestPendingReservation(rows, 0);
    try {
        const previous = localStorage.getItem(RESERVATION_DEADLINE_KEY);
        if (soonest && soonest.seconds > 0) localStorage.setItem(RESERVATION_DEADLINE_KEY, String(Date.now() + soonest.seconds * 1000));
        else localStorage.removeItem(RESERVATION_DEADLINE_KEY);
        if (previous !== localStorage.getItem(RESERVATION_DEADLINE_KEY)) window.dispatchEvent(new Event(RESERVATION_DEADLINE_EVENT));
    } catch { /* sin almacenamiento: el contador global no aparece fuera del checkout */ }
}

function useReservations(orderCode: string, activeOrder: boolean) {
    // El pedido activo es uno solo: el checkout y el contador global comparten la misma lectura.
    const key = activeOrder ? 'active' : `code:${orderCode}`;
    const subscribe = useCallback((listener: () => void) => {
        const feed = feeds.get(key) ?? startFeed(key, orderCode, activeOrder);
        feeds.set(key, feed);
        feed.listeners.add(listener);
        return () => {
            feed.listeners.delete(listener);
            if (!feed.listeners.size) feed.stop();
        };
    }, [key, orderCode, activeOrder]);
    const state = useSyncExternalStore(subscribe, () => feeds.get(key)?.state ?? EMPTY, () => EMPTY);
    return {snapshot: state.rows ? {rows: state.rows} : undefined, elapsed: state.elapsed, failed: state.failed};
}

const MINIMIZED_KEY = 'calzarte:reservation-timer-minimized';
function readMinimized() { try { return localStorage.getItem(MINIMIZED_KEY) === '1'; } catch { return false; } }

/**
 * Contador flotante del plazo de pago (ECOMM-116): queda a la vista mientras el comprador baja por el checkout o el
 * pedido. Solo aparece con una reserva pendiente; desde los 5 minutos finales cambia de color y lo anuncia una vez.
 * ECOMM-123: se puede minimizar a un círculo cuyo borde se vacía con el tiempo (la preferencia se recuerda), y con
 * `payHref` enlaza al paso «Pago» desde cualquier sección de la tienda.
 */
export function ReservationFloatingTimer({orderCode, activeOrder = false, payHref}: {orderCode: string; activeOrder?: boolean; payHref?: string}) {
    const t = useTranslations('OrderReservation');
    const {snapshot, elapsed} = useReservations(orderCode, activeOrder);
    const [minimized, setMinimized] = useState(false);
    useEffect(() => setMinimized(readMinimized()), []);
    const toggle = (next: boolean) => {
        setMinimized(next);
        try { localStorage.setItem(MINIMIZED_KEY, next ? '1' : '0'); } catch { /* preferencia solo en esta visita */ }
    };
    const soonest = snapshot ? soonestPendingReservation(snapshot.rows, elapsed) : null;
    if (!soonest) return null;
    const {seconds} = soonest;
    const low = seconds <= LOW_TIME_SECONDS;
    const clock = seconds ? formatClock(seconds) : t('floatingEnded');
    const announcement = <p className="sr-only" aria-live="polite">{low && seconds > 0 ? t('floatingLow') : ''}</p>;

    if (minimized) {
        const radius = 28;
        const circumference = 2 * Math.PI * radius;
        const ring = seconds === 0 ? 'text-destructive' : low ? 'text-amber-500' : 'text-primary';
        return <aside aria-label={t('floatingLabel')} className="fixed bottom-4 right-4 z-30" data-reservation-timer="minimized">
            <button type="button" onClick={() => toggle(false)} aria-label={t('floatingExpand', {clock})}
                    className="relative grid size-16 place-items-center rounded-full bg-card shadow-lg ring-1 ring-border transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <svg viewBox="0 0 64 64" className="absolute inset-0 size-16 -rotate-90" aria-hidden="true">
                    <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="5" className="stroke-muted"/>
                    <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="5" strokeLinecap="round" stroke="currentColor"
                            className={`${ring} transition-[stroke-dashoffset] duration-1000 ease-linear`}
                            strokeDasharray={circumference} strokeDashoffset={circumference * (1 - remainingFraction(seconds))} data-ring/>
                </svg>
                <span role="timer" aria-live="off" className="relative font-mono text-xs font-bold tabular-nums">{seconds ? clock : '0:00'}</span>
            </button>
            {announcement}
        </aside>;
    }

    const tone = seconds === 0 ? 'border-red-700 bg-red-700 text-white dark:border-red-600 dark:bg-red-900 dark:text-red-50' : low ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-400 dark:bg-amber-950/90 dark:text-amber-100' : 'border-primary bg-card text-foreground';
    // ECOMM-155: un temporizador por plazo, con el nombre de sus talleres; si un taller dio más tiempo, va aparte.
    const timers = pendingTimers(snapshot!.rows, elapsed);
    const separate = timers.length > 1;
    return <aside aria-label={t('floatingLabel')} className={`fixed bottom-4 right-4 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-2 px-3 py-2 shadow-lg sm:px-4 sm:py-3 ${tone}`} data-reservation-timer data-timers={timers.length}>
        <div className="flex items-start justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide"><Clock3 className="size-4" aria-hidden="true"/>{t('floatingLabel')}</p>
            <button type="button" onClick={() => toggle(true)} aria-label={t('floatingMinimize')} title={t('floatingMinimize')}
                    className="-mt-1 -mr-1 grid size-7 place-items-center rounded-full hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-current">
                <Minimize2 className="size-4" aria-hidden="true"/>
            </button>
        </div>
        {separate
            ? <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto" aria-label={t('floatingByWorkshop')}>
                {timers.map(timer => <li key={timer.expiresAt} className="flex items-center justify-between gap-3 border-t border-current/15 pt-1.5 first:border-t-0 first:pt-0" data-timer-workshops={timer.workshops.join('|')}>
                    <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium"><Store className="size-3.5 shrink-0" aria-hidden="true"/><span className="truncate">{timer.workshops.join(', ') || timer.orderCodes.join(', ')}</span></span>
                    <span role="timer" aria-live="off" className={`shrink-0 font-mono text-lg font-bold tabular-nums ${timer.seconds && timer.seconds <= LOW_TIME_SECONDS ? 'text-amber-700 dark:text-amber-300' : ''}`}>{timer.seconds ? formatClock(timer.seconds) : t('floatingEnded')}</span>
                </li>)}
            </ul>
            : <>
                <p role="timer" aria-live="off" className="mt-1 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{clock}</p>
                {timers[0]?.workshops.length > 0 && <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium"><Store className="size-3.5 shrink-0" aria-hidden="true"/><span className="truncate">{timers[0].workshops.join(', ')}</span></p>}
            </>}
        {/* En el celular solo los relojes: el aviso completo está en «Revisar y confirmar». */}
        <p className="mt-1 hidden max-w-64 text-xs sm:block">{separate ? t('floatingHintSeparate') : t('floatingHint')}</p>
        {payHref && seconds > 0 && <Link href={payHref} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4 hover:no-underline">
            {t('floatingGoPay')}<ArrowRight className="size-4" aria-hidden="true"/>
        </Link>}
        {/* Solo se anuncia el cambio a «poco tiempo», no cada segundo. */}
        {announcement}
    </aside>;
}

function subscribeDeadline(listener: () => void) {
    window.addEventListener(RESERVATION_DEADLINE_EVENT, listener);
    window.addEventListener('storage', listener);
    return () => {
        window.removeEventListener(RESERVATION_DEADLINE_EVENT, listener);
        window.removeEventListener('storage', listener);
    };
}
function readDeadline() {
    try { return Number(localStorage.getItem(RESERVATION_DEADLINE_KEY)) || 0; } catch { return 0; }
}

/**
 * Contador global (ECOMM-123): con una reserva pendiente en el pedido activo, sigue visible en toda la tienda y enlaza
 * al paso «Pago». No aparece donde la página ya muestra el suyo (confirmación y detalle del pedido).
 */
export function GlobalReservationTimer() {
    const pathname = usePathname();
    const deadline = useSyncExternalStore(subscribeDeadline, readDeadline, () => 0);
    // Un margen de 5 min tras el vencimiento local deja ver «Plazo terminado» hasta que el servidor lo confirme.
    const pending = deadline > 0 && deadline + 5 * 60_000 > Date.now();
    if (!pending || /\/(order-confirmation|account\/orders)\//.test(pathname)) return null;
    const inCheckout = /\/checkout(\/|$)/.test(pathname);
    return <ReservationFloatingTimer orderCode="" activeOrder payHref={inCheckout ? undefined : '/checkout'}/>;
}

function readAnnounced(): string[] {
    try { return JSON.parse(localStorage.getItem(PAID_ANNOUNCED_KEY) ?? '[]') as string[]; } catch { return []; }
}
function writeAnnounced(ids: string[]) {
    // Solo los últimos 200: alcanza para no repetir avisos sin crecer sin límite.
    try { localStorage.setItem(PAID_ANNOUNCED_KEY, JSON.stringify(ids.slice(-200))); } catch { /* sin almacenamiento: se avisa en esta visita */ }
}

/** ECOMM-177: con el pago confirmado, se avisa una vez arriba a la derecha. */
function usePaidAnnouncement(snapshot: {rows: OrderReservation[]} | undefined) {
    const t = useTranslations('OrderReservation');
    const paidKey = (snapshot?.rows ?? []).filter(row => row.status === 'PAID').map(row => row.id).join(',');
    useEffect(() => {
        if (!paidKey || !snapshot) return;
        const announced = readAnnounced();
        const fresh = paidToAnnounce(snapshot.rows, announced);
        if (!fresh.length) return;
        writeAnnounced([...announced, ...fresh.map(row => row.id)]);
        for (const row of fresh) {
            toast.success(t('paidToastTitle', {workshop: row.workshop ?? row.orderCode}), {description: t('paidToastBody'), position: 'top-right', duration: 8000});
        }
    }, [paidKey]);
}

export type WorkshopReservation = {status: string; seconds: number};

/** ECOMM-247: reserva de cada taller por el código de su pedido, para las filas de la cabecera del pedido. */
export function useWorkshopReservations(orderCode: string) {
    const {snapshot, elapsed, failed} = useReservations(orderCode, false);
    usePaidAnnouncement(snapshot);
    const reservations = new Map<string, WorkshopReservation>((snapshot?.rows ?? []).map(row => [row.orderCode, {status: row.status, seconds: reservationSecondsLeft(row.expiresAt, row.serverTime, elapsed)}]));
    return {reservations, failed};
}

export function ReservationCountdown({orderCode, activeOrder = false}: {orderCode: string; activeOrder?: boolean}) {
    const t = useTranslations('OrderReservation');
    const {snapshot, elapsed, failed} = useReservations(orderCode, activeOrder);
    // ECOMM-177: con el pago confirmado, el bloque de ese taller desaparece.
    const rows = visibleReservations(snapshot?.rows ?? []);
    usePaidAnnouncement(snapshot);
    if (!failed && !rows.length) return null;
    return <div className="my-4 space-y-2">
        {failed && <p role="alert" className="text-sm text-destructive">{t('unavailable')}</p>}
        {rows.map(row => {
            const seconds = reservationSecondsLeft(row.expiresAt, row.serverTime, elapsed);
            const clock = formatClock(seconds);
            const message = row.status === 'PENDING' ? seconds ? t('pending', {clock}) : t('deadlineReached') : row.status === 'EXPIRED' ? t('expired') : t('cancelled');
            // ECOMM-155: cada bloque dice de qué taller es el pedido.
            return <p key={row.id} role="timer" aria-live="off" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border p-3 text-sm" data-reservation-row>
                {row.workshop && <span className="inline-flex items-center gap-1.5 font-semibold"><Store className="size-4 text-primary" aria-hidden="true"/>{row.workshop}</span>}
                <span className="font-mono text-muted-foreground">{row.orderCode}</span>
                <span aria-hidden="true">·</span>
                <span>{message}</span>
            </p>;
        })}
    </div>;
}
