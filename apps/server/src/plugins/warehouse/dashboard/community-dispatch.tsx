import { api, Badge, Button, toast, useQuery } from '@vendure/dashboard';
import { CheckCircle2, Clock3, FileText, Package, Trash2, Truck, Upload, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';

/**
 * ECOMM-190: sección «Envío comunitario» de Pagos y despacho para el almacén de turno. Muestra los envíos que consolida
 * con el estado de cada taller, recibe las dos guías y su factura, y despacha a la vez los pedidos de todos los talleres.
 */
type CommunityDocument = { id: string; createdAt: string; kind: 'GUIA_REMISION' | 'GUIA_ENVIO' | 'FACTURA'; fileName: string; mimeType: string; size: number };
type CommunityOrderStatus = 'CANCELLED' | 'AWAITING_PAYMENT' | 'PICKING' | 'NO_INVOICE' | 'READY_TO_HAND_OVER' | 'HANDED_OVER' | 'SHIPPED';
type CommunityOrder = { orderId: string; code: string; channelId: string; workshop: string; state: string; pairs: number; scanned: number; invoice: boolean; handedOver: boolean; status: CommunityOrderStatus; own: boolean };
export type CommunityShipment = {
    id: string; orderCode: string; createdAt: string; status: 'PENDING' | 'SHIPPED'; trackingCode: string; carrierName: string; carrierPhone: string; destination: string;
    totalWeightKg: number; cost: number; orders: CommunityOrder[]; documents: CommunityDocument[]; blocker: string | null;
};

export const communityQuery = `query CommunityDispatch { warehouseCommunityDispatch { id orderCode createdAt status trackingCode carrierName carrierPhone destination totalWeightKg cost blocker
    orders { orderId code channelId workshop state pairs scanned invoice handedOver status own } documents { id createdAt kind fileName mimeType size } } }`;
export const fetchCommunity = () => api.query<{ warehouseCommunityDispatch: CommunityShipment[] }>(communityQuery);

// ECOMM-193: la factura del envío es distinta de la factura de tus pares, que va en tu pedido (pestaña Despacho).
const DOCUMENT_LABELS = { GUIA_REMISION: 'Guía de remisión', GUIA_ENVIO: 'Guía de envío', FACTURA: 'Tu factura electrónica del envío' } as const;
const DOCUMENT_KINDS = ['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'] as const;
const STATUS: Record<CommunityOrderStatus, { label: string; tone: string }> = {
    CANCELLED: { label: 'Cancelado · fuera del envío', tone: 'bg-muted text-muted-foreground' },
    AWAITING_PAYMENT: { label: 'Esperando el pago', tone: 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200' },
    PICKING: { label: 'Alistando', tone: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200' },
    NO_INVOICE: { label: 'Falta su factura', tone: 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200' },
    READY_TO_HAND_OVER: { label: 'Por entregar', tone: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200' },
    HANDED_OVER: { label: 'Entregado al turno', tone: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200' },
    SHIPPED: { label: 'Despachado', tone: 'bg-purple-100 text-purple-900 dark:bg-purple-950/60 dark:text-purple-200' },
};
/** ECOMM-193: los pares del propio almacén de turno no se le entregan: se marcan listos para el envío. */
const OWN_LABELS: Partial<Record<CommunityOrderStatus, string>> = { READY_TO_HAND_OVER: 'Por marcar como listo', HANDED_OVER: 'Listo para el envío' };
const statusLabel = (order: CommunityOrder) => (order.own && OWN_LABELS[order.status]) || STATUS[order.status].label;
const money = (cents: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(cents / 100);
const dateTime = (value: string) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const errorText = (error: unknown) => String(error instanceof Error ? error.message : error).replace(/^GraphQL Request Error:\s*/, '').split('\n')[0];
const readFile = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });

export function CommunityDispatchSection({ shipments, refetch }: { shipments: CommunityShipment[]; refetch: () => Promise<unknown> }) {
    if (!shipments.length) return <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">No tienes envíos comunitarios por consolidar. Cuando te toque el turno, el envío aparecerá aquí con los talleres que te entregan sus pares.</p>;
    return <div className="space-y-4" data-community-dispatch>
        <p className="text-sm text-muted-foreground">Te toca consolidar estos envíos. Cada taller te entrega sus pares con su factura electrónica; tú adjuntas las dos guías y tu factura, y confirmas un solo despacho para todos.</p>
        {shipments.map(shipment => <ShipmentCard key={shipment.id} shipment={shipment} refetch={refetch} />)}
    </div>;
}

function ShipmentCard({ shipment, refetch }: { shipment: CommunityShipment; refetch: () => Promise<unknown> }) {
    const [busy, setBusy] = useState(false);
    const [tracking, setTracking] = useState('');
    const [send, setSend] = useState(true);
    const [removing, setRemoving] = useState<CommunityDocument | null>(null);
    const pending = shipment.status === 'PENDING';
    const included = shipment.orders.filter(order => order.status !== 'CANCELLED');
    const pairs = included.reduce((sum, order) => sum + order.pairs, 0);

    async function action(run: () => Promise<unknown>, success: string | null) {
        setBusy(true);
        try { await run(); await refetch(); if (success) showActionToast(success, 'success'); return true; }
        catch (error) { showActionToast(errorText(error), 'error'); return false; }
        finally { setBusy(false); }
    }
    async function addDocument(kind: CommunityDocument['kind'], file: File | undefined) {
        if (!file) return;
        if (file.size > 1024 * 1024) { showActionToast('Cada documento admite hasta 1 MB.', 'error'); return; }
        const encoded = await readFile(file);
        await action(() => api.mutate(`mutation AddCommunityDocument($id: ID!, $kind: String!, $name: String!, $file: String!) { addWarehouseCommunityDocument(shipmentId: $id, kind: $kind, fileName: $name, file: $file) { id } }`,
            { id: shipment.id, kind, name: file.name, file: encoded }), `${DOCUMENT_LABELS[kind]} adjuntada.`);
    }
    async function openDocument(document: CommunityDocument) {
        await action(async () => {
            const data = await api.query<{ warehouseDispatchDocument: string }>(`query DispatchDocument($id: ID!) { warehouseDispatchDocument(id: $id) }`, { id: document.id });
            const blob = await (await fetch(data.warehouseDispatchDocument)).blob();
            const url = URL.createObjectURL(blob);
            const link = window.document.createElement('a'); link.href = url; link.download = document.fileName; link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        }, null);
    }
    async function dispatch(event: FormEvent) {
        event.preventDefault();
        const done = await action(() => api.mutate(`mutation DispatchCommunity($id: ID!, $tracking: String!, $send: Boolean) { dispatchWarehouseCommunityShipment(shipmentId: $id, trackingCode: $tracking, sendToCustomer: $send) }`,
            { id: shipment.id, tracking, send }), null);
        if (done) toast.success(`Envío comunitario del pedido ${shipment.orderCode} despachado`, { description: `${shipment.carrierName} · guía ${tracking} · ${included.length} pedido(s) de taller${send ? ' · se avisó al cliente por correo' : ''}` });
    }

    return <section className="space-y-4 rounded-md border p-4" data-community-shipment={shipment.id} aria-labelledby={`community-${shipment.id}`}>
        <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
                <h2 id={`community-${shipment.id}`} className="flex items-center gap-2 font-mono text-lg font-semibold"><Users className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />{shipment.orderCode}</h2>
                <p className="text-sm text-muted-foreground">{shipment.carrierName}{shipment.carrierPhone ? ` · ${shipment.carrierPhone}` : ''} · {shipment.destination || 'Destino del comprador'}</p>
                <p className="text-xs text-muted-foreground">{pairs} par(es) de {included.length} taller(es) · {shipment.totalWeightKg} kg · {money(shipment.cost)} · desde el {dateTime(shipment.createdAt)}</p>
            </div>
            <Badge variant={pending ? 'outline' : 'secondary'}>{pending ? 'Por despachar' : `Despachado · guía ${shipment.trackingCode}`}</Badge>
        </header>

        <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Package className="size-4 text-muted-foreground" aria-hidden="true" />Pedidos de los talleres</h3>
            <ul className="divide-y rounded-md border text-sm" data-community-orders>
                {shipment.orders.map(order => <li key={order.orderId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-community-order={order.status}>
                    <span className="min-w-0">
                        <span className="block font-medium">{order.workshop}{order.own ? ' (tú)' : ''}</span>
                        <span className="block font-mono text-xs text-muted-foreground">{order.code} · {order.pairs} par(es){order.status === 'PICKING' ? ` · ${order.scanned}/${order.pairs} escaneados` : ''}{order.invoice ? ' · factura adjunta' : ''}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[order.status].tone}`}>
                        {order.status === 'HANDED_OVER' || order.status === 'SHIPPED' ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <Clock3 className="size-3.5" aria-hidden="true" />}
                        {statusLabel(order)}
                    </span>
                </li>)}
            </ul>
            {pending && shipment.orders.some(order => order.own && order.status !== 'HANDED_OVER' && order.status !== 'CANCELLED') && <p className="text-xs text-muted-foreground">Marca tus propios pares como listos para el envío desde la pestaña Despacho, en tu pedido, con la factura de esos pares.</p>}
        </div>

        <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="size-4 text-muted-foreground" aria-hidden="true" />Documentos del envío</h3>
            <ul className="divide-y rounded-md border text-sm" data-community-documents>
                {DOCUMENT_KINDS.map(kind => {
                    const document = shipment.documents.find(item => item.kind === kind);
                    return <li key={kind} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-document-slot={kind}>
                        <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5 font-medium">{DOCUMENT_LABELS[kind]}{!document && pending && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-950 dark:bg-amber-950/60 dark:text-amber-200">Obligatorio</span>}</span>
                            {document
                                ? <button type="button" className="text-left text-xs underline" onClick={() => void openDocument(document)}><span className="break-all">{document.fileName}</span> ({Math.ceil(document.size / 1024)} KB)</button>
                                : <span className="text-xs text-muted-foreground">Sin adjuntar · {kind === 'FACTURA' ? 'PDF (RIDE) o XML del SRI' : 'PDF, PNG o JPG'}</span>}
                        </span>
                        {pending && (document
                            ? <Button type="button" variant="ghost" size="sm" aria-label={`Quitar ${document.fileName}`} disabled={busy} onClick={() => setRemoving(document)}><Trash2 className="mr-1 size-4" />Quitar</Button>
                            : <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring focus-within:ring-2 focus-within:ring-ring">
                                <Upload className="size-4" />Adjuntar
                                <input type="file" className="sr-only" accept={kind === 'FACTURA' ? 'application/pdf,.xml,application/xml,text/xml' : 'application/pdf,image/png,image/jpeg'} disabled={busy}
                                    onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void addDocument(kind, file); }} />
                            </label>)}
                    </li>;
                })}
            </ul>
        </div>

        {pending && <form onSubmit={event => void dispatch(event)} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2" data-community-dispatch-form>
            <p className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><Truck className="size-4 text-muted-foreground" aria-hidden="true" />Despacho del envío</p>
            <label className="text-sm">Número de guía de {shipment.carrierName}
                <input className="mt-1 block h-9 w-full rounded-md border bg-background px-2" value={tracking} onChange={event => setTracking(event.target.value)} required minLength={3} maxLength={80} />
            </label>
            <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={send} onChange={event => setSend(event.target.checked)} />Enviar al cliente las guías y las facturas</label>
            {shipment.blocker && <p role="status" className="flex items-start gap-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-sm sm:col-span-2" data-community-blocker>
                <Clock3 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{shipment.blocker}</span>
            </p>}
            <Button type="submit" aria-busy={busy} disabled={Boolean(shipment.blocker)} onClick={event => { if (busy) event.preventDefault(); }} className="sm:col-span-2">{busy ? 'Despachando…' : 'Confirmar despacho'}</Button>
            <p className="text-xs text-muted-foreground sm:col-span-2">Se despachan a la vez los pedidos de todos los talleres con el pago confirmado, con esta guía. Los pedidos cancelados quedan fuera.</p>
        </form>}

        <ConfirmDialog
            open={Boolean(removing)}
            onOpenChange={open => { if (!open) setRemoving(null); }}
            title="Quitar documento adjunto"
            description={removing ? `Se quitará ${DOCUMENT_LABELS[removing.kind]} (${removing.fileName}). Luego podrás adjuntar un archivo nuevo.` : ''}
            confirmLabel={busy ? 'Quitando…' : 'Quitar documento'}
            variant="destructive"
            busy={busy}
            onConfirm={async () => {
                if (!removing) return;
                const target = removing;
                const done = await action(() => api.mutate(`mutation RemoveDocument($id: ID!) { removeWarehouseDispatchDocument(id: $id) }`, { id: target.id }), `${DOCUMENT_LABELS[target.kind]} quitada.`);
                if (done) setRemoving(null);
            }}
        />
    </section>;
}

/** Cantidad de envíos por despachar, para la pestaña. */
export function useCommunityDispatch(channelId: string | undefined) {
    return useQuery({ queryKey: ['warehouse-community-dispatch', channelId], queryFn: fetchCommunity, enabled: Boolean(channelId), refetchInterval: 15_000 });
}
