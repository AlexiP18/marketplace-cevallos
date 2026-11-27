import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, useChannel } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ClipboardCheck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

const countQuery = `query WarehousePendingProofCount { warehousePendingProofCount }`;
/** Una vez por sesión del navegador, por usuario y almacén: no vuelve a aparecer al cambiar de página. */
export const noticeKey = (userId: string, channelId: string) => `calzarte:pending-review-notice:${userId}:${channelId}`;

/**
 * ECOMM-141: al iniciar sesión (o elegir su almacén), si hay comprobantes de pago por revisar, el administrador o el
 * despachador ve un modal que lo lleva a Pagos y despacho. Sin permiso de despacho la consulta falla y no se muestra.
 */
export function PendingReviewNotice({ children }: { children: ReactNode }) {
    const { user, isAuthenticated } = useAuth();
    const { activeChannel } = useChannel();
    const [count, setCount] = useState(0);
    const [open, setOpen] = useState(false);
    const userId = user?.id ? String(user.id) : '';
    const channelId = activeChannel?.id ? String(activeChannel.id) : '';
    useEffect(() => {
        if (!isAuthenticated || !userId || !channelId) return;
        const key = noticeKey(userId, channelId);
        try { if (sessionStorage.getItem(key)) return; } catch { /* sin almacenamiento: se muestra una vez por carga */ }
        let cancelled = false;
        void (api.query(countQuery) as Promise<{ warehousePendingProofCount: number }>).then(result => {
            if (cancelled) return;
            const pending = result.warehousePendingProofCount;
            try { sessionStorage.setItem(key, '1'); } catch { /* la preferencia dura esta visita */ }
            if (pending > 0) { setCount(pending); setOpen(true); }
        }).catch(() => {});
        return () => { cancelled = true; };
    }, [isAuthenticated, userId, channelId]);
    return <>
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent data-pending-review-notice>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><ClipboardCheck className="size-5 text-amber-600" aria-hidden="true" />{count === 1 ? 'Tienes 1 pago por revisar' : `Tienes ${count} pagos por revisar`}</DialogTitle>
                    <DialogDescription>
                        {count === 1 ? 'Un cliente envió el comprobante de su pedido.' : `${count} clientes enviaron el comprobante de su pedido.`} Revísalos antes de que venza la
                        reserva: al aprobar el pago, el pedido pasa a Despacho; si lo rechazas, se liberan los pares.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>Más tarde</Button>
                    <Button render={<Link to="/warehouse/dispatch" onClick={() => setOpen(false)} />}>Revisar ahora</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
