'use client';

import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowRight, Clock3, Minimize2} from 'lucide-react';
import {Link, usePathname} from '@/platform/i18n/navigation';
import {readOrderReservations, type OrderReservation} from './reservation-actions';
import {formatClock, LOW_TIME_SECONDS, remainingFraction, RESERVATION_CHANGED_EVENT, RESERVATION_DEADLINE_EVENT, RESERVATION_DEADLINE_KEY, reservationSecondsLeft, soonestPendingReservation} from './reservation-clock.mjs';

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
    const poll = window.setInterval(() => void refresh(), 15000);
    const tick = window.setInterval(() => { if (feed.state.rows) update({elapsed: performance.now() - receivedAt}); }, 1000);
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
                <span role="timer" aria-live="off" className="relative font-mono text-[11px] font-bold tabular-nums">{seconds ? clock : '0:00'}</span>
            </button>
            {announcement}
        </aside>;
    }

    const tone = seconds === 0 ? 'border-red-700 bg-red-700 text-white dark:border-red-600 dark:bg-red-900 dark:text-red-50' : low ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-400 dark:bg-amber-950/90 dark:text-amber-100' : 'border-primary bg-card text-foreground';
    return <aside aria-label={t('floatingLabel')} className={`fixed bottom-4 right-4 z-30 max-w-[calc(100vw-2rem)] rounded-2xl border-2 px-3 py-2 shadow-lg sm:px-4 sm:py-3 ${tone}`} data-reservation-timer>
        <div className="flex items-start justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide"><Clock3 className="size-4" aria-hidden="true"/>{t('floatingLabel')}</p>
            <button type="button" onClick={() => toggle(true)} aria-label={t('floatingMinimize')} title={t('floatingMinimize')}
                    className="-mt-1 -mr-1 grid size-7 place-items-center rounded-full hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-current">
                <Minimize2 className="size-4" aria-hidden="true"/>
            </button>
        </div>
        <p role="timer" aria-live="off" className="mt-1 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{clock}</p>
        {/* En el celular solo el reloj: el aviso completo está en «Revisar y confirmar». */}
        <p className="mt-1 hidden max-w-56 text-xs sm:block">{t('floatingHint')}</p>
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

export function ReservationCountdown({orderCode, activeOrder = false}: {orderCode: string; activeOrder?: boolean}) {
    const t = useTranslations('OrderReservation');
    const {snapshot, elapsed, failed} = useReservations(orderCode, activeOrder);
    return <div className="my-4 space-y-2">
        {failed && <p role="alert" className="text-sm text-destructive">{t('unavailable')}</p>}
        {snapshot?.rows.map(row => {
            const seconds = reservationSecondsLeft(row.expiresAt, row.serverTime, elapsed);
            const clock = formatClock(seconds);
            const message = row.status === 'PENDING' ? seconds ? t('pending', {clock}) : t('deadlineReached') : row.status === 'PAID' ? t('paid') : row.status === 'EXPIRED' ? t('expired') : t('cancelled');
            return <p key={row.id} role="timer" aria-live="off" className="rounded-md border p-3 text-sm"><strong>{row.orderCode}</strong> · {message}</p>;
        })}
    </div>;
}
