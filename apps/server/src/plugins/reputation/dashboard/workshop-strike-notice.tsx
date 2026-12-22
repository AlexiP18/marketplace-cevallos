import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, useChannel, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { dateTime } from './reputation-api';
import {
    STRIKE_NOTICE_POLL_MS,
    workshopStrikeAudience,
    workshopStrikeNoticesQuery,
    workshopStrikeSeenKey,
    workshopStrikeStanding,
    workshopStrikeTitle,
    type WorkshopStrike,
    type WorkshopStrikeNotices,
} from './strike-notice-model';

function readSeen(key: string) { try { return window.localStorage.getItem(key); } catch { return null; } }
function writeSeen(key: string, value: string) { try { window.localStorage.setItem(key, value); } catch { /* sin almacenamiento: dura esta carga */ } }

/**
 * ECOMM-247: cuando el GAD Cevallos registra un strike a un taller, todo su personal ve un modal sin recargar, con el
 * motivo, el pedido y cuántos strikes le quedan. Lo registrado con el dashboard cerrado se avisa al volver a entrar.
 * Reputación solo se enlaza a quien administra el taller: el resto del personal no tiene esa página.
 */
export function WorkshopStrikeNoticeProvider({ children }: { children: ReactNode }) {
    const { user, isAuthenticated, channels } = useAuth();
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const [strikes, setStrikes] = useState<WorkshopStrike[]>([]);
    const [standing, setStanding] = useState({ active: 0, max: 0 });
    const [open, setOpen] = useState(false);
    const permissions = (channels ?? []).find(channel => String(channel.id) === String(activeChannel?.id))?.permissions;
    const audience = isAuthenticated && workshopStrikeAudience(permissions, activeChannel?.code);
    const canReview = Boolean(permissions?.some(permission => permission === 'UpdateSeller'));
    const userId = user?.id && audience ? String(user.id) : '';
    const channelId = activeChannel?.id && audience ? String(activeChannel.id) : '';

    useEffect(() => {
        if (!userId || !channelId) return;
        const key = workshopStrikeSeenKey(userId, channelId);
        let cancelled = false;
        // Respaldo sin almacenamiento: evita repetir el mismo aviso en cada consulta de esta carga.
        let lastSeen = readSeen(key);
        const check = async (initial: boolean) => {
            if (document.hidden && !initial) return;
            const result = await (api.query(workshopStrikeNoticesQuery, { afterId: lastSeen ?? undefined }) as Promise<{ workshopStrikeNotices: WorkshopStrikeNotices }>).then(data => data.workshopStrikeNotices).catch(() => null);
            if (cancelled || !result) return;
            if (result.latestId && result.latestId !== lastSeen) { lastSeen = result.latestId; writeSeen(key, lastSeen); }
            if (!result.strikes.length) return;
            void client.invalidateQueries({ queryKey: ['reputation-strikes'] });
            void client.invalidateQueries({ queryKey: ['my-workshop-reputation'] });
            setStrikes(result.strikes);
            setStanding({ active: result.active, max: result.max });
            setOpen(true);
        };
        void check(true);
        const timer = window.setInterval(() => void check(false), STRIKE_NOTICE_POLL_MS);
        return () => { cancelled = true; window.clearInterval(timer); setOpen(false); };
    }, [userId, channelId, client]);

    return <>
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-lg" data-workshop-strike-notice>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><ShieldAlert className="size-5 shrink-0 text-destructive" aria-hidden="true" />{workshopStrikeTitle(strikes.length)}</DialogTitle>
                    <DialogDescription>El GAD Cevallos lo registró. Si no estás de acuerdo, acércate al GAD Cevallos para aclararlo.</DialogDescription>
                </DialogHeader>
                <ul className="max-h-[45vh] space-y-2 overflow-y-auto">
                    {strikes.map(strike => <li key={strike.id} className="space-y-1 rounded-md border p-3 text-sm">
                        <p className="font-medium">{strike.categoryLabel}</p>
                        {strike.orderCode && <p>Pedido <span className="font-mono">{strike.orderCode}</span></p>}
                        <p className="whitespace-pre-line text-muted-foreground wrap-anywhere">{strike.reason}</p>
                        <p className="text-xs text-muted-foreground">{dateTime(strike.createdAt)}</p>
                    </li>)}
                </ul>
                <p className="text-sm font-medium" data-workshop-strike-standing>{workshopStrikeStanding(standing.active, standing.max)}</p>
                <DialogFooter className="gap-2">
                    <Button type="button" variant={canReview ? 'outline' : 'default'} onClick={() => setOpen(false)}>Entendido</Button>
                    {canReview && <Button render={<Link to="/reputation" onClick={() => setOpen(false)} />}>Ver en Reputación</Button>}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
