import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, usePermissions, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { Gavel, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import {
    loginStampQuery,
    reputationNoticesQuery,
    STRIKE_NOTICE_POLL_MS,
    strikeEntryKey,
    strikeNoticeDecision,
    strikeSeenKey,
    type ReputationNotices,
    type StrikeNotice,
} from './strike-notice-model';

function readKey(storage: () => Storage, key: string) { try { return storage().getItem(key); } catch { return null; } }
function writeKey(storage: () => Storage, key: string, value: string) { try { storage().setItem(key, value); } catch { /* sin almacenamiento: dura esta carga */ } }
const local = () => window.localStorage;
const session = () => window.sessionStorage;
const when = (value: string) => new Date(value).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Revisión del 2026-12-04: cuando un taller (administrador, almacenista o vendedor) registra un strike a un cliente, el
 * GAD Cevallos (superadministrador) ve un modal sin recargar: cliente, taller, pedido y motivo, con acceso a Reputación
 * para revisar el caso. Al entrar al dashboard también recuerda los casos abiertos, una vez por inicio de sesión.
 */
export function StrikeNoticeProvider({ children }: { children: ReactNode }) {
    const { user, isAuthenticated } = useAuth();
    const { hasPermissions } = usePermissions();
    const superadmin = isAuthenticated && hasPermissions(['SuperAdmin']);
    const client = useQueryClient();
    const [strikes, setStrikes] = useState<StrikeNotice[]>([]);
    const [openCases, setOpenCases] = useState(0);
    const [open, setOpen] = useState(false);
    const userId = user?.id ? String(user.id) : '';

    useEffect(() => {
        if (!superadmin || !userId) return;
        let cancelled = false;
        const check = async (initial: boolean) => {
            if (document.hidden && !initial) return;
            const seen = readKey(local, strikeSeenKey(userId));
            const [result, login] = await Promise.all([
                (api.query(reputationNoticesQuery, { afterId: seen ?? undefined }) as Promise<{ reputationNotices: ReputationNotices }>).then(data => data.reputationNotices).catch(() => null),
                initial ? (api.query(loginStampQuery) as Promise<{ activeAdministrator: { user: { lastLogin: string | null } } | null }>).then(data => data.activeAdministrator?.user.lastLogin ?? 'sin-fecha').catch(() => 'sin-fecha') : Promise.resolve(null),
            ]);
            if (cancelled || !result) return;
            const entry = initial && readKey(session, strikeEntryKey(userId)) !== login;
            if (initial && login) writeKey(session, strikeEntryKey(userId), login);
            const decision = strikeNoticeDecision(result, seen, entry);
            if (decision.seen) writeKey(local, strikeSeenKey(userId), decision.seen);
            // Lo nuevo actualiza Reputación si está abierta.
            if (decision.fresh.length) for (const key of ['reputation-cases', 'reputation-strikes', 'customer-reputations']) void client.invalidateQueries({ queryKey: [key] });
            if (decision.open) { setStrikes(decision.fresh); setOpenCases(result.openCases); setOpen(true); }
        };
        void check(true);
        const timer = window.setInterval(() => void check(false), STRIKE_NOTICE_POLL_MS);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [superadmin, userId, client]);

    const title = strikes.length === 1 ? 'Nuevo strike a un cliente' : strikes.length > 1 ? `${strikes.length} strikes nuevos a clientes` : `${openCases === 1 ? 'Hay 1 caso' : `Hay ${openCases} casos`} de reputación por decidir`;
    return <>
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-lg" data-strike-notice>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><ShieldAlert className="size-5 text-destructive" aria-hidden="true" />{title}</DialogTitle>
                    <DialogDescription>
                        {strikes.length ? 'Un taller registró un strike a un cliente. El cliente ya recibió el aviso y puede apelarlo; revisa el caso en Reputación.' : 'Revisa los reportes y reclamos pendientes en Reputación.'}
                    </DialogDescription>
                </DialogHeader>
                {strikes.length > 0 && <ul className="max-h-[50vh] space-y-2 overflow-y-auto" data-strike-notice-list>
                    {strikes.map(strike => <li key={strike.id} className="space-y-1 rounded-md border p-3 text-sm">
                        <p className="font-medium">{strike.customerName || 'Cliente'} <span className="font-normal text-muted-foreground">· {strike.workshopName}</span></p>
                        <p>{strike.categoryLabel}{strike.orderCode ? <> · pedido <span className="font-mono">{strike.orderCode}</span></> : null}</p>
                        <p className="line-clamp-3 whitespace-pre-line text-muted-foreground">{strike.reason}</p>
                        <p className="text-xs text-muted-foreground">{when(strike.createdAt)}</p>
                    </li>)}
                </ul>}
                {openCases > 0 && <p className="flex items-center gap-2 text-sm" data-strike-notice-cases><Gavel className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{openCases === 1 ? '1 caso abierto' : `${openCases} casos abiertos`} esperan tu decisión.</p>}
                <DialogFooter className="gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cerrar</Button>
                    <Button render={<Link to="/reputation" onClick={() => setOpen(false)} />}>Revisar en Reputación</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
