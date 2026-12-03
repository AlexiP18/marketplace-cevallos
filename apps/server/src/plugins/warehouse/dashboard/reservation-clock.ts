/** ECOMM-154: cálculos del contador de la reserva en el despacho. Módulo puro, probado aparte. */
export type ReservationUrgency = 'calm' | 'soon' | 'urgent' | 'expired';

/** Botones del contador: minutos que suman al plazo actual (el servidor acepta los mismos). */
export const QUICK_ADD_OPTIONS = [
    { minutes: 10, label: '+10 min' },
    { minutes: 30, label: '+30 min' },
    { minutes: 60, label: '+1 h' },
] as const;

/** «1:05:09» con una hora o más; «4:09» con menos. */
export function formatRemaining(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const rest = String(total % 60).padStart(2, '0');
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Más de 15 minutos: holgado; de 5 a 15: por vencer; menos de 5: urgente. */
export function reservationUrgency(seconds: number): ReservationUrgency {
    if (seconds <= 0) return 'expired';
    if (seconds < 5 * 60) return 'urgent';
    if (seconds <= 15 * 60) return 'soon';
    return 'calm';
}

export const URGENCY_LABELS: Record<ReservationUrgency, string> = {
    calm: 'Con tiempo',
    soon: 'Por vencer',
    urgent: 'Últimos minutos',
    expired: 'Plazo vencido',
};

/** Parte del plazo que queda (de 1 a 0), entre la reserva y su vencimiento. */
export function remainingShare(startedAt: number | null, expiresAt: number, now: number): number {
    if (startedAt == null || expiresAt <= startedAt) return expiresAt > now ? 1 : 0;
    return Math.min(1, Math.max(0, (expiresAt - now) / (expiresAt - startedAt)));
}
