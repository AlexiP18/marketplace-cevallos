import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@vendure/dashboard';
import { useEffect, useState } from 'react';
import { STATUS_REASON_LIMITS, validateStatusReason } from '../status-reason';

export type StatusAction = 'reject' | 'suspend';

const COPY: Record<StatusAction, { title: string; description: string; label: string; placeholder: string; confirm: string }> = {
    reject: {
        title: 'Rechazar la solicitud',
        description: 'El taller recibe este motivo por correo y lo ve si intenta entrar al panel. Explica qué debe corregir para volver a registrarse.',
        label: 'Motivo del rechazo *',
        placeholder: 'Por ejemplo: el RUC no corresponde a un taller del cantón Cevallos.',
        confirm: 'Rechazar solicitud',
    },
    suspend: {
        title: 'Suspender el taller',
        description: 'El taller deja de vender y se cierran sus sesiones. Recibe este motivo por correo.',
        label: 'Motivo de la suspensión *',
        placeholder: 'Por ejemplo: pedidos sin despachar desde hace más de 15 días.',
        confirm: 'Suspender taller',
    },
};

/**
 * ECOMM-137: modal para escribir el motivo del rechazo o de la suspensión, en lugar de la ventana del navegador. El
 * motivo es obligatorio y el servidor lo vuelve a validar.
 */
export function SellerStatusDialog({ action, businessName, busy, failure, onConfirm, onClose }: {
    action: StatusAction | null;
    businessName: string;
    busy: boolean;
    failure: string;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');
    useEffect(() => { setReason(''); setError(''); }, [action]);
    if (!action) return null;
    const copy = COPY[action];
    const submit = () => {
        const checked = validateStatusReason(reason);
        if ('error' in checked) { setError(checked.error); return; }
        onConfirm(checked.value);
    };
    return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{copy.title}: {businessName}</DialogTitle>
                <DialogDescription>{copy.description}</DialogDescription>
            </DialogHeader>
            <label className="block text-sm font-medium" htmlFor="seller-status-reason">{copy.label}</label>
            <textarea id="seller-status-reason" value={reason} rows={5} maxLength={STATUS_REASON_LIMITS.max} placeholder={copy.placeholder}
                aria-invalid={Boolean(error)} aria-describedby="seller-status-reason-help"
                onChange={event => { setReason(event.target.value); setError(''); }}
                className="w-full rounded-md border bg-background p-2 text-sm" disabled={busy} autoFocus />
            <p id="seller-status-reason-help" className="text-xs text-muted-foreground">{reason.trim().length}/{STATUS_REASON_LIMITS.max} caracteres · mínimo {STATUS_REASON_LIMITS.min}</p>
            {(error || failure) && <p role="alert" className="text-sm text-destructive">{error || failure}</p>}
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancelar</Button>
                <Button type="button" variant="destructive" onClick={submit} disabled={busy}>{busy ? 'Guardando…' : copy.confirm}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
