import { api, Button, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { AlarmClock, CheckCircle2, Clock3, Plus, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { formatRemaining, QUICK_ADD_OPTIONS, remainingShare, reservationUrgency, URGENCY_LABELS, type ReservationUrgency } from './reservation-clock';

type Reservation = { id: string; orderCode: string; expiresAt: string; serverTime: string; status: string; startedAt: string | null };
const query = `query ReservationClock($id: ID!) { order(id: $id) { marketplaceReservations { id orderCode expiresAt serverTime status startedAt } } }`;
const addTimeMutation = `mutation AddReservationTime($id: ID!, $minutes: Int!) { addWarehouseReservationTime(orderId: $id, minutes: $minutes) }`;
const errorText = (error: unknown) => String(error instanceof Error ? error.message : error).replace(/^GraphQL Request Error:\s*/, '').split('\n')[0];
const time = (value: number) => new Intl.DateTimeFormat('es-EC', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

const TONES: Record<ReservationUrgency, { box: string; bar: string; text: string }> = {
    calm: { box: 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40', bar: 'bg-emerald-500', text: 'text-emerald-900 dark:text-emerald-100' },
    soon: { box: 'border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40', bar: 'bg-amber-500', text: 'text-amber-950 dark:text-amber-100' },
    urgent: { box: 'border-destructive bg-destructive/10', bar: 'bg-destructive motion-safe:animate-pulse', text: 'text-destructive' },
    expired: { box: 'border-border bg-muted/40', bar: 'bg-muted-foreground/40', text: 'text-muted-foreground' },
};

/**
 * Contador de la reserva (ECOMM-127). ECOMM-154: tiempo grande, barra de avance, hora de vencimiento y color según la
 * urgencia (con su texto: no depende del color). Con `canAddTime` (Pagos y despacho) suma +10 min, +30 min o +1 h al
 * plazo actual sin correo al comprador.
 */
export function ReservationCountdown({ orderId, canAddTime = false }: { orderId: string; canAddTime?: boolean }) {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const [elapsed, setElapsed] = useState(0);
    const [busy, setBusy] = useState(false);
    const result = useQuery({ queryKey: ['reservation-clock', activeChannel?.id, orderId], queryFn: async () => {
        const data = await api.query<{ order: { marketplaceReservations: Reservation[] } | null }>(query, { id: orderId });
        return { rows: data.order?.marketplaceReservations || [], receivedAt: performance.now() };
    }, enabled: Boolean(orderId && activeChannel?.id), refetchInterval: 15000 });
    useEffect(() => {
        const tick = () => setElapsed(result.data ? performance.now() - result.data.receivedAt : 0);
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, [result.data]);

    async function addTime(minutes: number, label: string) {
        setBusy(true);
        try {
            await api.mutate(addTimeMutation, { id: orderId, minutes });
            await client.invalidateQueries({ queryKey: ['reservation-clock'] });
            showActionToast(`Sumaste ${label.replace('+', '')} al plazo de pago.`, 'success');
        } catch (error) {
            showActionToast(errorText(error), 'error');
        } finally { setBusy(false); }
    }

    if (result.error) return <p role="alert" className="text-sm text-destructive">No se pudo actualizar el estado de la reserva.</p>;
    return <div className="space-y-2" data-reservation-clock>{result.data?.rows.map(row => {
        if (row.status !== 'PENDING') {
            const Icon = row.status === 'PAID' ? CheckCircle2 : XCircle;
            const text = row.status === 'PAID' ? 'Pago confirmado: pares separados y descontados del stock disponible hasta el despacho' : row.status === 'EXPIRED' ? 'Reserva expirada y liberada' : 'Reserva cancelada';
            return <p key={row.id} className="flex items-center gap-2 rounded-md border p-3 text-sm"><Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><strong>{row.orderCode}</strong> · {text}</p>;
        }
        // Reloj del servidor más lo transcurrido desde la respuesta: no depende de la hora del equipo.
        const now = Date.parse(row.serverTime) + elapsed;
        const expires = Date.parse(row.expiresAt);
        const seconds = Math.max(0, Math.ceil((expires - now) / 1000));
        const urgency = reservationUrgency(seconds);
        const tone = TONES[urgency];
        const share = remainingShare(row.startedAt ? Date.parse(row.startedAt) : null, expires, now);
        return <section key={row.id} className={`space-y-3 rounded-lg border-2 p-4 ${tone.box}`} aria-label={`Plazo de pago del pedido ${row.orderCode}`} data-urgency={urgency}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className={`flex min-w-0 items-start gap-3 ${tone.text}`}>
                    {urgency === 'calm' ? <Clock3 className="mt-1 size-6 shrink-0" aria-hidden="true" /> : <AlarmClock className="mt-1 size-6 shrink-0" aria-hidden="true" />}
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide">Tiempo para confirmar el pago · {URGENCY_LABELS[urgency]}</p>
                        <p role="timer" aria-live="off" className="font-mono text-4xl font-bold leading-tight tabular-nums">{seconds ? formatRemaining(seconds) : '0:00'}</p>
                        <p className="text-xs opacity-80">{seconds ? `Vence ${time(expires)}` : 'Pendiente de liberación automática'} · pedido <span className="font-mono">{row.orderCode}</span></p>
                    </div>
                </div>
                {canAddTime && seconds > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Sumar tiempo al plazo">
                    {QUICK_ADD_OPTIONS.map(option => <Button key={option.minutes} type="button" size="sm" variant="outline" className="bg-background" disabled={busy}
                        aria-label={`Sumar ${option.label.replace('+', '')} al plazo`} onClick={() => void addTime(option.minutes, option.label)}>
                        <Plus className="mr-0.5 size-3.5" aria-hidden="true" />{option.label.replace('+', '')}
                    </Button>)}
                </div>}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-background/80" role="progressbar" aria-label="Tiempo restante del plazo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear motion-reduce:transition-none ${tone.bar}`} style={{ width: `${share * 100}%` }} />
            </div>
            {canAddTime && seconds > 0 && <p className="text-xs opacity-80">Los botones suman tiempo al plazo actual sin avisar por correo; el comprador ve el plazo nuevo en su contador.</p>}
        </section>;
    })}</div>;
}
