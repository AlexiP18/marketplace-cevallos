import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardAlertDefinition, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { showActionToast, useActionToast } from '../../shared/dashboard/action-toast';

type Notification = { id: string; createdAt: string; kind: string; title: string; body: string; communityShipmentId: string | null; orderId: string | null; readAt: string | null };
/** ECOMM-144: los avisos de pedidos se consultan cada 15 s, también la campana. */
const LIVE_MS = 15_000;
const KIND_LABELS: Record<string, string> = { NEW_ORDER: 'Compra nueva', PAYMENT_PROOF: 'Comprobante', PAYMENT_CONFIRMED: 'Pago confirmado', COMMUNITY_SHIPMENT: 'Envío comunitario', COMMUNITY_MESSAGE: 'Mensaje', COMMUNITY_STATUS: 'Envío comunitario' };
type Participant = { channelId: string; workshop: string; weightKg: number; share: number; handedOver: boolean; orderState?: OrderState | null };
type OrderState = 'AWAITING_PAYMENT' | 'PAID' | 'SHIPPED' | 'CANCELLED';
type Message = { id: string; createdAt: string; channelId: string; author: string; body: string };
type Shipment = {
    id: string; createdAt: string; orderCode: string; consolidatorChannelId: string; isConsolidator: boolean; carrierName: string; carrierPhone: string; trackingUrl: string;
    destination: string; totalWeightKg: number; cost: number; status: 'PENDING' | 'SHIPPED' | 'CANCELLED'; trackingCode: string;
    participants: Participant[]; messages?: Message[] | null; ownOrderId?: string | null;
};

const shipmentFields = 'id createdAt orderCode consolidatorChannelId isConsolidator carrierName carrierPhone trackingUrl destination totalWeightKg cost status trackingCode participants { channelId workshop weightKg share handedOver }';
const listQuery = `query ShippingNotifications { shippingNotifications { id createdAt kind title body communityShipmentId orderId readAt } communityShipments { ${shipmentFields} } activeChannel { id } }`;
// ECOMM-193: el detalle trae el estado del pedido de cada taller y el pedido del almacén activo.
const detailQuery = `query CommunityShipment($id: ID!) { communityShipment(id: $id) { ${shipmentFields} participants { channelId orderState } ownOrderId messages { id createdAt channelId author body } } }`;
const unreadQuery = `query UnreadShippingNotifications { unreadShippingNotifications }`;
const markRead = `mutation MarkShippingNotificationsRead($ids: [ID!]) { markShippingNotificationsRead(ids: $ids) }`;
const sendMessage = `mutation SendCommunityShipmentMessage($id: ID!, $body: String!) { sendCommunityShipmentMessage(id: $id, body: $body) { id } }`;

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const when = (value: string) => new Date(value).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const STATUS: Record<Shipment['status'], string> = { PENDING: 'Por despachar', SHIPPED: 'Despachado', CANCELLED: 'Cancelado' };
const ORDER_STATE: Record<OrderState, string> = { AWAITING_PAYMENT: 'Pago pendiente', PAID: 'Pago confirmado', SHIPPED: 'Despachado', CANCELLED: 'Cancelado' };
/** ECOMM-193: peso legible, sin decimales de más por la suma de pares. */
const kilograms = (value: number) => `${Math.round(value * 100) / 100} kg`;

/** ECOMM-193: entrega de cada taller: el turno no se entrega a sí mismo y un pedido cancelado ya no entrega. */
function handoverText(item: Participant, consolidates: boolean) {
    if (consolidates) return item.weightKg > 0 ? (item.handedOver ? 'Listo para el envío' : 'Por marcar como listo') : '—';
    if (item.orderState === 'CANCELLED') return 'No aplica';
    return item.handedOver ? 'Sí' : 'Todavía no';
}

/**
 * Detalle de un envío comunitario: talleres, entrega de pares al que consolida, guía y mensajes (ECOMM-118). ECOMM-190:
 * la entrega al turno y el despacho se registran en «Pagos y despacho», con la factura y las guías.
 */
function ShipmentDetail({ id, myChannelId }: { id: string; myChannelId: string }) {
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['community-shipment', id], queryFn: () => api.query(detailQuery, { id }) as Promise<{ communityShipment: Shipment }> });
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    useActionToast(failure, setFailure, 'error');
    if (isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="text-sm text-destructive">{reason(error, 'No se pudo cargar el envío.')}</p>;
    const shipment = data.communityShipment;
    const pending = shipment.status === 'PENDING';

    async function run(action: () => Promise<unknown>, after?: () => void) {
        setBusy(true); setFailure('');
        try {
            await action();
            after?.();
            await client.invalidateQueries({ queryKey: ['community-shipment', id] });
            await client.invalidateQueries({ queryKey: ['shipping-notifications'] });
        } catch (cause) { setFailure(reason(cause, 'No se pudo guardar.')); } finally { setBusy(false); }
    }

    return <div className="space-y-4">
        <dl className="grid gap-2 text-sm @md:grid-cols-2">
            <div><dt className="text-muted-foreground">Transportista</dt><dd className="font-medium">{shipment.carrierName}{shipment.carrierPhone ? ` · ${shipment.carrierPhone}` : ''}</dd></div>
            <div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{shipment.destination || '—'}</dd></div>
            <div><dt className="text-muted-foreground">Peso y costo total</dt><dd className="font-medium">{kilograms(shipment.totalWeightKg)} · {money(shipment.cost)}</dd></div>
            <div><dt className="text-muted-foreground">Estado</dt><dd className="font-medium">{STATUS[shipment.status]}{shipment.trackingCode ? ` · guía ${shipment.trackingCode}` : ''}</dd></div>
        </dl>
        <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Taller</th><th>Peso</th><th>Su parte</th><th>Pedido</th><th>Entregado al turno</th></tr></thead>
            <tbody>{shipment.participants.map(item => {
                const consolidates = String(item.channelId) === String(shipment.consolidatorChannelId);
                // ECOMM-193: el almacén de turno sin pares solo consolida; no tiene pedido ni parte del envío.
                const onlyConsolidates = consolidates && item.weightKg <= 0;
                return <tr key={item.channelId} className="border-t" data-participant={item.channelId}>
                    <td className="py-2">{item.workshop}{item.channelId === myChannelId ? ' (tú)' : ''}{consolidates ? (onlyConsolidates ? ' · consolida (sin pares)' : ' · consolida') : ''}</td>
                    <td>{onlyConsolidates ? '—' : kilograms(item.weightKg)}</td>
                    <td>{onlyConsolidates ? '—' : money(item.share)}</td>
                    <td>{item.orderState ? ORDER_STATE[item.orderState] : '—'}</td>
                    <td>{handoverText(item, consolidates)}</td>
                </tr>;
            })}</tbody>
        </table>
        {pending && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-sm" data-community-dispatch-link>
            <p className="min-w-0">{shipment.isConsolidator
                ? 'Despacha el envío en Pagos y despacho → Envío comunitario, con las dos guías y tu factura.'
                : 'Entrega tus pares al almacén de turno en Pagos y despacho, con tu factura electrónica.'}</p>
            {/* ECOMM-193: el taller llega a su pedido; el almacén de turno, a la sección del envío. */}
            <Button type="button" variant="outline" size="sm" render={<Link to="/warehouse/dispatch" search={(shipment.isConsolidator || !shipment.ownOrderId ? { vista: shipment.isConsolidator ? 'comunitario' : 'despacho' } : { vista: 'despacho', pedido: shipment.ownOrderId }) as never} />}>Ir a Pagos y despacho</Button>
        </div>}
        <section className="space-y-2">
            <h3 className="text-sm font-semibold">Coordinación entre talleres</h3>
            {shipment.messages?.length
                ? <ul className="space-y-2">{shipment.messages.map(item => <li key={item.id} className={`rounded-md border p-2 text-sm ${item.channelId === myChannelId ? 'bg-muted/50' : ''}`}>
                    <p className="text-xs text-muted-foreground">{item.author} · {when(item.createdAt)}</p>
                    <p className="whitespace-pre-line">{item.body}</p>
                </li>)}</ul>
                : <p className="text-sm text-muted-foreground">Todavía no hay mensajes. Acuerda aquí cuándo y dónde se entregan los pares.</p>}
            {shipment.status !== 'CANCELLED' && <form className="space-y-2" onSubmit={event => { event.preventDefault(); void run(() => api.mutate(sendMessage, { id, body: message }), () => setMessage('')); }}>
                <textarea aria-label="Mensaje para los otros talleres" value={message} onChange={event => setMessage(event.target.value)} rows={2} maxLength={2000} className="w-full rounded-md border bg-background p-2 text-sm" />
                <Button type="submit" variant="outline" disabled={busy || !message.trim()}>Enviar mensaje</Button>
            </form>}
        </section>
    </div>;
}

function NotificationsPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({
        queryKey: ['shipping-notifications', activeChannel?.id],
        queryFn: () => api.query(listQuery) as Promise<{ shippingNotifications: Notification[]; communityShipments: Shipment[]; activeChannel: { id: string } }>,
        refetchInterval: LIVE_MS,
    });
    const [open, setOpen] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="p-6 text-sm text-destructive">{reason(error, 'No se pudieron cargar las notificaciones.')}</p>;
    const unread = data.shippingNotifications.filter(item => !item.readAt);
    const read = async (ids: string[] | null) => {
        setBusy(true);
        try {
            await api.mutate(markRead, { ids });
            await client.invalidateQueries({ queryKey: ['shipping-notifications'] });
        } catch (cause) {
            showActionToast(reason(cause, 'No se pudieron actualizar las notificaciones.'), 'error');
        } finally {
            setBusy(false);
        }
    };

    return <div className="mx-auto max-w-4xl space-y-4 p-4">
        <div>
            <h1 className="text-2xl font-semibold">Notificaciones</h1>
            <p className="text-sm text-muted-foreground">Compras nuevas, comprobantes por revisar, pagos confirmados y la coordinación de los envíos comunitarios. Se actualiza sola cada pocos segundos.</p>
        </div>
        <Card>
            <CardHeader>
                <CardTitle>Envíos comunitarios</CardTitle>
                <CardDescription>Los talleres de un pedido que tienen el envío comunitario activado, si son dos o más, van en un solo paquete: el almacén de turno recibe sus pares y lo despacha. Los demás talleres del pedido envían por separado.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {data.communityShipments.length === 0 && <p className="text-sm text-muted-foreground">Todavía no participas en envíos comunitarios. Actívalo en Multivendedor → Envíos.</p>}
                {data.communityShipments.map(shipment => <div key={shipment.id} className="rounded-md border p-3" data-community-shipment={shipment.id}>
                    <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" aria-expanded={open === shipment.id} onClick={() => setOpen(open === shipment.id ? null : shipment.id)}>
                        <span><strong>Pedido {shipment.orderCode}</strong> · {shipment.carrierName} · {shipment.isConsolidator ? 'consolidas tú' : `consolida ${shipment.participants.find(item => String(item.channelId) === String(shipment.consolidatorChannelId))?.workshop ?? 'otro taller'}`}</span>
                        <span className="rounded bg-muted px-2 py-0.5 text-xs">{STATUS[shipment.status]}</span>
                    </button>
                    {open === shipment.id && <div className="mt-3 border-t pt-3"><ShipmentDetail id={shipment.id} myChannelId={String(data.activeChannel.id)} /></div>}
                </div>)}
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Avisos {unread.length > 0 && <span className="ml-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{unread.length} sin leer</span>}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
                {unread.length > 0 && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void read(null)}>Marcar todo como leído</Button>}
                {data.shippingNotifications.length === 0 && <p className="text-sm text-muted-foreground">No tienes avisos.</p>}
                <ul className="space-y-2">
                    {data.shippingNotifications.map(item => <li key={item.id} className={`rounded-md border p-3 text-sm ${item.readAt ? '' : 'border-primary bg-primary/5'}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="font-medium">{KIND_LABELS[item.kind] && <span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs font-normal">{KIND_LABELS[item.kind]}</span>}{item.title}</p>
                            <span className="text-xs text-muted-foreground">{when(item.createdAt)}</span>
                        </div>
                        {item.body && <p className="mt-1 text-muted-foreground">{item.body}</p>}
                        <div className="mt-2 flex gap-2">
                            {item.communityShipmentId && <Button type="button" variant="outline" size="sm" onClick={() => { setOpen(item.communityShipmentId); if (!item.readAt) void read([item.id]); }}>Ver envío</Button>}
                            {item.orderId && <Button type="button" variant="outline" size="sm" render={<Link to="/warehouse/dispatch" search={{ pedido: item.orderId } as never} onClick={() => { if (!item.readAt) void read([item.id]); }} />}>Ver pedido</Button>}
                            {!item.readAt && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void read([item.id])}>Marcar como leído</Button>}
                        </div>
                    </li>)}
                </ul>
            </CardContent>
        </Card>
    </div>;
}

export const notificationsRoute: DashboardRouteDefinition = {
    path: '/notifications',
    navMenuItem: { sectionId: 'multivendor', id: 'warehouse-notifications', title: 'Notificaciones', icon: Bell, requiresPermission: 'ReadOrder' },
    loader: () => ({ breadcrumb: 'Notificaciones' }),
    component: NotificationsPage,
};

function NotificationsLink({ dismiss }: { dismiss: () => void }) {
    return <Button size="sm" variant="outline" render={<Link to="/notifications" onClick={dismiss} />}>Ver notificaciones</Button>;
}

/** Aviso en la campana del dashboard cuando hay notificaciones sin leer (ECOMM-118). */
export const unreadNotificationsAlert: DashboardAlertDefinition<number> = {
    id: 'warehouse-unread-notifications',
    title: count => count === 1 ? 'Tienes 1 notificación sin leer' : `Tienes ${count} notificaciones sin leer`,
    description: 'Compras nuevas, comprobantes, pagos y envíos comunitarios. Revísalos en Multivendedor → Notificaciones.',
    severity: 'info',
    check: async () => {
        try { return ((await api.query(unreadQuery)) as { unreadShippingNotifications: number }).unreadShippingNotifications; }
        catch { return 0; }
    },
    shouldShow: count => count > 0,
    recheckInterval: LIVE_MS,
    actions: [{ component: NotificationsLink }],
};
