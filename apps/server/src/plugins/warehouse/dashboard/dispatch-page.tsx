import { api, Badge, Button, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { useState, type FormEvent } from 'react';
import { downloadPdf, renderPdfBlob } from '../../shared/dashboard/pdf/render-pdf';
import { DeliveryNotePdf } from './delivery-note-pdf';
import { ReservationCountdown } from './reservation-countdown';

type DispatchOrder = { id: string; code: string; state: string; total: number; currency: string; customer: string; email: string; address: Record<string, string>; lines: Array<{ id: string; sku: string; name: string; quantity: number; total: number }>; operation: { status?: string; reference?: string; institution?: string; reason?: string; delivery?: { code: string; carrier: string; trackingCode: string; date: string } } };
const query = `query DispatchOrders { warehouseDispatchOrders }`;
const field = 'mt-1 block h-9 w-full rounded-md border bg-background px-2';
const money = (value: number, currency: string) => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(value / 100);
/** Dirección para la nota de entrega, sin repetir el nombre (ya va como cliente) ni el código del país. */
const deliveryAddress = (address: Record<string, string> | null | undefined) => Object.entries(address || {}).filter(([key, value]) => value && !['fullName', 'countryCode', '__typename'].includes(key)).map(([, value]) => value).join(', ');

/** Estado del pedido en palabras del taller (ECOMM-120: antes se mostraba el código interno de Vendure). */
const STATE_LABELS: Record<string, string> = {
    ArrangingPayment: 'Pendiente de pago', PaymentAuthorized: 'Pago autorizado', PaymentSettled: 'Pago confirmado — listo para empaque',
    PartiallyFulfilled: 'Despacho parcial', Shipped: 'Despachado', Delivered: 'Entregado', Cancelled: 'Cancelado',
};
const stateLabel = (state: string) => STATE_LABELS[state] ?? state;
const PROOF_LABELS: Record<string, string> = { PENDING: 'Comprobante por revisar', APPROVED: 'Comprobante aprobado', REJECTED: 'Comprobante rechazado' };
/** Un comprobante pendiente de un pedido que ya no espera pago (p. ej. la reserva venció) ya no se puede revisar. */
const proofLabel = (order: DispatchOrder) => order.operation.status === 'PENDING' && order.state !== 'ArrangingPayment'
    ? 'Comprobante sin revisar (el pedido ya no espera pago)'
    : order.operation.status ? PROOF_LABELS[order.operation.status] ?? order.operation.status : 'Sin adjuntar';
const awaitingReview = (order: DispatchOrder) => order.state === 'ArrangingPayment' && order.operation.status === 'PENDING';
const readyToShip = (order: DispatchOrder) => order.state === 'PaymentSettled' && !order.operation.delivery;
/** Primero lo que requiere acción: comprobantes por revisar, luego pedidos por despachar; el resto conserva su orden. */
const priority = (order: DispatchOrder) => awaitingReview(order) ? 0 : readyToShip(order) ? 1 : 2;
const initialOrder = () => { try { return new URLSearchParams(window.location.search).get('pedido') ?? ''; } catch { return ''; } };

export function DispatchPage() {
    const { activeChannel } = useChannel();
    const result = useQuery({ queryKey: ['warehouse-dispatch', activeChannel?.id], queryFn: () => api.query<{ warehouseDispatchOrders: DispatchOrder[] }>(query), enabled: Boolean(activeChannel?.id), refetchInterval: 60_000 });
    const [selected, setSelected] = useState(initialOrder);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [pdfBusy, setPdfBusy] = useState(false);
    const [reason, setReason] = useState('');
    const client = useQueryClient();
    const orders = [...(result.data?.warehouseDispatchOrders ?? [])].sort((a, b) => priority(a) - priority(b));
    const order = orders.find(item => item.id === selected);
    const pending = orders.filter(awaitingReview).length;
    async function action(run: () => Promise<unknown>) {
        setBusy(true); setMessage('');
        try { await run(); await result.refetch(); setMessage('Operación registrada correctamente.'); }
        catch (error) { setMessage(String(error instanceof Error ? error.message : error).replace(/^GraphQL Request Error:\s*/, '').split('\n')[0]); }
        finally { setBusy(false); }
    }
    async function upload(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const file = form.get('file') as File;
        if (!file || file.size > 524288) { setMessage('Selecciona un JPG, PNG o PDF de hasta 512 KB.'); return; }
        const encoded = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
        await action(() => api.mutate(`mutation Proof($orderId: ID!, $reference: String!, $institution: String!, $amount: Int!, $file: String!) { saveWarehousePaymentProof(orderId: $orderId, reference: $reference, institution: $institution, amount: $amount, file: $file) }`, { orderId: selected, reference: String(form.get('reference')), institution: String(form.get('institution')), amount: Math.round(Number(form.get('amount')) * 100), file: encoded }));
    }
    async function viewProof() {
        await action(async () => {
            const data = await api.query<{ warehousePaymentProof: string }>(`query Proof($id: ID!) { warehousePaymentProof(orderId: $id) }`, { id: selected });
            const blob = await (await fetch(data.warehousePaymentProof)).blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a'); link.href = url; link.download = `comprobante-${order?.code}.${blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg'}`; link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        });
    }
    /** Nota de entrega en PDF con pdfcn sobre Forme (ECOMM-86). */
    async function deliveryPdf() {
        if (!order?.operation.delivery) return;
        const delivery = order.operation.delivery;
        setPdfBusy(true);
        try {
            const blob = await renderPdfBlob(<DeliveryNotePdf note={{
                code: delivery.code, date: delivery.date.slice(0, 10), workshop: activeChannel?.code || '',
                order: { code: order.code, customer: order.customer, email: order.email, address: deliveryAddress(order.address), total: money(order.total, order.currency) },
                carrier: delivery.carrier, trackingCode: delivery.trackingCode,
                lines: order.lines.map(line => ({ sku: line.sku, name: line.name, quantity: line.quantity, total: money(line.total, order.currency) })),
            }} />);
            downloadPdf(blob, `${delivery.code}.pdf`);
        } catch (error) {
            setMessage(`No se pudo generar la nota de entrega: ${error instanceof Error ? error.message : String(error)}`);
        } finally { setPdfBusy(false); }
    }

    return <div className="space-y-5 p-6"><h1 className="text-2xl font-semibold">Pagos y despacho</h1>
        <p className="text-sm text-muted-foreground">Valida el comprobante antes del alistamiento. El despacho requiere todos los pares escaneados.</p>
        {result.error && <p role="alert">No se pudieron cargar los pedidos. Comprueba tus permisos y el canal.</p>}
        {pending > 0 && <p className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{pending === 1 ? 'Tienes 1 comprobante de pago por revisar.' : `Tienes ${pending} comprobantes de pago por revisar.`} Ábrelo, descárgalo y aprueba o rechaza el pago.</p>}
        {result.isSuccess && !orders.length && <p className="text-sm text-muted-foreground">Todavía no hay pedidos en este almacén.</p>}
        {result.isSuccess && orders.length > 0 && !order && <p className="text-sm text-muted-foreground">Selecciona un pedido para ver su comprobante, aprobar el pago o despacharlo.</p>}
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Pedidos del almacén">{orders.map(item => {
            const review = awaitingReview(item);
            return <li key={item.id}><button type="button" aria-pressed={item.id === selected} onClick={() => { setSelected(item.id); setMessage(''); setReason(''); }}
                className={`w-full rounded-md border p-3 text-left text-sm transition-colors hover:bg-muted ${item.id === selected ? 'ring-2 ring-primary' : ''} ${review ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-950/40' : ''}`}>
                <span className="flex items-center justify-between gap-2"><strong className="font-mono">{item.code}</strong><span>{money(item.total, item.currency)}</span></span>
                <span className="mt-1 block text-muted-foreground">{item.customer || 'Cliente'} · {item.lines.reduce((sum, line) => sum + line.quantity, 0)} par(es)</span>
                <span className="mt-2 flex flex-wrap gap-1"><Badge variant="secondary">{stateLabel(item.state)}</Badge>{item.operation.status && <Badge variant={review ? 'destructive' : 'outline'}>{proofLabel(item)}</Badge>}{readyToShip(item) && <Badge>Por despachar</Badge>}</span>
            </button></li>;
        })}</ul>
        {order && <>
            <ReservationCountdown orderId={order.id} />
            {/* ECOMM-127: con un acuerdo con el comprador, el taller extiende el plazo antes de que venza la reserva. */}
            {order.state === 'ArrangingPayment' && <form className="flex flex-wrap items-end gap-3 rounded-md border border-dashed p-4" data-extend-reservation onSubmit={event => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const target = event.currentTarget;
                void action(async () => {
                    await api.mutate(`mutation Extend($id: ID!, $hours: Int!, $reason: String!) { extendWarehouseReservation(orderId: $id, hours: $hours, reason: $reason) }`, { id: selected, hours: Number(form.get('hours')), reason: String(form.get('agreement')) });
                    target.reset();
                    await client.invalidateQueries({ queryKey: ['reservation-clock'] });
                });
            }}>
                <p className="w-full text-sm font-medium">Extender el plazo de pago <span className="font-normal text-muted-foreground">— solo si lo acordaste con el comprador. Se le avisa por correo.</span></p>
                <label className="text-sm">Nuevo plazo desde ahora<select name="hours" className={field} defaultValue="24">{[2, 6, 12, 24, 48, 72].map(hours => <option key={hours} value={hours}>{hours} horas</option>)}</select></label>
                <label className="min-w-64 flex-1 text-sm">Acuerdo con el comprador<input name="agreement" className={field} required minLength={5} maxLength={300} placeholder="Ej.: paga mañana por transferencia, confirmado por WhatsApp" /></label>
                <Button type="submit" variant="outline" disabled={busy}>Extender plazo</Button>
            </form>}
            <div className="rounded-md border p-4"><strong>{order.customer}</strong> · {money(order.total, order.currency)}<p>{stateLabel(order.state)}</p><p>Comprobante: {proofLabel(order)}{order.operation.institution ? ` · ${order.operation.institution}` : ''}{order.operation.reference ? ` · ref. ${order.operation.reference}` : ''}{order.operation.reason ? ` · ${order.operation.reason}` : ''}</p></div>
            {order.state === 'ArrangingPayment' && <form onSubmit={event => void upload(event)} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
                <label className="text-sm">Referencia bancaria<input name="reference" className={field} required minLength={3} maxLength={100} /></label><label className="text-sm">Entidad emisora<input name="institution" className={field} required minLength={3} maxLength={150} /></label>
                <label className="text-sm">Importe ({order.currency})<input name="amount" type="number" min="0.01" step="0.01" defaultValue={order.total / 100} key={order.id} className={field} required /></label><label className="text-sm">Comprobante (máximo 512 KB)<input name="file" type="file" accept="image/jpeg,image/png,application/pdf" required className="mt-2 block" /></label><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar comprobante'}</Button>
            </form>}
            {order.operation.status && <Button variant="outline" disabled={busy} onClick={() => void viewProof()}>Descargar comprobante</Button>}
            {awaitingReview(order) && <div className="flex flex-wrap items-end gap-3 rounded-md border p-4"><Button disabled={busy} onClick={() => void action(() => api.mutate(`mutation Approve($id: ID!) { reviewWarehousePayment(orderId: $id, approve: true) }`, { id: selected }))}>Aprobar pago</Button><label className="text-sm">Motivo de rechazo<input className={field} value={reason} onChange={event => setReason(event.target.value)} maxLength={500} /></label><Button variant="destructive" disabled={busy || reason.trim().length < 5} onClick={() => void action(() => api.mutate(`mutation Reject($id: ID!, $reason: String!) { reviewWarehousePayment(orderId: $id, approve: false, reason: $reason) }`, { id: selected, reason }))}>Rechazar y liberar reserva</Button></div>}
            {order.state === 'PaymentSettled' && !order.operation.delivery && <form className="flex flex-wrap items-end gap-3 rounded-md border p-4" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void action(() => api.mutate(`mutation Dispatch($id: ID!, $carrier: String!, $tracking: String!) { dispatchWarehouseOrder(orderId: $id, carrier: $carrier, trackingCode: $tracking) }`, { id: selected, carrier: String(form.get('carrier')), tracking: String(form.get('tracking')) })); }}><label className="text-sm">Transportista o entrega a domicilio<input name="carrier" className={field} required minLength={3} maxLength={150} /></label><label className="text-sm">Número de guía<input name="tracking" className={field} required minLength={3} maxLength={100} /></label><Button type="submit" disabled={busy}>Confirmar despacho</Button></form>}
            {order.operation.delivery && <Button onClick={() => void deliveryPdf()} disabled={pdfBusy}>{pdfBusy ? 'Generando nota de entrega…' : 'Descargar nota de entrega PDF'}</Button>}
        </>}
        {/* ECOMM-108: junto a los botones; arriba quedaba fuera de la vista al guardar o despachar. */}
        {message && <p role="status" aria-live="polite" className="rounded-md border p-3">{message}</p>}
    </div>;
}
