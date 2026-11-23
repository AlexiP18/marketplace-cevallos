'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Clock3} from 'lucide-react';
import {readOrderReservations, type OrderReservation} from './reservation-actions';
import {formatClock, LOW_TIME_SECONDS, RESERVATION_CHANGED_EVENT, reservationSecondsLeft, soonestPendingReservation} from './reservation-clock.mjs';

/** Avisa a los contadores de que la reserva cambió (se reservó o se liberó) para que la lean de nuevo. */
export function announceReservationChange() {
    window.dispatchEvent(new Event(RESERVATION_CHANGED_EVENT));
}

/** Reservas del pedido, leídas cada 15 s y al instante cuando la tienda anuncia un cambio, con su reloj local. */
function useReservations(orderCode: string, activeOrder: boolean) {
    const [snapshot, setSnapshot] = useState<{rows: OrderReservation[]; receivedAt: number}>();
    const [elapsed, setElapsed] = useState(0);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        async function refresh() {
            const receivedAt = performance.now();
            try {
                const rows = await readOrderReservations(activeOrder ? undefined : orderCode);
                if (active) { setSnapshot({rows, receivedAt}); setElapsed(0); setFailed(false); }
            } catch { if (active) setFailed(true); }
        }
        void refresh();
        const timer = window.setInterval(() => void refresh(), 15000);
        const listener = () => void refresh();
        window.addEventListener(RESERVATION_CHANGED_EVENT, listener);
        return () => { active = false; window.clearInterval(timer); window.removeEventListener(RESERVATION_CHANGED_EVENT, listener); };
    }, [orderCode, activeOrder]);
    useEffect(() => {
        const timer = window.setInterval(() => setElapsed(snapshot ? performance.now() - snapshot.receivedAt : 0), 1000);
        return () => window.clearInterval(timer);
    }, [snapshot]);
    return {snapshot, elapsed, failed};
}

/**
 * Contador flotante del plazo de pago (ECOMM-116): queda a la vista mientras el comprador baja por el checkout o el
 * pedido. Solo aparece con una reserva pendiente; desde los 5 minutos finales cambia de color y lo anuncia una vez.
 */
export function ReservationFloatingTimer({orderCode, activeOrder = false}: {orderCode: string; activeOrder?: boolean}) {
    const t = useTranslations('OrderReservation');
    const {snapshot, elapsed} = useReservations(orderCode, activeOrder);
    const soonest = snapshot ? soonestPendingReservation(snapshot.rows, elapsed) : null;
    if (!soonest) return null;
    const {seconds} = soonest;
    const low = seconds <= LOW_TIME_SECONDS;
    const tone = seconds === 0 ? 'border-destructive bg-destructive text-white' : low ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-primary bg-card text-foreground';
    return <aside aria-label={t('floatingLabel')} className={`fixed bottom-4 right-4 z-30 max-w-[calc(100vw-2rem)] rounded-2xl border-2 px-3 py-2 shadow-lg sm:px-4 sm:py-3 ${tone}`} data-reservation-timer>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide"><Clock3 className="size-4" aria-hidden="true"/>{t('floatingLabel')}</p>
        <p role="timer" aria-live="off" className="mt-1 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{seconds ? formatClock(seconds) : t('floatingEnded')}</p>
        {/* En el celular solo el reloj: el aviso completo está en «Revisar y confirmar». */}
        <p className="mt-1 hidden max-w-56 text-xs sm:block">{t('floatingHint')}</p>
        {/* Solo se anuncia el cambio a «poco tiempo», no cada segundo. */}
        <p className="sr-only" aria-live="polite">{low && seconds > 0 ? t('floatingLow') : ''}</p>
    </aside>;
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
