import { api, Badge, Button, toast, useAuth, useChannel, usePermissions, useQuery, useQueryClient } from '@vendure/dashboard';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { markHandled } from './handled-orders';
import { AlertTriangle, CalendarDays, CheckCircle2, Clock3, FileText, Mail, MapPin, MessageCircle, Package, Phone, RotateCcw, Send, Trash2, Truck, Upload, User, Users, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { downloadPdf, renderPdfBlob } from '../../shared/dashboard/pdf/render-pdf';
import { kgToLb, lbToKg } from '../../shipping/shipping-rules';
import { DeliveryNotePdf } from './delivery-note-pdf';
import { paymentContact } from './payment-contact';
import { OTHER_REASON, REASON_LIMITS, REJECTION_REASONS, rejectionReason } from './rejection-reasons';
import { ReservationCountdown } from './reservation-countdown';
import { ReportCustomerDialog, type RejectedPayment } from './report-customer-dialog';
import { dispatchTab, isPicked, reviewTab, sectionFor, sortForTab, sortReadyToShip, type DispatchFocus, type DispatchTab, type ReviewTab } from './dispatch-tabs';
import { useRouterState } from '@tanstack/react-router';
import { CommunityDispatchSection, useCommunityDispatch } from './community-dispatch';
import { OrderFiltersBar } from './order-filters-bar';
import { customerOptions, EMPTY_FILTERS, filterOrders, statusOptions, type FilterFields, type OrderFilters } from './order-filters';

type Operation = {
    status?: string; reference?: string; institution?: string; amount?: number; reason?: string; uploadedAt?: string; uploadedBy?: string; reviewedAt?: string;
    delivery?: { code: string; carrier: string; trackingCode: string; trackingUrl?: string; date: string; shippingCost?: number | null; packageValue?: number | null; weightKg?: number | null; sentToCustomerAt?: string; sentDocuments?: number };
};
export type DispatchOrder = {
    id: string; code: string; state: string; total: number; currency: string; customer: string; email: string; phone?: string; placedAt?: string;
    /** ECOMM-246: nombre del taller, para presentarse al escribir al comprador. */
    workshop?: string;
    address: Record<string, string>; lines: Array<{ id: string; sku: string; name: string; quantity: number; total: number }>; operation: Operation;
    picking?: { scanned: number; total: number; completedAt: string | null };
    /** ECOMM-190: envío comunitario del pedido. */
    community?: Community | null;
};
type Community = { shipmentId: string; status: string; consolidator: string; isConsolidator: boolean; handedOver: boolean };
type DocumentRow = { id: string; createdAt: string; kind: 'GUIA_REMISION' | 'GUIA_ENVIO' | 'FACTURA'; fileName: string; mimeType: string; size: number };
type DispatchDetails = {
    shipping: { weightKg: number; carrierId: string | null; carrier: string | null; price: number | null; community: boolean; consolidator: string | null } | null;
    packageValue: number; carriers: Array<{ id: string; name: string; kind: string; trackingUrl: string }>; documents: DocumentRow[];
    community: Community | null;
};

const query = `query DispatchOrders { warehouseDispatchOrders }`;
const detailsQuery = `query DispatchDetails($id: ID!) { warehouseDispatchDetails(orderId: $id) { packageValue community { shipmentId status consolidator isConsolidator handedOver } shipping { weightKg carrierId carrier price community consolidator } carriers { id name kind trackingUrl } documents { id createdAt kind fileName mimeType size } } }`;
const field = 'mt-1 block h-9 w-full rounded-md border bg-background px-2';
const money = (value: number, currency: string) => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(value / 100);
const dateTime = (value?: string) => value ? new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const errorText = (error: unknown) => String(error instanceof Error ? error.message : error).replace(/^GraphQL Request Error:\s*/, '').split('\n')[0];
/** Dirección para la nota de entrega, sin repetir el nombre (ya va como cliente) ni el código del país. */
const deliveryAddress = (address: Record<string, string> | null | undefined) => Object.entries(address || {}).filter(([key, value]) => value && !['fullName', 'countryCode', '__typename'].includes(key)).map(([, value]) => value).join(', ');
const pairs = (order: DispatchOrder) => order.lines.reduce((sum, line) => sum + line.quantity, 0);
const readFile = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });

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
    // ECOMM-164: rechazado con la reserva retenida: el comprador debe enviar otro.
    : order.operation.status === 'REJECTED' && order.state === 'ArrangingPayment' ? 'Rechazado · esperando otro comprobante'
    : order.operation.status ? PROOF_LABELS[order.operation.status] ?? order.operation.status : 'Sin comprobante';
/** ECOMM-192: fecha y estado con los que se filtra cada lista; son los que muestra la tarjeta. */
const REVIEW_FIELDS: FilterFields<DispatchOrder> = { dateOf: order => order.operation.uploadedAt ?? order.placedAt, statusOf: order => proofLabel(order) };
const readyStatus = (order: DispatchOrder) => order.community?.status === 'PENDING' && order.community.handedOver ? (order.community.isConsolidator ? 'Listo para el envío' : 'Entregado al turno')
    : isPicked(order) ? 'Listo' : order.picking?.scanned ? 'Alistando' : 'Por alistar';
const DISPATCH_FIELDS: Record<DispatchTab, FilterFields<DispatchOrder> & { statusLabel: string; dateLabel: string }> = {
    READY: { dateOf: order => order.placedAt, statusOf: readyStatus, statusLabel: 'Alistamiento', dateLabel: 'Fecha del pedido' },
    SHIPPED: { dateOf: order => order.operation.delivery?.date ?? order.placedAt, statusOf: order => order.operation.delivery?.carrier ?? '', statusLabel: 'Transportista', dateLabel: 'Fecha de despacho' },
};
const NO_MATCH = 'Ningún pedido coincide con la búsqueda o los filtros.';
/** ECOMM-164: rechazo que retiene la reserva o que la libera. */
type RejectMode = 'keep' | 'release';
const awaitingReview = (order: DispatchOrder) => order.state === 'ArrangingPayment' && order.operation.status === 'PENDING';
const DOCUMENT_LABELS = { GUIA_REMISION: 'Guía de remisión', GUIA_ENVIO: 'Guía de envío', FACTURA: 'Factura electrónica' } as const;
const DOCUMENT_KINDS = ['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'] as const;
const initialOrder = () => { try { return new URLSearchParams(window.location.search).get('pedido') ?? ''; } catch { return ''; } };

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
    return <section className="space-y-2 rounded-md border p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="text-muted-foreground" aria-hidden="true">{icon}</span>{title}</h3>
        {children}
    </section>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-right">{children}</dd></div>;
}

/** Pestañas de la lista lateral, con su cantidad. */
function Tabs<T extends string>({ value, options, onChange }: { value: T; options: Array<{ id: T; label: string; count: number }>; onChange: (value: T) => void }) {
    return <div role="tablist" className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1 text-xs">
        {options.map(option => <button key={option.id} type="button" role="tab" aria-selected={value === option.id} onClick={() => onChange(option.id)}
            className={`rounded px-2 py-1.5 font-medium ${value === option.id ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {option.label} <span className="tabular-nums">({option.count})</span>
        </button>)}
    </div>;
}

/** ECOMM-191: pestañas del pedido en la revisión de pagos. «Tiempo» solo existe mientras el pedido espera el pago. */
type DetailTab = 'time' | 'customer' | 'proof';
const DETAIL_TABS: Array<{ id: DetailTab; label: string; icon: ReactNode }> = [
    { id: 'time', label: 'Tiempo', icon: <Clock3 className="size-4" aria-hidden="true" /> },
    { id: 'customer', label: 'Cliente', icon: <User className="size-4" aria-hidden="true" /> },
    { id: 'proof', label: 'Comprobante', icon: <FileText className="size-4" aria-hidden="true" /> },
];

/** Pestañas con el patrón de ARIA: flechas izquierda y derecha, Inicio y Fin; solo la activa entra en el orden de tabulación. */
function DetailTabs({ id, value, options, onChange }: { id: string; value: DetailTab; options: typeof DETAIL_TABS; onChange: (value: DetailTab) => void }) {
    const refs = useRef<Array<HTMLButtonElement | null>>([]);
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const index = options.findIndex(option => option.id === value);
        const next = event.key === 'ArrowRight' ? (index + 1) % options.length : event.key === 'ArrowLeft' ? (index - 1 + options.length) % options.length
            : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : -1;
        if (next < 0) return;
        event.preventDefault();
        onChange(options[next].id);
        refs.current[next]?.focus();
    }
    return <div role="tablist" aria-label="Datos del pedido" className="flex gap-1 rounded-md bg-muted p-1 text-sm" onKeyDown={onKeyDown} data-detail-tabs>
        {options.map((option, index) => <button key={option.id} ref={element => { refs.current[index] = element; }} type="button" role="tab" id={`${id}-tab-${option.id}`}
            aria-selected={value === option.id} aria-controls={`${id}-panel-${option.id}`} tabIndex={value === option.id ? 0 : -1} onClick={() => onChange(option.id)}
            className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${value === option.id ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            {option.icon}{option.label}
        </button>)}
    </div>;
}

function DetailPanel({ id, tab, value, children }: { id: string; tab: DetailTab; value: DetailTab; children: ReactNode }) {
    return <div role="tabpanel" id={`${id}-panel-${tab}`} aria-labelledby={`${id}-tab-${tab}`} hidden={value !== tab} className="space-y-4" data-detail-panel={tab}>{children}</div>;
}

/** Productos que muestra cada tarjeta de pedido; el resto se resume. */
const CARD_LINES = 3;

/** ECOMM-246: chips para escribir al comprador por su pago; el mensaje ya lleva el pedido y qué pasa. */
function PaymentContactChips({ order }: { order: DispatchOrder }) {
    const { whatsapp, email } = paymentContact(order);
    if (!whatsapp && !email) return null;
    const chip = 'inline-flex min-h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11';
    const who = order.customer || 'el comprador';
    return <div className="flex flex-wrap gap-2 px-3 pb-3" data-payment-contact>
        {whatsapp && <a className={chip} href={whatsapp} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${who} por el pago del pedido ${order.code} (abre otra pestaña)`}><MessageCircle className="size-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />WhatsApp</a>}
        {email && <a className={chip} href={email} aria-label={`Correo a ${who} por el pago del pedido ${order.code}`}><Mail className="size-3.5" aria-hidden="true" />Correo</a>}
    </div>;
}

/** `actions` va debajo del botón y no dentro: un enlace dentro de un botón no funciona con teclado ni lector de pantalla. */
function OrderCard({ order, selected, onSelect, extra, actions }: { order: DispatchOrder; selected: boolean; onSelect: () => void; extra: ReactNode; actions?: ReactNode }) {
    return <li className={`rounded-md border transition-colors ${selected ? 'border-primary ring-1 ring-inset ring-primary' : ''} ${awaitingReview(order) ? 'border-amber-400 bg-amber-50/60 dark:bg-amber-950/40' : ''}`}><button type="button" aria-pressed={selected} onClick={onSelect}
        className="w-full rounded-md p-3 text-left text-sm transition-colors hover:bg-muted">
        <span className="flex items-center justify-between gap-2"><strong className="font-mono">{order.code}</strong><span className="tabular-nums">{money(order.total, order.currency)}</span></span>
        <span className="mt-1 block truncate text-muted-foreground">{order.customer || 'Cliente'} · {pairs(order)} par(es)</span>
        {/* ECOMM-158: los productos de la compra, para reconocer el pedido sin abrirlo. */}
        <span className="mt-2 block space-y-0.5 border-t pt-2" data-order-card-lines>
            {order.lines.slice(0, CARD_LINES).map(line => <span key={line.id} className="flex items-baseline justify-between gap-2 text-xs">
                <span className="min-w-0 truncate" title={line.name}>{line.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">× {line.quantity}</span>
            </span>)}
            {order.lines.length > CARD_LINES && <span className="block text-xs text-muted-foreground">y {order.lines.length - CARD_LINES} producto(s) más</span>}
        </span>
        <span className="mt-2 flex flex-wrap gap-1">{extra}</span>
    </button>{actions}</li>;
}

/** Vista previa del comprobante: imagen en línea o PDF incrustado. Se descarga al seleccionar el pedido. */
function ProofViewer({ orderId, code }: { orderId: string; code: string }) {
    const proof = useQuery({ queryKey: ['warehouse-proof', orderId], queryFn: () => api.query<{ warehousePaymentProof: string }>(`query Proof($id: ID!) { warehousePaymentProof(orderId: $id) }`, { id: orderId }), retry: false });
    const [url, setUrl] = useState('');
    const data = proof.data?.warehousePaymentProof ?? '';
    const pdf = data.startsWith('data:application/pdf');
    useEffect(() => {
        if (!data) return;
        let revoke = '';
        void fetch(data).then(response => response.blob()).then(blob => { revoke = URL.createObjectURL(blob); setUrl(revoke); });
        return () => { if (revoke) URL.revokeObjectURL(revoke); setUrl(''); };
    }, [data]);
    if (proof.isLoading) return <p className="text-sm text-muted-foreground">Cargando comprobante…</p>;
    if (proof.error || !data) return <p className="text-sm text-muted-foreground">Este pedido no tiene un comprobante adjunto.</p>;
    return <div className="space-y-2" data-proof-viewer>
        {url && (pdf
            ? <iframe src={url} title={`Comprobante del pedido ${code}`} className="h-[28rem] w-full rounded-md border bg-white" />
            : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Comprobante del pedido ${code}`} className="max-h-[28rem] w-full rounded-md border bg-white object-contain" /></a>)}
        {url && <a className="text-sm text-primary underline" href={url} download={`comprobante-${code}.${pdf ? 'pdf' : data.startsWith('data:image/png') ? 'png' : 'jpg'}`}>Descargar comprobante</a>}
    </div>;
}

function CustomerInfo({ order }: { order: DispatchOrder }) {
    return <Section icon={<User className="size-4" />} title="Cliente">
        <dl className="space-y-1">
            <Row label="Nombre">{order.customer || '—'}</Row>
            <Row label="Correo">{order.email ? <a className="inline-flex items-center gap-1 underline" href={`mailto:${order.email}`}><Mail className="size-3.5" />{order.email}</a> : '—'}</Row>
            <Row label="Teléfono">{order.phone ? <span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{order.phone}</span> : '—'}</Row>
            <Row label="Entrega"><span className="inline-flex items-start gap-1"><MapPin className="mt-0.5 size-3.5 shrink-0" />{deliveryAddress(order.address) || '—'}</span></Row>
            <Row label="Pedido">{dateTime(order.placedAt)} · {pairs(order)} par(es)</Row>
        </dl>
    </Section>;
}

export function DispatchPage() {
    const { activeChannel } = useChannel();
    const result = useQuery({ queryKey: ['warehouse-dispatch', activeChannel?.id], queryFn: () => api.query<{ warehouseDispatchOrders: DispatchOrder[] }>(query), enabled: Boolean(activeChannel?.id), refetchInterval: 15_000 });
    const orders = result.data?.warehouseDispatchOrders ?? [];
    const [view, setView] = useState<'review' | 'dispatch' | 'community'>('review');
    // ECOMM-190: envíos comunitarios que consolida este almacén.
    const community = useCommunityDispatch(activeChannel?.id ? String(activeChannel.id) : undefined);
    const consolidating = community.data?.warehouseCommunityDispatch ?? [];
    const toConsolidate = consolidating.filter(item => item.status === 'PENDING').length;
    const pending = orders.filter(awaitingReview).length;
    const toShip = orders.filter(order => dispatchTab(order) === 'READY').length;
    // ECOMM-141/146: el enlace del correo, del modal o de Notificaciones abre el pedido en su sección y pestaña, también
    // con la página ya abierta (se sigue `?pedido=` de la URL).
    const search = useRouterState({ select: state => state.location.searchStr });
    const wanted = useMemo(() => { try { return new URLSearchParams(search).get('pedido') ?? ''; } catch { return ''; } }, [search]);
    // ECOMM-158: el modal de entrada abre la sección Despacho con `?vista=despacho`.
    const wantedView = useMemo(() => { try { return new URLSearchParams(search).get('vista') ?? ''; } catch { return ''; } }, [search]);
    useEffect(() => { if (wantedView === 'despacho') setView('dispatch'); if (wantedView === 'comunitario') setView('community'); }, [wantedView]);
    // Se aplica una vez por enlace: si después el pedido cambia de sección (p. ej. al aprobarlo), no se mueve la vista.
    const [focus, setFocus] = useState<(DispatchFocus & { id: string }) | null>(null);
    useEffect(() => {
        if (!wanted || focus?.id === wanted) return;
        const target = orders.find(item => item.id === wanted);
        const section = target && sectionFor(target);
        if (section) { setFocus({ ...section, id: wanted }); setView(section.view); }
    }, [wanted, orders]);

    return <div className="space-y-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h1 className="text-2xl font-semibold">Pagos y despacho</h1>
                <p className="text-sm text-muted-foreground">Revisa los comprobantes en orden de llegada. Con el pago aprobado, el pedido pasa a Despacho.</p>
            </div>
            <div role="tablist" className="flex rounded-md border p-1 text-sm">
                <button type="button" role="tab" data-tour="dispatch-review-tab" aria-selected={view === 'review'} onClick={() => setView('review')} className={`rounded px-3 py-1.5 ${view === 'review' ? 'bg-primary text-primary-foreground' : ''}`}>Revisión de pagos{pending ? ` (${pending})` : ''}</button>
                <button type="button" role="tab" data-tour="dispatch-ship-tab" aria-selected={view === 'dispatch'} onClick={() => setView('dispatch')} className={`rounded px-3 py-1.5 ${view === 'dispatch' ? 'bg-primary text-primary-foreground' : ''}`}>Despacho{toShip ? ` (${toShip})` : ''}</button>
                {/* ECOMM-190: solo para el almacén al que le toca consolidar algún envío comunitario. */}
                {consolidating.length > 0 && <button type="button" role="tab" aria-selected={view === 'community'} onClick={() => setView('community')} className={`rounded px-3 py-1.5 ${view === 'community' ? 'bg-primary text-primary-foreground' : ''}`} data-community-tab>Envío comunitario{toConsolidate ? ` (${toConsolidate})` : ''}</button>}
            </div>
        </header>
        {result.error && <p role="alert">No se pudieron cargar los pedidos. Comprueba tus permisos y el canal.</p>}
        {view === 'community' && <CommunityDispatchSection shipments={consolidating} refetch={async () => { await community.refetch(); await result.refetch(); }} />}
        {view !== 'community' && result.isSuccess && !orders.length && <p className="text-sm text-muted-foreground">Todavía no hay pedidos en este almacén.</p>}
        {view !== 'community' && result.isSuccess && orders.length > 0 && (view === 'review'
            ? <ReviewSection orders={orders} refetch={() => result.refetch()} focus={focus?.view === 'review' ? { id: focus.id, tab: focus.tab } : null} />
            : <DispatchSection orders={orders} refetch={() => result.refetch()} workshop={activeChannel?.code || ''} focus={focus?.view === 'dispatch' ? { id: focus.id, tab: focus.tab } : null} onOpenCommunity={() => setView('community')} />)}
    </div>;
}

/** ECOMM-148: el resultado de cada acción es un mensaje flotante arriba a la derecha (antes, un aviso en la página). */
function useAction(refetch: () => Promise<unknown>) {
    const [busy, setBusy] = useState(false);
    /** Devuelve si la acción se completó. Con `success` en null no avisa: lo hace quien llama. */
    async function action(run: () => Promise<unknown>, success: string | null = 'Operación registrada correctamente.') {
        setBusy(true);
        try { await run(); await refetch(); if (success) showActionToast(success, 'success'); return true; }
        catch (error) { showActionToast(errorText(error), 'error'); return false; }
        finally { setBusy(false); }
    }
    return { busy, action };
}

// ---------- Revisión de pagos ----------

function ReviewSection({ orders, refetch, focus }: { orders: DispatchOrder[]; refetch: () => Promise<unknown>; focus: { id: string; tab: ReviewTab } | null }) {
    const client = useQueryClient();
    const [tab, setTab] = useState<ReviewTab>('PENDING');
    const lists = useMemo(() => ({
        PENDING: sortForTab(orders.filter(order => reviewTab(order) === 'PENDING'), 'PENDING'),
        REVIEWED: sortForTab(orders.filter(order => reviewTab(order) === 'REVIEWED'), 'REVIEWED'),
        CANCELLED: sortForTab(orders.filter(order => reviewTab(order) === 'CANCELLED'), 'CANCELLED'),
    }), [orders]);
    // ECOMM-192: buscador y filtros sobre la pestaña; el cliente se elige entre los de las tres pestañas.
    const [filters, setFilters] = useState<OrderFilters>(EMPTY_FILTERS);
    const tabList = lists[tab];
    const list = useMemo(() => filterOrders(tabList, filters, REVIEW_FIELDS), [tabList, filters]);
    const customers = useMemo(() => customerOptions([...lists.PENDING, ...lists.REVIEWED, ...lists.CANCELLED]), [lists]);
    const [selected, setSelected] = useState(initialOrder);
    useEffect(() => { if (focus) { setTab(focus.tab); setSelected(focus.id); setFilters(EMPTY_FILTERS); } }, [focus?.id, focus?.tab]);
    // Por defecto se muestra el primero de la pestaña (el que llegó antes). ECOMM-192: el pedido elegido sigue a la vista
    // aunque los filtros lo oculten de la lista.
    const order = list.find(item => item.id === selected) ?? tabList.find(item => item.id === selected) ?? list[0];
    // ECOMM-246: el motivo se elige de una lista; con «Otro» se escribe.
    const [reasonChoice, setReasonChoice] = useState('');
    const [otherReason, setOtherReason] = useState('');
    const reason = rejectionReason(reasonChoice, otherReason);
    const clearReason = () => { setReasonChoice(''); setOtherReason(''); };
    // ECOMM-146: el motivo aparece al pulsar un rechazo; luego se confirma. ECOMM-164: «keep» retiene la reserva y
    // «release» cancela el pedido y libera los pares.
    const [rejecting, setRejecting] = useState<RejectMode | null>(null);
    // ECOMM-173: tras «Rechazar y liberar reserva» se pregunta si se reporta al cliente ante el GAD Cevallos.
    const [reportFor, setReportFor] = useState<RejectedPayment | null>(null);
    // ECOMM-175 (B2): solo el administrador del taller reporta; el despachador y el superadministrador no ven el modal.
    const { hasPermissions } = usePermissions();
    const { channels } = useAuth();
    const canReport = hasPermissions(['UpdateSeller']) && !isSuperadmin(channels);
    const { busy, action } = useAction(refetch);
    useEffect(() => { clearReason(); setRejecting(null); }, [order?.id]);
    // ECOMM-191: tiempo, cliente y comprobante en pestañas. Un pedido por pagar abre en «Tiempo»; los demás, en «Comprobante».
    const pendingPayment = order?.state === 'ArrangingPayment';
    const detailTabs = pendingPayment ? DETAIL_TABS : DETAIL_TABS.filter(item => item.id !== 'time');
    const [detailTab, setDetailTab] = useState<DetailTab>('time');
    useEffect(() => { setDetailTab(pendingPayment ? 'time' : 'proof'); }, [order?.id, pendingPayment]);
    const shownTab: DetailTab = detailTabs.some(item => item.id === detailTab) ? detailTab : detailTabs[0].id;
    const detailId = `review-${order?.id ?? ''}`;

    async function upload(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!order) return;
        const form = new FormData(event.currentTarget);
        const file = form.get('file') as File;
        if (!file || file.size > 524288) { await action(async () => { throw new Error('Selecciona un JPG, PNG o PDF de hasta 512 KB.'); }); return; }
        const encoded = await readFile(file);
        await action(() => api.mutate(`mutation Proof($orderId: ID!, $reference: String!, $institution: String!, $amount: Int!, $file: String!) { saveWarehousePaymentProof(orderId: $orderId, reference: $reference, institution: $institution, amount: $amount, file: $file) }`, { orderId: order.id, reference: String(form.get('reference')), institution: String(form.get('institution')), amount: Math.round(Number(form.get('amount')) * 100), file: encoded }));
        await client.invalidateQueries({ queryKey: ['warehouse-proof', order.id] });
    }

    return <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]" data-review-section>
        <aside className="space-y-3">
            <Tabs value={tab} onChange={value => { setTab(value); setSelected(''); setFilters(current => ({ ...current, status: '' })); }} options={[
                { id: 'PENDING', label: 'Por revisar', count: lists.PENDING.length },
                { id: 'REVIEWED', label: 'Revisado', count: lists.REVIEWED.length },
                { id: 'CANCELLED', label: 'Cancelado', count: lists.CANCELLED.length },
            ]} />
            <OrderFiltersBar filters={filters} onChange={setFilters} customers={customers} statuses={statusOptions(tabList, REVIEW_FIELDS.statusOf)}
                statusLabel="Comprobante" dateLabel="Fecha" shown={list.length} total={tabList.length} />
            {list.length
                ? <ul className="max-h-[70vh] space-y-2 overflow-y-auto pr-1" aria-label="Comprobantes" data-review-list>
                    {list.map(item => <OrderCard key={item.id} order={item} selected={item.id === order?.id} onSelect={() => setSelected(item.id)} extra={<>
                        <Badge variant={awaitingReview(item) ? 'destructive' : 'outline'}>{proofLabel(item)}</Badge>
                        <span className="text-xs text-muted-foreground">{item.operation.uploadedAt ? `Llegó ${dateTime(item.operation.uploadedAt)}` : `Pedido ${dateTime(item.placedAt)}`}</span>
                    </>} actions={<PaymentContactChips order={item} />} />)}
                </ul>
                : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{tabList.length ? NO_MATCH : tab === 'PENDING' ? 'No hay comprobantes por revisar.' : 'No hay pedidos en esta pestaña.'}</p>}
        </aside>
        {order ? <div className="min-w-0 space-y-4" data-review-preview={order.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-lg font-semibold">{order.code}</h2>
                <span className="flex flex-wrap gap-1"><Badge variant="secondary">{stateLabel(order.state)}</Badge><Badge variant={awaitingReview(order) ? 'destructive' : 'outline'}>{proofLabel(order)}</Badge></span>
            </div>
            <DetailTabs id={detailId} value={shownTab} options={detailTabs} onChange={setDetailTab} />
            {/* ECOMM-154: el contador (con +10 min, +30 min y +1 h) y la extensión del plazo van arriba del pedido. ECOMM-191: en la pestaña «Tiempo». */}
            {pendingPayment && <DetailPanel id={detailId} tab="time" value={shownTab}>
            {order.state === 'ArrangingPayment' && <ReservationCountdown orderId={order.id} canAddTime />}
            {/* ECOMM-127: con un acuerdo con el comprador, el taller extiende el plazo antes de que venza la reserva. ECOMM-154: va arriba, bajo el contador. */}
            {order.state === 'ArrangingPayment' && <form className="flex flex-wrap items-end gap-3 rounded-md border border-dashed p-4" data-extend-reservation onSubmit={event => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const target = event.currentTarget;
                void action(async () => {
                    await api.mutate(`mutation Extend($id: ID!, $hours: Int!, $reason: String!) { extendWarehouseReservation(orderId: $id, hours: $hours, reason: $reason) }`, { id: order.id, hours: Number(form.get('hours')), reason: String(form.get('agreement')) });
                    target.reset();
                    await client.invalidateQueries({ queryKey: ['reservation-clock'] });
                });
            }}>
                <p className="w-full text-sm font-medium">Extender el plazo de pago <span className="font-normal text-muted-foreground">— solo si lo acordaste con el comprador. Se le avisa por correo.</span></p>
                <label className="text-sm">Nuevo plazo desde ahora<select name="hours" className={field} defaultValue="24">{[2, 6, 12, 24, 48, 72].map(hours => <option key={hours} value={hours}>{hours} horas</option>)}</select></label>
                <label className="min-w-64 flex-1 text-sm">Acuerdo con el comprador<input name="agreement" className={field} required minLength={5} maxLength={300} placeholder="Ej.: paga mañana por transferencia, confirmado por WhatsApp" /></label>
                <Button type="submit" variant="outline" disabled={busy}>Extender plazo</Button>
            </form>}
            </DetailPanel>}
            <DetailPanel id={detailId} tab="customer" value={shownTab}>
                <CustomerInfo order={order} />
            </DetailPanel>
            <DetailPanel id={detailId} tab="proof" value={shownTab}>
                <Section icon={<FileText className="size-4" />} title="Comprobante">
                    <dl className="space-y-1">
                        <Row label="Importe del pedido">{money(order.total, order.currency)}</Row>
                        <Row label="Importe del comprobante">{order.operation.amount != null ? money(order.operation.amount, order.currency) : '—'}</Row>
                        <Row label="Entidad emisora">{order.operation.institution || '—'}</Row>
                        <Row label="Referencia">{order.operation.reference ? <span className="font-mono">{order.operation.reference}</span> : '—'}</Row>
                        <Row label="Enviado">{dateTime(order.operation.uploadedAt)}{order.operation.uploadedBy === 'CUSTOMER' ? ' · por el cliente' : order.operation.uploadedAt ? ' · por el taller' : ''}</Row>
                        {order.operation.reviewedAt && <Row label="Revisado">{dateTime(order.operation.reviewedAt)}</Row>}
                        {order.operation.reason && <Row label="Motivo">{order.operation.reason}</Row>}
                    </dl>
                </Section>
                <Section icon={<FileText className="size-4" />} title="Imagen del comprobante">
                    <ProofViewer key={`${order.id}-${order.operation.uploadedAt ?? ''}`} orderId={order.id} code={order.code} />
                </Section>
            </DetailPanel>
            {awaitingReview(order) && <div className="space-y-3 rounded-md border border-amber-400 p-4" data-review-actions>
                {order.operation.amount != null && order.operation.amount !== order.total && (
                    <p role="alert" className="flex items-start gap-2 rounded-md border border-amber-500 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        El importe del comprobante ({money(order.operation.amount, order.currency)}) no coincide con el importe del pedido ({money(order.total, order.currency)}). Revísalo antes de aprobar el pago.
                    </p>
                )}
                {/* ECOMM-164: las tres decisiones juntas, cada una con su icono y lo que provoca. */}
                {/* ECOMM-169: los tres botones caben en cualquier ancho: en columna cuando el bloque es angosto y en tres columnas
                    cuando hay espacio, con el texto que salta de línea en lugar de salirse del botón. */}
                <div className="@container" data-review-decisions-wrap>
                <div className="grid gap-3 @[46rem]:grid-cols-3" data-review-decisions>
                    {([
                        { mode: 'approve', icon: <CheckCircle2 className="mr-1 size-4" />, label: 'Aprobar pago', hint: 'El pedido pasa a Despacho.', variant: 'default' },
                        { mode: 'keep', icon: <RotateCcw className="mr-1 size-4" />, label: 'Rechazar y retener reserva', hint: 'Los pares siguen reservados y el comprador envía otro comprobante antes del plazo.', variant: 'outline' },
                        { mode: 'release', icon: <XCircle className="mr-1 size-4" />, label: 'Rechazar y liberar reserva', hint: 'Se cancela el pedido de tu taller y se liberan los pares.', variant: 'outline' },
                    ] as const).map(option => (
                        <div key={option.mode} className="flex flex-col gap-1.5" data-review-decision={option.mode}>
                            <Button variant={option.variant} className={`h-auto min-h-9 w-full justify-start whitespace-normal py-2 text-left ${option.mode === 'release' ? 'text-destructive' : ''}`} disabled={busy || (rejecting !== null && rejecting !== option.mode)}
                                aria-pressed={option.mode !== 'approve' ? rejecting === option.mode : undefined}
                                onClick={() => option.mode === 'approve'
                                    ? void action(async () => { await api.mutate(`mutation Approve($id: ID!) { reviewWarehousePayment(orderId: $id, approve: true) }`, { id: order.id }); markHandled(order.id); }, `Pago del pedido ${order.code} aprobado: pasó a Despacho.`)
                                    : setRejecting(option.mode)}>
                                {option.icon}{option.label}
                            </Button>
                            <p className="text-xs text-muted-foreground">{option.hint}</p>
                        </div>
                    ))}
                </div>
                </div>
                {rejecting && <div className={`flex flex-wrap items-end gap-3 rounded-md p-3 ${rejecting === 'release' ? 'bg-destructive/5' : 'bg-amber-50 dark:bg-amber-950/30'}`} data-reject-reason={rejecting}>
                    <label className="min-w-56 flex-1 text-sm">Motivo de rechazo *<select className={field} value={reasonChoice} autoFocus onChange={event => setReasonChoice(event.target.value)}>
                        <option value="" disabled>Elige el motivo</option>
                        {REJECTION_REASONS.map(option => <option key={option} value={option}>{option}</option>)}
                        <option value={OTHER_REASON}>Otro</option>
                    </select></label>
                    {reasonChoice === OTHER_REASON && <label className="w-full text-sm" data-other-reason>Escribe el motivo * <span className="text-xs text-muted-foreground">(al menos {REASON_LIMITS.min} caracteres)</span>
                        <input className={field} value={otherReason} autoFocus required minLength={REASON_LIMITS.min} maxLength={REASON_LIMITS.max} onChange={event => setOtherReason(event.target.value)} />
                    </label>}
                    <Button variant={rejecting === 'release' ? 'destructive' : 'default'} disabled={busy || !reason}
                        onClick={() => void action(async () => {
                            await api.mutate(`mutation Reject($id: ID!, $reason: String!, $keep: Boolean) { reviewWarehousePayment(orderId: $id, approve: false, reason: $reason, keepReservation: $keep) }`, { id: order.id, reason, keep: rejecting === 'keep' });
                            if (rejecting === 'release' && canReport) setReportFor({ code: order.code, customer: order.customer, reason: reason.trim() });
                            setRejecting(null); clearReason();
                        },
                            rejecting === 'keep' ? 'Comprobante rechazado: la reserva sigue vigente y el comprador puede enviar otro.' : 'Comprobante rechazado y reserva liberada.')}>
                        {rejecting === 'keep' ? 'Confirmar y retener reserva' : 'Confirmar y liberar reserva'}
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => { setRejecting(null); clearReason(); }}>Cancelar</Button>
                    <p className="w-full text-xs text-muted-foreground">{rejecting === 'keep'
                        ? 'El comprador recibe el motivo por correo y, en la tienda, un aviso para volver a ingresar sus datos de pago. El plazo de la reserva no cambia: si necesita más tiempo, súmalo arriba.'
                        : `Al rechazar se cancela el pedido de tu taller y se liberan los pares. El comprador recibe el motivo por correo.${canReport ? ' Luego puedes reportarlo ante el GAD Cevallos.' : ''}`}</p>
                </div>}
            </div>}
            {order.state === 'ArrangingPayment' && (!order.operation.status || order.operation.status === 'REJECTED') && <form onSubmit={event => void upload(event)} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
                <p className="text-sm font-medium sm:col-span-2">Registrar un comprobante recibido por otro medio</p>
                <label className="text-sm">Referencia bancaria<input name="reference" className={field} required minLength={3} maxLength={100} /></label><label className="text-sm">Entidad emisora<input name="institution" className={field} required minLength={3} maxLength={150} /></label>
                <label className="text-sm">Importe ({order.currency})<input name="amount" type="number" min="0.01" step="0.01" defaultValue={order.total / 100} key={order.id} className={field} required /></label><label className="text-sm">Comprobante (máximo 512 KB)<input name="file" type="file" accept="image/jpeg,image/png,application/pdf" required className="mt-2 block" /></label><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar comprobante'}</Button>
            </form>}
        </div> : <p className="text-sm text-muted-foreground">Elige un comprobante de la lista.</p>}
        <ReportCustomerDialog payment={reportFor} onClose={() => setReportFor(null)} />
    </div>;
}

// ---------- Despacho ----------

function DispatchSection({ orders, refetch, workshop, focus, onOpenCommunity }: { orders: DispatchOrder[]; refetch: () => Promise<unknown>; workshop: string; focus: { id: string; tab: DispatchTab } | null; onOpenCommunity: () => void }) {
    const [tab, setTab] = useState<DispatchTab>('READY');
    const lists = useMemo(() => ({
        READY: sortReadyToShip(orders.filter(order => dispatchTab(order) === 'READY')),
        SHIPPED: sortForTab(orders.filter(order => dispatchTab(order) === 'SHIPPED'), 'REVIEWED'),
    }), [orders]);
    // ECOMM-192: buscador y filtros sobre la pestaña; el cliente se elige entre los de ambas pestañas.
    const [filters, setFilters] = useState<OrderFilters>(EMPTY_FILTERS);
    const tabList = lists[tab];
    const fields = DISPATCH_FIELDS[tab];
    const list = useMemo(() => filterOrders(tabList, filters, fields), [tabList, filters, fields]);
    const customers = useMemo(() => customerOptions([...lists.READY, ...lists.SHIPPED]), [lists]);
    const [selected, setSelected] = useState(initialOrder);
    useEffect(() => { if (focus) { setTab(focus.tab); setSelected(focus.id); setFilters(EMPTY_FILTERS); } }, [focus?.id, focus?.tab]);
    // ECOMM-192: el pedido recién despachado sigue a la vista en «Despachados» aunque los filtros lo oculten de la lista.
    const order = list.find(item => item.id === selected) ?? tabList.find(item => item.id === selected) ?? list[0];
    return <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]" data-dispatch-section>
        <aside className="space-y-3">
            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-xs">
                {([['READY', 'Por despachar'], ['SHIPPED', 'Despachados']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setSelected(''); setFilters(current => ({ ...current, status: '' })); }}
                    className={`rounded px-2 py-1.5 font-medium ${tab === id ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{label} <span className="tabular-nums">({lists[id].length})</span></button>)}
            </div>
            <OrderFiltersBar filters={filters} onChange={setFilters} customers={customers} statuses={statusOptions(tabList, fields.statusOf)}
                statusLabel={fields.statusLabel} dateLabel={fields.dateLabel} shown={list.length} total={tabList.length} />
            {list.length
                ? <ul className="max-h-[70vh] space-y-2 overflow-y-auto pr-1" aria-label="Pedidos para despachar">{list.map(item => <OrderCard key={item.id} order={item} selected={item.id === order?.id} onSelect={() => setSelected(item.id)} extra={<>
                    {/* ECOMM-190: pedido del envío comunitario, entregado o por entregar al almacén de turno. */}
                    {tab === 'READY' && item.community?.status === 'PENDING' && (item.community.handedOver
                        ? <Badge className="bg-emerald-700 text-white hover:bg-emerald-700" data-handed-over>{item.community.isConsolidator ? 'Listo para el envío' : 'Entregado al turno'}</Badge>
                        : <Badge variant="outline"><Users className="mr-1 size-3" aria-hidden="true" />Envío comunitario</Badge>)}
                    {tab === 'READY' && !item.community?.handedOver && (isPicked(item)
                        ? <Badge className="bg-emerald-700 text-white hover:bg-emerald-700" data-picked>Listo</Badge>
                        : <Badge variant="outline">{item.picking?.scanned ? `Alistando ${item.picking.scanned}/${item.picking.total}` : 'Por alistar'}</Badge>)}
                    {tab === 'SHIPPED' && <Badge variant="secondary">{stateLabel(item.state)}</Badge>}
                    {item.operation.delivery && <Badge variant="outline">{item.operation.delivery.carrier} · {item.operation.delivery.trackingCode}</Badge>}
                    {/* ECOMM-146: fecha del despacho en las tarjetas de «Despachados». */}
                    {tab === 'SHIPPED' && item.operation.delivery?.date && <span className="inline-flex basis-full items-center gap-1 pt-1 text-xs text-muted-foreground" data-dispatch-date>
                        <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />Despachado el {dateTime(item.operation.delivery.date)}
                    </span>}
                </>} />)}</ul>
                : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{tabList.length ? NO_MATCH : tab === 'READY' ? 'No hay pedidos pagados por despachar.' : 'Aún no despachaste pedidos.'}</p>}
        </aside>
        {order ? <DispatchPanel key={order.id} order={order} refetch={refetch} workshop={workshop} onDispatched={() => { setTab('SHIPPED'); setSelected(order.id); }} onOpenCommunity={onOpenCommunity} /> : <p className="text-sm text-muted-foreground">Elige un pedido de la lista.</p>}
    </div>;
}

function DispatchPanel({ order, refetch, workshop, onDispatched, onOpenCommunity }: { order: DispatchOrder; refetch: () => Promise<unknown>; workshop: string; onDispatched: () => void; onOpenCommunity: () => void }) {
    const client = useQueryClient();
    const details = useQuery({ queryKey: ['warehouse-dispatch-details', order.id], queryFn: () => api.query<{ warehouseDispatchDetails: DispatchDetails }>(detailsQuery, { id: order.id }) });
    const info = details.data?.warehouseDispatchDetails;
    const delivery = order.operation.delivery;
    const { busy, action } = useAction(async () => { await refetch(); await client.invalidateQueries({ queryKey: ['warehouse-dispatch-details', order.id] }); });
    const [carrierId, setCarrierId] = useState('');
    const [carrierName, setCarrierName] = useState('');
    const [tracking, setTracking] = useState('');
    const [cost, setCost] = useState('');
    const [value, setValue] = useState('');
    const [weight, setWeight] = useState('');
    const [send, setSend] = useState(true);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [removingDocument, setRemovingDocument] = useState<DocumentRow | null>(null);
    const initialized = useRef(false);
    // Precarga con lo que eligió el comprador en el checkout.
    useEffect(() => {
        if (!info || initialized.current) return;
        initialized.current = true;
        const chosen = info.carriers.find(item => item.id === info.shipping?.carrierId);
        setCarrierId(chosen?.id ?? (info.carriers[0]?.id ?? ''));
        setCarrierName(chosen?.name ?? info.shipping?.carrier ?? info.carriers[0]?.name ?? '');
        setCost(info.shipping?.price != null ? (info.shipping.price / 100).toFixed(2) : '');
        setValue((info.packageValue / 100).toFixed(2));
        setWeight(info.shipping?.weightKg ? kgToLb(info.shipping.weightKg).toFixed(2) : '');
    }, [info]);
    // ECOMM-190: en un envío comunitario pendiente, el taller entrega al almacén de turno solo con su factura.
    const handover = info?.community?.status === 'PENDING' && !delivery ? info.community : null;
    const kinds = handover ? (['FACTURA'] as const) : DOCUMENT_KINDS;
    // ECOMM-180: documentos obligatorios que aún no se adjuntan.
    const missingDocuments = kinds.filter(kind => !(info?.documents ?? []).some(item => item.kind === kind));
    const cents = (text: string) => text.trim() ? Math.round(Number(text.replace(',', '.')) * 100) : null;

    async function dispatch(event: FormEvent) {
        event.preventDefault();
        const pounds = Number(weight.replace(',', '.'));
        const done = await action(async () => {
            await api.mutate(`mutation Dispatch($id: ID!, $carrier: String!, $tracking: String!, $details: WarehouseDispatchInput) { dispatchWarehouseOrder(orderId: $id, carrier: $carrier, trackingCode: $tracking, details: $details) }`, {
                id: order.id, carrier: carrierName, tracking,
                details: { carrierId: carrierId || null, shippingCost: cents(cost), packageValue: cents(value), weightKg: weight.trim() && Number.isFinite(pounds) ? lbToKg(pounds) : null, sendToCustomer: send },
            });
        }, null);
        // ECOMM-146: aviso visible aunque la lista cambie, y el pedido queda abierto en «Despachados».
        if (done) {
            toast.success(`Pedido ${order.code} despachado correctamente`, { description: `${carrierName} · guía ${tracking}${send ? ' · se avisó al cliente por correo' : ''}` });
            onDispatched();
        }
    }
    async function addDocument(kind: DocumentRow['kind'], file: File | undefined) {
        if (!file) return;
        if (file.size > 1024 * 1024) { await action(async () => { throw new Error('Cada documento admite hasta 1 MB.'); }); return; }
        const encoded = await readFile(file);
        await action(() => api.mutate(`mutation AddDocument($id: ID!, $kind: String!, $name: String!, $file: String!) { addWarehouseDispatchDocument(orderId: $id, kind: $kind, fileName: $name, file: $file) { id } }`, { id: order.id, kind, name: file.name, file: encoded }), `${DOCUMENT_LABELS[kind]} adjuntada.`);
    }
    async function openDocument(document: DocumentRow) {
        await action(async () => {
            const data = await api.query<{ warehouseDispatchDocument: string }>(`query DispatchDocument($id: ID!) { warehouseDispatchDocument(id: $id) }`, { id: document.id });
            const blob = await (await fetch(data.warehouseDispatchDocument)).blob();
            const url = URL.createObjectURL(blob);
            const link = window.document.createElement('a'); link.href = url; link.download = document.fileName; link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        }, 'Documento descargado.');
    }
    /** Nota de entrega en PDF con pdfcn sobre Forme (ECOMM-86). */
    async function deliveryPdf() {
        if (!delivery) return;
        setPdfBusy(true);
        try {
            const blob = await renderPdfBlob(<DeliveryNotePdf note={{
                code: delivery.code, date: delivery.date.slice(0, 10), workshop,
                order: { code: order.code, customer: order.customer, email: order.email, address: deliveryAddress(order.address), total: money(order.total, order.currency) },
                carrier: delivery.carrier, trackingCode: delivery.trackingCode,
                lines: order.lines.map(line => ({ sku: line.sku, name: line.name, quantity: line.quantity, total: money(line.total, order.currency) })),
            }} />);
            downloadPdf(blob, `${delivery.code}.pdf`);
        } catch (error) { await action(async () => { throw new Error(`No se pudo generar la nota de entrega: ${errorText(error)}`); }); }
        finally { setPdfBusy(false); }
    }

    // ECOMM-180: antes del formulario de despacho, porque los tres documentos son obligatorios para confirmarlo.
    const documentsSection = <>
        <Section icon={<FileText className="size-4" />} title={handover ? 'Factura electrónica para el almacén de turno' : 'Guías de remisión y de envío, y factura electrónica'}>
        {/* ECOMM-148: un documento de cada tipo. Para cambiarlo, se quita el anterior y se adjunta el nuevo. */}
        <ul className="divide-y rounded-md border text-sm" data-dispatch-documents>
            {kinds.map(kind => {
                const document = (info?.documents ?? []).find(item => item.kind === kind);
                return <li key={kind} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-document-slot={kind}>
                    <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-1.5 font-medium">{DOCUMENT_LABELS[kind]}{!document && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-950 dark:bg-amber-950/60 dark:text-amber-200">Obligatorio</span>}</span>
                        {document
                            ? <button type="button" className="text-left text-xs underline" onClick={() => void openDocument(document)}><span className="break-all">{document.fileName}</span> ({Math.ceil(document.size / 1024)} KB)</button>
                            : <span className="text-xs text-muted-foreground">Sin adjuntar · {kind === 'FACTURA' ? 'PDF (RIDE) o XML del SRI' : 'PDF, PNG o JPG'}</span>}
                    </span>
                    {document
                        ? <Button type="button" variant="ghost" size="sm" aria-label={`Quitar ${document.fileName}`} disabled={busy} onClick={() => setRemovingDocument(document)}><Trash2 className="mr-1 size-4" />Quitar</Button>
                        : <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring focus-within:ring-2 focus-within:ring-ring">
                            <Upload className="size-4" />Adjuntar
                            <input type="file" className="sr-only" accept={kind === 'FACTURA' ? 'application/pdf,.xml,application/xml,text/xml' : 'application/pdf,image/png,image/jpeg'} disabled={busy}
                                onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void addDocument(kind, file); }} />
                        </label>}
                </li>;
            })}
        </ul>
        <p className="text-xs text-muted-foreground">{handover
            ? (handover.isConsolidator
                ? 'Las guías y la factura del envío se adjuntan en la pestaña Envío comunitario. Hasta 1 MB. Con los pares listos para el envío, la factura no se puede quitar.'
                : `Las guías las adjunta ${handover.consolidator}, que despacha el envío. Hasta 1 MB. Con los pares entregados, la factura no se puede quitar.`)
            : 'Los tres son obligatorios para despachar. Uno de cada tipo, de hasta 1 MB. Para cambiar un documento, quítalo y adjunta el nuevo.'}</p>
    </Section>
    </>;
    return <div className="min-w-0 space-y-4" data-dispatch-panel={order.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-lg font-semibold">{order.code}</h2>
            <Badge variant="secondary">{stateLabel(order.state)}</Badge>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
            <CustomerInfo order={order} />
            <Section icon={<Package className="size-4" />} title="Paquete">
                <ul className="space-y-1 text-sm">{order.lines.map(line => <li key={line.id} className="flex justify-between gap-3"><span className="min-w-0 break-words">{line.quantity} × {line.name} <span className="font-mono text-xs text-muted-foreground">{line.sku}</span></span><span className="shrink-0 tabular-nums">{money(line.total, order.currency)}</span></li>)}</ul>
                {info?.shipping && <p className="text-xs text-muted-foreground">El comprador eligió {info.shipping.carrier ?? 'un transportista'}{info.shipping.price != null ? ` (${money(info.shipping.price, order.currency)})` : ''}{info.shipping.community ? ` · envío comunitario${info.shipping.consolidator ? `, lo consolida ${info.shipping.consolidator}` : ''}` : ''}.</p>}
            </Section>
        </div>
        {!delivery && documentsSection}
        {handover && <HandoverPanel orderId={order.id} community={handover} picked={isPicked(order)} invoice={missingDocuments.length === 0} busy={busy} action={action} onOpenCommunity={onOpenCommunity} />}
        {!delivery && !handover && <form onSubmit={event => void dispatch(event)} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2" data-dispatch-form>
            <p className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><Truck className="size-4 text-muted-foreground" />Datos del despacho</p>
            <label className="text-sm">Transportista
                <select className={field} value={carrierId} onChange={event => { const nextId = event.target.value; const chosen = info?.carriers.find(item => item.id === nextId); setCarrierId(nextId); setCarrierName(nextId ? (chosen?.name ?? '') : ''); }}>
                    {(info?.carriers ?? []).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    <option value="">Otro (escríbelo)</option>
                </select>
            </label>
            {!carrierId && <label className="text-sm">Nombre del transportista<input className={field} value={carrierName} onChange={event => setCarrierName(event.target.value)} required minLength={3} maxLength={150} /></label>}
            <label className="text-sm">Número de guía<input className={field} value={tracking} onChange={event => setTracking(event.target.value)} required minLength={3} maxLength={100} /></label>
            <label className="text-sm">Costo del envío ($)<input className={field} inputMode="decimal" value={cost} onChange={event => setCost(event.target.value)} placeholder="0.00" /></label>
            <label className="text-sm">Valor del paquete ($)<input className={field} inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} placeholder="0.00" /></label>
            <label className="text-sm">Peso del paquete (lb)<input className={field} type="number" min="0.1" step="0.01" value={weight} onChange={event => setWeight(event.target.value)} placeholder="2.20" /></label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={send} onChange={event => setSend(event.target.checked)} />Enviar al cliente por correo los datos del despacho y los documentos adjuntos</label>
            {info && missingDocuments.length > 0 && <p role="status" className="flex items-start gap-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-sm sm:col-span-2" data-missing-documents>
                <FileText className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Para despachar, adjunta {missingDocuments.map(kind => DOCUMENT_LABELS[kind].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1')} en el bloque de documentos.</span>
            </p>}
            <Button type="submit" disabled={busy || !info || missingDocuments.length > 0} className="sm:col-span-2">{busy ? 'Despachando…' : 'Confirmar despacho'}</Button>
            <p className="text-xs text-muted-foreground sm:col-span-2">El despacho exige que todos los pares estén escaneados en Alistamiento.</p>
        </form>}
        {delivery && <Section icon={<Truck className="size-4" />} title="Despacho registrado">
            <dl className="space-y-1">
                <Row label="Transportista">{delivery.carrier}</Row>
                <Row label="Número de guía">{delivery.trackingUrl ? <a className="font-mono underline" href={delivery.trackingUrl} target="_blank" rel="noreferrer">{delivery.trackingCode}</a> : <span className="font-mono">{delivery.trackingCode}</span>}</Row>
                <Row label="Fecha">{dateTime(delivery.date)}</Row>
                {delivery.shippingCost != null && <Row label="Costo del envío">{money(delivery.shippingCost, order.currency)}</Row>}
                {delivery.packageValue != null && <Row label="Valor del paquete">{money(delivery.packageValue, order.currency)}</Row>}
                {delivery.weightKg != null && <Row label="Peso">{kgToLb(delivery.weightKg).toFixed(2)} lb ({delivery.weightKg.toFixed(2)} kg)</Row>}
                <Row label="Enviado al cliente">{delivery.sentToCustomerAt ? `${dateTime(delivery.sentToCustomerAt)} · ${delivery.sentDocuments ?? 0} documento(s)` : 'Aún no'}</Row>
            </dl>
            <div className="flex flex-wrap gap-2 pt-2">
                <Button onClick={() => void deliveryPdf()} disabled={pdfBusy} variant="outline">{pdfBusy ? 'Generando nota de entrega…' : 'Descargar nota de entrega PDF'}</Button>
                <Button onClick={() => void action(() => api.mutate(`mutation SendDocuments($id: ID!) { sendWarehouseDispatchDocuments(orderId: $id) }`, { id: order.id }), 'Enviamos al cliente los datos del despacho y los documentos.')} disabled={busy}><Send className="mr-1 size-4" />Enviar al cliente</Button>
            </div>
        </Section>}
        {delivery && documentsSection}
        {order.state === 'PaymentSettled' && !delivery && !handover && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="size-4" />Los documentos que adjuntes antes de despachar se envían con el aviso al cliente.</p>}
        <ConfirmDialog
            open={Boolean(removingDocument)}
            onOpenChange={open => { if (!open) setRemovingDocument(null); }}
            title="Quitar documento adjunto"
            description={removingDocument ? `Se quitará ${DOCUMENT_LABELS[removingDocument.kind]} (${removingDocument.fileName}). Luego podrás adjuntar un archivo nuevo.` : ''}
            confirmLabel={busy ? 'Quitando…' : 'Quitar documento'}
            variant="destructive"
            busy={busy}
            onConfirm={async () => {
                if (!removingDocument) return;
                const target = removingDocument;
                const done = await action(() => api.mutate(`mutation RemoveDocument($id: ID!) { removeWarehouseDispatchDocument(id: $id) }`, { id: target.id }), `${DOCUMENT_LABELS[target.kind]} quitada.`);
                if (done) setRemovingDocument(null);
            }}
        />
    </div>;
}

/**
 * ECOMM-190: el pedido va en el envío comunitario. Con el pago confirmado, todos los pares escaneados y la factura, el
 * taller registra que entregó sus pares al almacén de turno; hasta el despacho puede deshacerlo. ECOMM-193: si este
 * almacén es el de turno, sus pares no se le entregan: los marca listos para el envío y lo despacha en «Envío comunitario».
 */
function HandoverPanel({ orderId, community, picked, invoice, busy, action, onOpenCommunity }: {
    orderId: string; community: Community; picked: boolean; invoice: boolean; busy: boolean; onOpenCommunity: () => void;
    action: (run: () => Promise<unknown>, success?: string | null) => Promise<boolean>;
}) {
    const mutation = `mutation HandOver($id: ID!, $handedOver: Boolean!) { handOverWarehouseCommunityOrder(orderId: $id, handedOver: $handedOver) }`;
    const own = community.isConsolidator;
    const toCommunity = own && <Button type="button" variant="outline" onClick={onOpenCommunity}>
        <Truck className="mr-1 size-4" />Ir a Envío comunitario
    </Button>;
    if (community.handedOver) return <Section icon={<Users className="size-4" />} title={own ? 'Listo para el envío comunitario' : 'Entregado al almacén de turno'}>
        <p className="flex items-start gap-2 text-sm" data-handed-over-panel><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            {own
                ? 'Tus pares y su factura están listos en el envío que consolidas. Despacha el envío en la pestaña Envío comunitario.'
                : `Entregaste tus pares y tu factura a ${community.consolidator}. El pedido queda despachado cuando el almacén de turno confirme el envío.`}</p>
        <div className="flex flex-wrap gap-2">
            {toCommunity}
            <Button type="button" variant="outline" disabled={busy} onClick={() => void action(() => api.mutate(mutation, { id: orderId, handedOver: false }), own ? 'Tus pares vuelven a quedar por marcar como listos.' : 'Entrega deshecha: el pedido vuelve a quedar por entregar.')}>
                <RotateCcw className="mr-1 size-4" />{own ? 'Quitar de listos' : 'Deshacer entrega'}
            </Button>
        </div>
    </Section>;
    const missing = [!picked && 'escanear todos los pares en Alistamiento', !invoice && 'adjuntar tu factura electrónica'].filter(Boolean) as string[];
    return <Section icon={<Users className="size-4" />} title={own ? 'Tus pares en el envío que consolidas' : 'Entrega al almacén de turno'}>
        <p className="text-sm" data-handover-panel>{own
            ? <>Este pedido va en el envío comunitario que consolidas. No lo despaches por separado: márcalo como listo con tu factura y despacha todo junto en la pestaña <strong>Envío comunitario</strong>.</>
            : <>Este pedido va en el envío comunitario. No lo despaches por separado: entrega tus pares y tu factura a <strong>{community.consolidator}</strong>, que despacha un solo paquete al cliente.</>}</p>
        {missing.length > 0 && <p role="status" className="flex items-start gap-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{own ? 'Antes de marcarlo como listo' : 'Antes de entregar'}, falta {missing.join(' y ')}.</p>}
        <div className="flex flex-wrap gap-2">
            <Button type="button" aria-busy={busy} disabled={missing.length > 0} onClick={() => { if (!busy) void action(() => api.mutate(mutation, { id: orderId, handedOver: true }), own ? 'Tus pares quedan listos para el envío comunitario.' : `Pares entregados a ${community.consolidator}.`); }}>
                <Users className="mr-1 size-4" />{own ? 'Marcar listo para el envío' : 'Registrar entrega al almacén de turno'}
            </Button>
            {toCommunity}
        </div>
    </Section>;
}
