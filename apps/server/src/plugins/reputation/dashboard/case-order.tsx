import { api, Badge, Button, useQuery } from '@vendure/dashboard';
import { FileText, History, MessagesSquare, Package } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ShoeThumb } from '../../shared/dashboard/shoe-thumb';
import { dateTime, errorText } from './reputation-api';

type CaseOrderLine = {
    id: string; quantity: number; unitPrice: number; total: number;
    product: { sku: string; productName: string; variantName: string; attributes: { talla: string; color: string; capellada: string; suela: string }; featuredAsset: { preview: string } | null } | null;
};
type CaseOrderData = {
    placedAt: string | null; reservationExpiresAt: string | null; cancelledAt: string | null; cancelReason: string | null; currencyCode: string | null; couponCodes: string[];
    customerPhone: string | null; destination: string | null; lines: CaseOrderLine[]; subtotal: number; shipping: number; discount: number; total: number;
    evidence: Record<string, unknown>; hasProof: boolean; customerPaidOrders: number; customerRejectedProofs: number; workshopReviewedProofs: number; workshopRejectedProofs: number; workshopUpheldClaims: number;
    related: { kind: 'REPORT' | 'CLAIM'; status: 'OPEN' | 'DECIDED'; description: string; decisionLabel: string | null } | null;
};

const orderQuery = `query ReputationCaseOrder($id: ID!) { reputationCaseOrder(id: $id) {
    placedAt reservationExpiresAt cancelledAt cancelReason currencyCode couponCodes customerPhone destination subtotal shipping discount total evidence hasProof
    customerPaidOrders customerRejectedProofs workshopReviewedProofs workshopRejectedProofs workshopUpheldClaims related { kind status description decisionLabel }
    lines { id quantity unitPrice total product { sku productName variantName attributes { talla color capellada suela } featuredAsset { preview } } }
} }`;
const proofQuery = `query ReputationCaseProof($id: ID!) { reputationCaseProof(id: $id) }`;

const STATES: Record<string, string> = {
    ArrangingPayment: 'Pendiente de pago', PaymentAuthorized: 'Pago autorizado', PaymentSettled: 'Pago confirmado', PartiallyShipped: 'Despacho parcial',
    Shipped: 'Despachado', PartiallyDelivered: 'Entrega parcial', Delivered: 'Entregado', Cancelled: 'Cancelado',
};
const PROOF_STATUS: Record<string, string> = { PENDING: 'Por revisar', APPROVED: 'Aprobado por el taller', REJECTED: 'Rechazado por el taller' };
const money = (cents: unknown, currency: string | null) => typeof cents === 'number'
    ? new Intl.NumberFormat('es-EC', { style: 'currency', currency: currency || 'USD' }).format(cents / 100) : '—';

export function Fact({ label, children }: { label: string; children: ReactNode }) {
    return <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-right font-medium">{children}</dd></div>;
}

function Block({ icon, title, children, ...props }: { icon: ReactNode; title: string; children: ReactNode; className?: string }) {
    return <section {...props} className={`min-w-0 space-y-2 rounded-md border p-3 ${props.className ?? ''}`}>
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">{icon}{title}</h4>
        {children}
    </section>;
}

/** Imagen o PDF del comprobante. Puede pesar hasta 512 KB, así que se pide cuando el caso está a la vista. */
function CaseProof({ id, code }: { id: string; code: string }) {
    const proof = useQuery({ queryKey: ['reputation-case-proof', id], queryFn: async () => ((await api.query(proofQuery, { id })) as { reputationCaseProof: string }).reputationCaseProof, retry: false });
    const [url, setUrl] = useState('');
    const data = proof.data ?? '';
    useEffect(() => {
        if (!data) return;
        let revoke = '';
        void fetch(data).then(response => response.blob()).then(blob => { revoke = URL.createObjectURL(blob); setUrl(revoke); });
        return () => { if (revoke) URL.revokeObjectURL(revoke); setUrl(''); };
    }, [data]);
    if (proof.isLoading) return <p className="text-sm text-muted-foreground">Cargando comprobante…</p>;
    if (proof.error || !data) return <p className="text-sm text-muted-foreground">{errorText(proof.error, 'Sin comprobante.')}</p>;
    const pdf = data.startsWith('data:application/pdf');
    return <div className="space-y-2" data-case-proof>
        {url && (pdf
            ? <iframe src={url} title={`Comprobante del pedido ${code}`} className="h-96 w-full rounded-md border bg-white" />
            : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Comprobante del pedido ${code}`} className="max-h-96 w-full rounded-md border bg-white object-contain" /></a>)}
        {url && <a className="inline-flex min-h-6 items-center text-sm text-primary underline" href={url} download={`comprobante-${code}.${pdf ? 'pdf' : data.startsWith('data:image/png') ? 'png' : 'jpg'}`}>Descargar comprobante</a>}
    </div>;
}

function CaseLines({ order }: { order: CaseOrderData }) {
    if (!order.lines.length) return <p className="text-sm text-muted-foreground">El pedido no tiene productos registrados.</p>;
    return <>
        <ul className="divide-y" data-case-lines>
            {order.lines.map(line => {
                const name = line.product?.productName || line.product?.variantName || 'Producto';
                const { talla, color, capellada, suela } = line.product?.attributes ?? { talla: '', color: '', capellada: '', suela: '' };
                const features = [talla && `Talla ${talla}`, color, capellada && `Capellada ${capellada}`, suela && `Suela ${suela}`].filter(Boolean).join(' · ');
                return <li key={line.id} className="flex items-start gap-3 py-2 text-sm">
                    <ShoeThumb src={line.product?.featuredAsset?.preview} alt={name} size="lg" />
                    <div className="min-w-0 flex-1">
                        <p className="font-medium">{name}</p>
                        <p className="text-xs text-muted-foreground">{features || line.product?.variantName}</p>
                        <p className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{line.product?.sku}</p>
                    </div>
                    <p className="shrink-0 text-right tabular-nums"><span className="block font-medium">{money(line.total, order.currencyCode)}</span>
                        <span className="text-xs text-muted-foreground">{line.quantity} × {money(line.unitPrice, order.currencyCode)}</span></p>
                </li>;
            })}
        </ul>
        <dl className="space-y-1 border-t pt-2">
            <Fact label="Productos">{money(order.subtotal, order.currencyCode)}</Fact>
            {order.shipping > 0 && <Fact label="Envío">{money(order.shipping, order.currencyCode)}</Fact>}
            {order.discount > 0 && <Fact label={`Descuento${order.couponCodes.length ? ` (${order.couponCodes.join(', ')})` : ''}`}>−{money(order.discount, order.currencyCode)}</Fact>}
            <Fact label="Total del pedido">{money(order.total, order.currencyCode)}</Fact>
        </dl>
    </>;
}

function CaseOrderBlocks({ id, code, state }: { id: string; code: string; state: string | null }) {
    const result = useQuery({ queryKey: ['reputation-case-order', id], queryFn: async () => ((await api.query(orderQuery, { id })) as { reputationCaseOrder: CaseOrderData }).reputationCaseOrder });
    if (result.isLoading) return <p className="text-sm text-muted-foreground">Cargando el pedido y el comprobante…</p>;
    if (result.error || !result.data) return <p role="alert" className="text-sm text-destructive">{errorText(result.error, 'No se pudo cargar el pedido del caso.')}</p>;
    const order = result.data, evidence = order.evidence ?? {};
    const mismatch = typeof evidence.amount === 'number' && evidence.amount !== order.total;
    const icon = 'size-3.5';
    return <div className="grid gap-3 lg:grid-cols-2" data-case-order={id}>
        <Block icon={<FileText className={icon} aria-hidden="true" />} title="Evidencia del comprobante">
            {order.hasProof || evidence.uploadedAt ? <dl className="space-y-1" data-case-evidence>
                <Fact label="Importe del comprobante">{money(evidence.amount, order.currencyCode)}{mismatch ? ' · no coincide con el pedido' : ''}</Fact>
                <Fact label="Entidad emisora">{String(evidence.institution ?? '—')}</Fact>
                <Fact label="Referencia"><span className="font-mono">{String(evidence.reference ?? '—')}</span></Fact>
                <Fact label="Enviado">{dateTime(evidence.uploadedAt as string | undefined)}{evidence.uploadedBy === 'CUSTOMER' ? ' · por el cliente' : ''}</Fact>
                {Boolean(evidence.status) && <Fact label="Estado">{PROOF_STATUS[String(evidence.status)] ?? String(evidence.status)}</Fact>}
                {Boolean(evidence.reviewedAt) && <Fact label="Revisado">{dateTime(evidence.reviewedAt as string)}</Fact>}
                {Boolean(evidence.rejectionReason) && <Fact label="Motivo del rechazo">{String(evidence.rejectionReason)}</Fact>}
            </dl> : <p className="text-sm text-muted-foreground">El cliente no envió un comprobante para este pedido.</p>}
            {order.hasProof && <CaseProof id={id} code={code} />}
        </Block>
        <div className="min-w-0 space-y-3">
            <Block icon={<Package className={icon} aria-hidden="true" />} title="Productos del pedido"><CaseLines order={order} /></Block>
            <Block icon={<History className={icon} aria-hidden="true" />} title="Datos para decidir">
                <dl className="space-y-1">
                    <Fact label="Estado del pedido">{state ? STATES[state] ?? state : '—'}</Fact>
                    <Fact label="Pedido realizado">{dateTime(order.placedAt)}</Fact>
                    {order.reservationExpiresAt && <Fact label="Plazo para pagar">{dateTime(order.reservationExpiresAt)}</Fact>}
                    {order.cancelledAt && <Fact label="Cancelado">{dateTime(order.cancelledAt)}{order.cancelReason && order.cancelReason !== evidence.rejectionReason ? ` · ${order.cancelReason}` : ''}</Fact>}
                    {order.customerPhone && <Fact label="Teléfono del cliente">{order.customerPhone}</Fact>}
                    {order.destination && <Fact label="Entrega en">{order.destination}</Fact>}
                    <Fact label="Pedidos pagados del cliente">{order.customerPaidOrders}</Fact>
                    <Fact label="Comprobantes rechazados al cliente">{order.customerRejectedProofs}</Fact>
                    <Fact label="Comprobantes rechazados por el taller">{order.workshopRejectedProofs} de {order.workshopReviewedProofs} revisados</Fact>
                    <Fact label="Reclamos que perdió el taller">{order.workshopUpheldClaims}</Fact>
                </dl>
            </Block>
            {order.related && <Block icon={<MessagesSquare className={icon} aria-hidden="true" />} title={order.related.kind === 'REPORT' ? 'Reporte del taller por este pedido' : 'Reclamo del cliente por este pedido'}>
                <p className="whitespace-pre-line text-sm">{order.related.description}</p>
                <Badge variant="outline">{order.related.decisionLabel ?? 'Por decidir'}</Badge>
            </Block>}
        </div>
    </div>;
}

/**
 * ECOMM-246: pedido y comprobante de un caso. Un caso por decidir los muestra solos al llegar a la pantalla; uno
 * decidido, al pedirlos.
 */
export function CaseOrder({ id, code, state, open }: { id: string; code: string; state: string | null; open: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const element = ref.current;
        if (!open || shown || !element) return;
        const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) setShown(true); }, { rootMargin: '200px' });
        observer.observe(element);
        return () => observer.disconnect();
    }, [open, shown]);
    return <div ref={ref} className={open && !shown ? 'min-h-96' : undefined}>
        {shown ? <CaseOrderBlocks id={id} code={code} state={state} />
            : !open && <Button type="button" size="sm" variant="outline" onClick={() => setShown(true)}><FileText className="mr-1 size-4" aria-hidden="true" />Ver pedido y comprobante</Button>}
    </div>;
}
