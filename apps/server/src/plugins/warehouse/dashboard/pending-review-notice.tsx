import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, useChannel, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { wasHandled } from './handled-orders';
import { pendingWorkQuery, workItems, type PendingWork } from './pending-work';
import { BellRing, ClipboardCheck, CreditCard, ScanLine, ShoppingBag, Truck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

type Notice = { id: string; createdAt: string; kind: 'NEW_ORDER' | 'PAYMENT_PROOF' | 'PAYMENT_CONFIRMED' | string; title: string; body: string; orderId: string | null };

const noticesQuery = `query WarehouseOrderNotices($afterId: ID) { warehouseOrderNotices(afterId: $afterId) { id createdAt kind title body orderId } }`;
const countQuery = `query WarehousePendingProofCount { warehousePendingProofCount }`;
/** ECOMM-163: fecha del último inicio de sesión; cambia en cada inicio y marca una entrada nueva al dashboard. */
const loginQuery = `query WarehouseNoticeLogin { activeAdministrator { id user { id lastLogin } } }`;
/** Cada cuánto se consulta si llegó algo nuevo mientras el dashboard está abierto. */
export const NOTICE_POLL_MS = 15_000;
/** Último aviso ya mostrado, por usuario y almacén, durante la sesión del navegador. */
export const noticeKey = (userId: string, channelId: string) => `calzarte:order-notices:${userId}:${channelId}`;
/** ECOMM-163: inicio de sesión para el que ya se mostró el modal de entrada (por usuario y almacén). */
export const entryKey = (userId: string, channelId: string) => `${noticeKey(userId, channelId)}:entrada`;
const ICONS: Record<string, typeof ShoppingBag> = { NEW_ORDER: ShoppingBag, PAYMENT_PROOF: ClipboardCheck, PAYMENT_CONFIRMED: CreditCard };
const WORK_ICONS = { review: ClipboardCheck, pick: ScanLine, dispatch: Truck } as const;
/** ECOMM-148: piden una acción del almacén y abren el modal. */
export const MODAL_KINDS = ['NEW_ORDER', 'PAYMENT_PROOF'];

/**
 * ECOMM-178: avisos que abren el modal mientras el dashboard está abierto. Además de los que piden una acción, «Pago
 * confirmado» cuando no lo aprobó esta pestaña: con PayPal el pago se confirma al instante y la compra nueva ya no
 * llega a avisarse (el pedido dejó de esperar el pago), así que este es el único aviso de la compra.
 */
export function opensModal(item: { kind: string; orderId: string | null }, handled: (orderId: string | null) => boolean) {
    return MODAL_KINDS.includes(item.kind) || (item.kind === 'PAYMENT_CONFIRMED' && !handled(item.orderId));
}

/** Código del canal principal de Vendure (`DEFAULT_CHANNEL_CODE`). */
const DEFAULT_CHANNEL_CODE = '__default_channel__';

/**
 * ECOMM-195: el modal de pedidos es para quien trabaja en un almacén: no para el superadministrador ni en el canal
 * principal. Sin los permisos del canal todavía cargados, no se decide (false).
 */
export function warehouseNoticeAudience(permissions: readonly string[] | undefined, channelCode: string | undefined) {
    if (!permissions || !channelCode) return false;
    return channelCode !== DEFAULT_CHANNEL_CODE && !permissions.includes('SuperAdmin');
}

function readSeen(key: string) { try { return sessionStorage.getItem(key); } catch { return null; } }
function writeSeen(key: string, value: string) { try { sessionStorage.setItem(key, value); } catch { /* sin almacenamiento: dura esta carga */ } }

/**
 * ECOMM-144: avisos de pedidos en vivo. Al entrar, si hay avisos sin leer de compras activas o comprobantes por revisar,
 * se muestra un modal, una vez por inicio de sesión (ECOMM-163). Con el dashboard abierto, cada 15 s se consultan los avisos nuevos (compra, comprobante, pago) y,
 * si llega alguno, se abre el modal y se actualizan Pagos y despacho y Notificaciones sin recargar.
 *
 * Antes (ECOMM-141) se marcaba como mostrado aunque no hubiera nada por revisar y ya no volvía a aparecer en la sesión.
 */
export function PendingReviewNotice({ children }: { children: ReactNode }) {
    const { user, isAuthenticated, channels } = useAuth();
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const [notices, setNotices] = useState<Notice[]>([]);
    const [pending, setPending] = useState(0);
    const [work, setWork] = useState<PendingWork | null>(null);
    const [open, setOpen] = useState(false);
    // ECOMM-195: el modal es del almacén. Se espera a que carguen los permisos del canal activo: antes se consultaba sin
    // ellos y, en el canal principal, el superadministrador veía los pedidos pendientes de todos los talleres.
    const permissions = (channels ?? []).find(channel => String(channel.id) === String(activeChannel?.id))?.permissions;
    const warehouse = warehouseNoticeAudience(permissions, activeChannel?.code);
    const userId = user?.id && warehouse ? String(user.id) : '';
    const channelId = activeChannel?.id && warehouse ? String(activeChannel.id) : '';

    useEffect(() => {
        if (!isAuthenticated || !userId || !channelId) return;
        const key = noticeKey(userId, channelId);
        let cancelled = false;
        let lastSeen = readSeen(key);
        const check = async (initial: boolean) => {
            if (document.hidden && !initial) return;
            // ECOMM-163: al entrar se leen todos los avisos activos sin leer, no solo los posteriores al último visto.
            const [list, count, login, pendingWork] = await Promise.all([
                (api.query(noticesQuery, { afterId: initial ? undefined : lastSeen || undefined }) as Promise<{ warehouseOrderNotices: Notice[] }>).then(result => result.warehouseOrderNotices).catch(() => null),
                (api.query(countQuery) as Promise<{ warehousePendingProofCount: number }>).then(result => result.warehousePendingProofCount).catch(() => null),
                initial ? (api.query(loginQuery) as Promise<{ activeAdministrator: { user: { lastLogin: string | null } } | null }>).then(result => result.activeAdministrator?.user.lastLogin ?? null).catch(() => null) : Promise.resolve(null),
                // ECOMM-158: al entrar, lo que queda por hacer según los pedidos (no solo los avisos sin leer).
                initial ? (api.query(pendingWorkQuery) as Promise<{ warehousePendingWork: PendingWork }>).then(result => result.warehousePendingWork).catch(() => null) : Promise.resolve(null),
            ]);
            if (cancelled || list === null) return;
            const fresh = list.filter(item => !lastSeen || Number(item.id) > Number(lastSeen));
            const newest = list.reduce((max, item) => Math.max(max, Number(item.id)), Number(lastSeen || 0));
            if (fresh.length) {
                // Lo nuevo actualiza las páginas abiertas (Pagos y despacho, Notificaciones) y la campana.
                void client.invalidateQueries({ queryKey: ['warehouse-dispatch'] });
                void client.invalidateQueries({ queryKey: ['shipping-notifications'] });
            }
            // ECOMM-148: un pago que el usuario acaba de aprobar en esta pestaña ya se avisó con el mensaje de la acción.
            const forModal = fresh.filter(item => opensModal(item, wasHandled));
            // ECOMM-163: el modal de entrada se muestra una vez por inicio de sesión (antes, una vez por pestaña del navegador:
            // al cerrar sesión y volver a entrar en la misma pestaña ya no aparecía).
            const entry = entryKey(userId, channelId);
            const loginStamp = login ?? 'sin-fecha';
            const active = list.filter(item => MODAL_KINDS.includes(item.kind));
            const showOnEntry = initial && readSeen(entry) !== loginStamp && ((count ?? 0) > 0 || active.length > 0 || workItems(pendingWork).length > 0);
            if (initial) writeSeen(entry, loginStamp);
            if (showOnEntry || (forModal.length && !initial)) {
                setNotices(showOnEntry ? active : forModal);
                setPending(count ?? 0);
                setWork(showOnEntry ? pendingWork : null);
                setOpen(true);
            }
            if (newest > Number(lastSeen || 0) || lastSeen === null) {
                lastSeen = String(newest);
                writeSeen(key, lastSeen);
            }
        };
        void check(true);
        const timer = window.setInterval(() => void check(false), NOTICE_POLL_MS);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [isAuthenticated, userId, channelId, client]);

    const proofs = notices.filter(item => item.kind === 'PAYMENT_PROOF').length;
    const tasks = workItems(work);
    const onlyPaid = notices.length > 0 && notices.every(item => item.kind === 'PAYMENT_CONFIRMED');
    const title = notices.length === 1 ? notices[0].title
        : notices.length > 1 ? `${notices.length} avisos nuevos de pedidos`
            : tasks.length > 1 || (tasks.length === 1 && tasks[0].id !== 'review') ? 'Tienes pedidos pendientes en tu almacén'
                : pending === 1 ? 'Tienes 1 pago por revisar' : `Tienes ${pending} pagos por revisar`;
    return <>
        {children}
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent data-pending-review-notice>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><BellRing className="size-5 text-amber-600" aria-hidden="true" />{title}</DialogTitle>
                    <DialogDescription>
                        {/* ECOMM-158: al entrar, solo la lista de pendientes; con avisos nuevos, el texto de siempre. */}
                        {tasks.length > 0 && !notices.length ? 'Te recordamos lo que queda por hacer en tu almacén: revisar pagos, alistar los pares y despacharlos.'
                            : <>{pending > 0 ? `${pending === 1 ? 'Hay 1 comprobante' : `Hay ${pending} comprobantes`} por revisar antes de que venza la reserva. ` : ''}
                                {proofs || pending ? 'Al aprobar el pago, el pedido pasa a Despacho. Si lo rechazas, puedes retener la reserva para que el comprador envíe otro comprobante o liberar los pares.'
                                    : onlyPaid ? 'El pago ya está confirmado: alista los pares en Bodega › Alistamiento y despáchalos desde Pagos y despacho.' : 'Revísalo en Pagos y despacho.'}</>}
                    </DialogDescription>
                </DialogHeader>
                {tasks.length > 0 && <ul className="space-y-2" data-pending-work>
                    {tasks.map(task => {
                        const Icon = WORK_ICONS[task.id];
                        return <li key={task.id} className="flex gap-3 rounded-md border p-3 text-sm" data-pending-work-item={task.id}>
                            <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{task.title}</p>
                                <p className="text-muted-foreground">{task.body}</p>
                                <Link className="text-primary underline" to={task.to} search={task.search as never} onClick={() => setOpen(false)}>{task.id === 'pick' ? 'Ir a Alistamiento' : task.id === 'dispatch' ? 'Ir a Despacho' : 'Revisar pagos'}</Link>
                            </div>
                        </li>;
                    })}
                </ul>}
                {notices.length > 0 && <ul className="max-h-72 space-y-2 overflow-y-auto" data-order-notices>
                    {notices.map(item => {
                        const Icon = ICONS[item.kind] ?? BellRing;
                        return <li key={item.id} className="flex gap-3 rounded-md border p-3 text-sm">
                            <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                                <p className="font-medium">{item.title}</p>
                                <p className="text-muted-foreground">{item.body}</p>
                                {item.orderId && <Link className="text-primary underline" to="/warehouse/dispatch" search={{ pedido: item.orderId } as never} onClick={() => setOpen(false)}>Ver pedido</Link>}
                            </div>
                        </li>;
                    })}
                </ul>}
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>Más tarde</Button>
                    <Button render={<Link to="/warehouse/dispatch" onClick={() => setOpen(false)} />}>Ir a Pagos y despacho</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
