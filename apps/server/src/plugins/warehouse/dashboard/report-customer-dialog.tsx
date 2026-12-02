import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useQuery } from '@vendure/dashboard';
import { ShieldAlert } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';

/** Pedido cuyo comprobante se acaba de rechazar con «Rechazar y liberar reserva». */
export type RejectedPayment = { code: string; customer: string; reason: string };

const categoriesQuery = `query ReportCategories { reputationCategories(target: CUSTOMER) { code label } }`;
const reportMutation = `mutation ReportCustomer($input: ReportCustomerInput!) { reportCustomerFromPayment(input: $input) { id customerActiveStrikes customerSuspended } }`;
const MIN = 10, MAX = 1000;
const field = 'mt-1 block w-full rounded-md border bg-background px-2 text-sm';

/**
 * ECOMM-173: después de «Rechazar y liberar reserva», el taller decide si reporta al cliente ante el GAD Cevallos. Al
 * reportar se registra un strike (con 3 la cuenta se bloquea) y se abre un caso con el comprobante como evidencia. El
 * GAD Cevallos tiene la decisión final: mantener el strike, suspender la cuenta o anularlo. El cliente puede reclamar.
 */
export function ReportCustomerDialog({ payment, onClose }: { payment: RejectedPayment | null; onClose: () => void }) {
    const id = useId();
    const [category, setCategory] = useState('COMPROBANTE_FALSO');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const categories = useQuery({
        queryKey: ['report-categories'],
        queryFn: async () => ((await api.query(categoriesQuery)) as { reputationCategories: Array<{ code: string; label: string }> }).reputationCategories,
        enabled: !!payment,
        staleTime: Infinity,
    });
    useEffect(() => {
        if (!payment) return;
        setCategory('COMPROBANTE_FALSO');
        setReason(`Comprobante rechazado: ${payment.reason}`);
        setError('');
    }, [payment]);
    async function report() {
        const text = reason.trim();
        if (text.length < MIN) { setError(`Describe qué pasó con el pago (al menos ${MIN} caracteres).`); return; }
        if (!payment) return;
        setBusy(true);
        try {
            const result = await api.mutate(reportMutation, { input: { orderCode: payment.code, category, reason: text } }) as { reportCustomerFromPayment: { customerActiveStrikes: number } };
            const strikes = result.reportCustomerFromPayment.customerActiveStrikes;
            showActionToast(strikes >= 3
                ? `Reporte enviado. ${payment.customer} llegó a 3 strikes y su cuenta quedó bloqueada; el GAD Cevallos revisará el caso.`
                : `Reporte enviado al GAD Cevallos con el comprobante como evidencia. ${payment.customer} tiene ${strikes} de 3 strikes.`, 'success');
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '').split('\n')[0] : 'No se pudo enviar el reporte.');
        } finally { setBusy(false); }
    }
    return <Dialog open={!!payment} onOpenChange={next => { if (!next && !busy) onClose(); }}>
        <DialogContent className="sm:max-w-lg" data-report-customer={payment?.code}>
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><ShieldAlert className="size-5 text-destructive" aria-hidden="true" />¿Reportar a {payment?.customer || 'este cliente'}?</DialogTitle>
                <DialogDescription>
                    Rechazaste el comprobante del pedido <span className="font-mono">{payment?.code}</span>. Si crees que el cliente actuó de mala fe, repórtalo:
                    se le registra un strike (con 3, de tu taller o de otros, su cuenta se bloquea; tu taller suma uno vigente como máximo) y el GAD Cevallos revisa el caso con el comprobante como
                    evidencia. El GAD Cevallos decide si mantiene el strike, suspende la cuenta o lo anula. El cliente puede presentar un reclamo.
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
                <label className="block text-sm font-medium" htmlFor={`${id}-category`}>Motivo *
                    <select id={`${id}-category`} className={`${field} h-9`} value={category} disabled={busy} onChange={event => setCategory(event.target.value)}>
                        {(categories.data ?? [{ code: 'COMPROBANTE_FALSO', label: 'Comprobante de pago falso o adulterado' }]).map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
                    </select>
                </label>
                <label className="block text-sm font-medium" htmlFor={`${id}-reason`}>Qué pasó *</label>
                <textarea id={`${id}-reason`} rows={4} className={`${field} p-2`} value={reason} maxLength={MAX} disabled={busy} aria-invalid={Boolean(error) || undefined}
                    aria-describedby={`${id}-help`} onChange={event => { setReason(event.target.value); setError(''); }} />
                <p id={`${id}-help`} className="text-xs text-muted-foreground">El cliente ve este motivo en su cuenta. {reason.trim().length}/{MAX} caracteres · mínimo {MIN}.</p>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={onClose}>No reportar</Button>
                <Button type="button" variant="destructive" disabled={busy} onClick={() => void report()}>{busy ? 'Enviando…' : 'Reportar y registrar strike'}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
