import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { BellRing, Store } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { routeParams } from '../../shared/dashboard/routes';
import { isSuperadmin } from './superadmin-scope';

export type PendingRegistration = { id: string; createdAt: string; businessName: string; adminFirstName: string; adminLastName: string };

/** Las solicitudes más recientes primero; el total cuenta todas las pendientes. */
const pendingQuery = `query PendingSellerRegistrations {
    sellerProfiles(options: { take: 20, filter: { status: { eq: "PENDING_APPROVAL" } }, sort: { createdAt: DESC } }) {
        items { id createdAt businessName adminFirstName adminLastName }
        totalItems
    }
}`;
const loginQuery = `query PendingRegistrationsLogin { activeAdministrator { id user { id lastLogin } } }`;
/** Cada cuánto se consulta si llegó una solicitud nueva, como los avisos de pedidos (ECOMM-144). */
export const REGISTRATION_POLL_MS = 15_000;
export const registrationKey = (userId: string) => `calzarte:seller-registrations:${userId}`;
export const registrationEntryKey = (userId: string) => `${registrationKey(userId)}:entrada`;

/**
 * Qué mostrar tras una consulta. Al entrar, todas las pendientes, una vez por inicio de sesión. Después, solo las
 * solicitudes con un id mayor que el último visto (una solicitud nueva).
 */
export function registrationsToShow(input: { initial: boolean; items: PendingRegistration[]; total: number; lastSeen: string | null; entryShown: boolean }) {
    if (input.initial) return !input.entryShown && input.total > 0 ? input.items : [];
    return input.items.filter(item => !input.lastSeen || Number(item.id) > Number(input.lastSeen));
}

function readSeen(key: string) { try { return sessionStorage.getItem(key); } catch { return null; } }
function writeSeen(key: string, value: string) { try { sessionStorage.setItem(key, value); } catch { /* sin almacenamiento: dura esta carga */ } }

/**
 * ECOMM-183: aviso al superadministrador de las solicitudes de registro de talleres que esperan aprobación. Igual que
 * los avisos de pedidos del almacén: al entrar, si hay pendientes, una vez por inicio de sesión; con el dashboard
 * abierto, cada 15 s, si llega una solicitud nueva desde la tienda. También actualiza la tabla de Vendedores.
 */
export function PendingRegistrationsNotice({ children }: { children: ReactNode }) {
    const { user, channels, isAuthenticated } = useAuth();
    const client = useQueryClient();
    const [shown, setShown] = useState<PendingRegistration[]>([]);
    const [total, setTotal] = useState(0);
    const [open, setOpen] = useState(false);
    const [arrived, setArrived] = useState(false);
    const userId = user?.id ? String(user.id) : '';
    const superadmin = isSuperadmin(channels);

    useEffect(() => {
        if (!isAuthenticated || !userId || !superadmin) return;
        const key = registrationKey(userId);
        let cancelled = false;
        let lastSeen = readSeen(key);
        const check = async (initial: boolean) => {
            if (document.hidden && !initial) return;
            const [list, login] = await Promise.all([
                (api.query(pendingQuery) as Promise<{ sellerProfiles: { items: PendingRegistration[]; totalItems: number } }>).then(result => result.sellerProfiles).catch(() => null),
                initial ? (api.query(loginQuery) as Promise<{ activeAdministrator: { user: { lastLogin: string | null } } | null }>).then(result => result.activeAdministrator?.user.lastLogin ?? null).catch(() => null) : Promise.resolve(null),
            ]);
            if (cancelled || !list) return;
            const entry = registrationEntryKey(userId);
            const loginStamp = login ?? 'sin-fecha';
            const show = registrationsToShow({ initial, items: list.items, total: list.totalItems, lastSeen, entryShown: readSeen(entry) === loginStamp });
            if (initial) writeSeen(entry, loginStamp);
            const newest = list.items.reduce((max, item) => Math.max(max, Number(item.id)), Number(lastSeen || 0));
            if (!initial && show.length) void client.invalidateQueries({ queryKey: ['PaginatedListDataTable'] });
            if (show.length) {
                setShown(show);
                setTotal(list.totalItems);
                setArrived(!initial);
                setOpen(true);
            }
            if (newest > Number(lastSeen || 0) || lastSeen === null) {
                lastSeen = String(newest);
                writeSeen(key, lastSeen);
            }
        };
        void check(true);
        const timer = window.setInterval(() => void check(false), REGISTRATION_POLL_MS);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [isAuthenticated, userId, superadmin, client]);

    const title = arrived ? (shown.length === 1 ? 'Nueva solicitud de registro' : `${shown.length} solicitudes de registro nuevas`)
        : total === 1 ? 'Hay 1 solicitud de registro por aprobar' : `Hay ${total} solicitudes de registro por aprobar`;
    const pendingTotal = total === 1 ? 'Hay 1 solicitud pendiente.' : `Hay ${total} solicitudes pendientes.`;
    return <>
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent data-pending-registrations-notice>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><BellRing className="size-5 text-amber-600" aria-hidden="true" />{title}</DialogTitle>
                    <DialogDescription>Estos talleres se registraron desde la tienda. Revisa sus datos y documentos para aprobarlos o rechazarlos.{arrived ? ` ${pendingTotal}` : ''}{total > shown.length && !arrived ? ` Se muestran las ${shown.length} más recientes.` : ''}</DialogDescription>
                </DialogHeader>
                <ul className="max-h-72 space-y-2 overflow-y-auto" data-pending-registrations>
                    {shown.map(item => <li key={item.id} className="flex gap-3 rounded-md border p-3 text-sm">
                        <Store className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <p className="font-medium [overflow-wrap:anywhere]">{item.businessName}</p>
                            <p className="text-muted-foreground">{item.adminFirstName} {item.adminLastName} · {new Date(item.createdAt).toLocaleString('es-EC')}</p>
                            <Link className="text-primary underline" to="/seller-profiles/$id" params={routeParams({ id: String(item.id) })} onClick={() => setOpen(false)}>Revisar solicitud</Link>
                        </div>
                    </li>)}
                </ul>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>Más tarde</Button>
                    <Button render={<Link to="/seller-profiles" onClick={() => setOpen(false)} />}>Ir a Vendedores</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
