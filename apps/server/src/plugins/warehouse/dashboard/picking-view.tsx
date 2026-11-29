import { api, Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard, useChannel, useQueryClient } from '@vendure/dashboard';
import { useEffect, useMemo, useState } from 'react';
import { Check, QrCode, Search, XCircle } from 'lucide-react';
import { matchesPickOrder, PICK_STATUS_LABELS, pickSummary, pickTarget, sortPickOrders, type PickStatus } from './pick-orders';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { showActionToast } from '../../shared/dashboard/action-toast';
import {
    fieldClass,
    lookupScan,
    messageOf,
    pickQuery,
    scanMutation,
    useWarehouseQuery,
    type PickOrder,
} from './warehouse-queries';

/** ECOMM-149: pares de un pedido por estado, para la tarjeta. */
const STATUS_STYLES: Record<PickStatus, string> = {
    READY: 'bg-emerald-700 text-white',
    IN_PROGRESS: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
    PENDING: 'bg-muted text-foreground',
    BLOCKED: 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200',
};

function PickCard({ order, selected, onSelect, onScan }: { order: PickOrder; selected: boolean; onSelect: () => void; onScan: () => void }) {
    const summary = pickSummary(order);
    const products = [...new Set(order.lines.map(line => line.productName || line.sku))];
    return <li className={`flex items-stretch gap-2 rounded-lg border bg-card transition ${selected ? 'border-primary ring-2 ring-primary/30' : 'hover:border-primary/50'}`} data-pick-order={order.code}>
        <button type="button" onClick={onSelect} aria-pressed={selected} className="min-w-0 flex-1 space-y-2 p-3 text-left">
            <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold">{order.code}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[summary.status]}`} data-pick-status={summary.status}>
                    {summary.status === 'IN_PROGRESS' ? `${PICK_STATUS_LABELS.IN_PROGRESS} ${summary.scanned}/${summary.pairs}` : PICK_STATUS_LABELS[summary.status]}
                </span>
            </span>
            <span className="block truncate text-xs text-muted-foreground" title={products.join(', ')}>{products.join(', ')}</span>
            <span className="flex items-center gap-2 text-xs">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${summary.percent}%` }} /></span>
                <span className="tabular-nums text-muted-foreground">{summary.scanned}/{summary.pairs} pares</span>
            </span>
        </button>
        <button type="button" onClick={onScan} disabled={summary.status === 'READY' || summary.status === 'BLOCKED'} aria-label={`Escanear pares del pedido ${order.code} con la cámara`}
            title={summary.status === 'READY' ? 'Pedido alistado' : summary.status === 'BLOCKED' ? 'Regulariza las perchas antes de alistar' : 'Escanear con la cámara'}
            className="flex w-14 shrink-0 items-center justify-center rounded-r-lg border-l text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent">
            <QrCode className="size-6" aria-hidden="true" />
        </button>
    </li>;
}

function PickDetail({ order, fixed, onFix, code, onCode, busy, rejected, onSubmit, onCamera }: {
    order: PickOrder;
    fixed: { lineId: string; shelfId: string } | null;
    onFix: (value: { lineId: string; shelfId: string } | null) => void;
    code: string;
    onCode: (value: string) => void;
    busy: boolean;
    rejected: string;
    onSubmit: () => void;
    onCamera: () => void;
}) {
    const summary = pickSummary(order);
    return <Card data-pick-detail>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
            <div>
                <CardTitle>Pedido {order.code}</CardTitle>
                <p className="text-sm text-muted-foreground">{summary.scanned} de {summary.pairs} pares validados</p>
            </div>
            <Button type="button" onClick={onCamera} disabled={summary.status === 'READY' || summary.status === 'BLOCKED'}><QrCode className="mr-1 size-4" />Escanear con la cámara</Button>
        </CardHeader>
        <CardContent className="space-y-4">
            {order.lines.filter(line => line.unlocated > 0).map(line => <p key={line.id} role="alert" className="rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">{line.sku}: {line.unlocated} pares reservados sin percha activa. El administrador debe regularizar esta reserva antes del alistamiento y despacho.</p>)}
            <div className="overflow-x-auto rounded-md border">
                <table className="w-full min-w-[560px] text-sm">
                    <thead className="bg-muted/50 text-left"><tr><th className="p-2">Producto</th><th className="p-2">Percha</th><th className="p-2 text-right">Requeridos</th><th className="p-2 text-right">Validados</th><th className="p-2">Estado</th></tr></thead>
                    <tbody>{order.lines.flatMap(line => line.shelves.map(shelf => {
                        const isFixed = fixed?.lineId === line.id && fixed.shelfId === shelf.shelfId;
                        const done = shelf.scanned >= shelf.quantity;
                        return <tr key={`${line.id}-${shelf.shelfId}`} className={`border-t ${isFixed ? 'bg-primary/10' : ''}`}>
                            <td className="p-2"><span className="block font-medium">{line.productName || line.sku}{line.productCode ? ` (${line.productCode})` : ''}</span><span className="block text-xs text-muted-foreground">{line.variantName} · {line.sku}</span></td>
                            <td className="p-2 font-medium">
                                {done
                                    ? shelf.code
                                    : <button type="button" aria-pressed={isFixed} onClick={() => onFix(isFixed ? null : { lineId: line.id, shelfId: shelf.shelfId })}
                                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                                        <span>{shelf.code}</span>
                                        <span className={`text-xs ${isFixed ? 'text-primary' : 'text-muted-foreground'}`}>{isFixed ? '(fijada)' : '(fijar)'}</span>
                                    </button>}
                            </td>
                            <td className="p-2 text-right">{shelf.quantity}</td>
                            <td className="p-2 text-right">{shelf.scanned}</td>
                            <td className={`p-2 ${done ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}`}>{done ? <span className="inline-flex items-center gap-1"><Check className="size-4" aria-hidden="true" />Validado</span> : 'Pendiente'}</td>
                        </tr>;
                    }))}</tbody>
                </table>
            </div>
            <p className="text-xs text-muted-foreground">Cada QR se asigna solo a la percha pendiente de su variante. Para fijar otra percha, pulsa su botón de percha.</p>
            <form onSubmit={event => { event.preventDefault(); onSubmit(); }} className="flex gap-2">
                <input className={fieldClass} value={code} onChange={event => onCode(event.target.value)} placeholder="QR individual de la caja (lector conectado)" aria-label="Código QR leído" />
                <Button type="submit" disabled={busy || !code.trim()}>Validar</Button>
            </form>
            {rejected && <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 p-3 text-sm font-medium text-red-900 dark:border-red-500 dark:bg-red-950/50 dark:text-red-200"><XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{rejected}</p>}
            <p className={`text-sm ${summary.status === 'READY' ? 'font-medium text-green-700 dark:text-green-400' : ''}`}>{summary.status === 'READY' ? <><Check className="mr-1 inline size-4" aria-hidden="true" />Pedido alistado. Ya puedes despacharlo en Pagos y despacho.</> : 'El despacho queda bloqueado hasta validar todos los pares.'}</p>
        </CardContent>
    </Card>;
}

/**
 * ECOMM-149: Alistamiento. A la izquierda, los pedidos por alistar en tarjetas (una columna) con un botón de QR que abre la
 * cámara para ese pedido; a la derecha, el detalle del pedido elegido con sus perchas y el ingreso con lector USB. Un par
 * que no corresponde se marca en rojo sobre la cámara, con sonido y vibración.
 */
export function PickingView() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error } = useWarehouseQuery<{ warehousePickOrders: PickOrder[] }>('warehouse-picking', pickQuery);
    const orders = useMemo(() => sortPickOrders(data?.warehousePickOrders ?? []), [data]);
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState('');
    const [scanningId, setScanningId] = useState('');
    const [fixed, setFixed] = useState<{ lineId: string; shelfId: string } | null>(null);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [rejected, setRejected] = useState('');
    const shown = orders.filter(order => matchesPickOrder(order, search));
    const selected = orders.find(order => order.id === selectedId) ?? shown[0];
    const scanning = orders.find(order => order.id === scanningId);
    useEffect(() => { setFixed(null); setRejected(''); }, [selected?.id]);

    /** Valida un par del pedido; devuelve si se validó, para que la cámara marque verde (y se cierre) o rojo. */
    async function scan(order: PickOrder, value: string): Promise<boolean> {
        setBusy(true); setRejected('');
        try {
            const found = await lookupScan(value);
            const target = pickTarget(order, found.variantId, order.id === selected?.id ? fixed : null);
            if (!target) throw new Error(`${found.sku} (${found.variantName}) no corresponde a un par pendiente del pedido ${order.code}.`);
            const response = await api.mutate(scanMutation, { input: { orderLineId: target.lineId, shelfId: target.shelfId, code: value } }) as { scanWarehousePair: { scanned: number; expected: number; shelfCode: string } };
            const done = response.scanWarehousePair.scanned >= response.scanWarehousePair.expected;
            showActionToast(`Par validado en ${response.scanWarehousePair.shelfCode}: ${response.scanWarehousePair.scanned} de ${response.scanWarehousePair.expected}.${done ? ' Percha completa.' : ''}`, 'success');
            setCode('');
            if (done) setFixed(null);
            await client.invalidateQueries({ queryKey: ['warehouse-picking', activeChannel?.id] });
            return true;
        } catch (cause) {
            const text = messageOf(cause);
            setRejected(text);
            showActionToast(`Pedido ${order.code}: ${text}`, 'error');
            return false;
        } finally { setBusy(false); }
    }

    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Alistamiento con QR</h1><p className="text-sm text-muted-foreground">Elige un pedido y pulsa el botón de QR para escanear cada caja con la cámara, o usa un lector conectado en el detalle. Usa etiquetas nuevas con QR individual.</p></div>
        {error && <p role="alert" className="text-destructive">No se pudieron cargar los pedidos del almacén.</p>}
        <PermissionGuard requires="ReadProduct">
            <div className="grid gap-4 lg:grid-cols-[24rem_minmax(0,1fr)]">
                <section className="space-y-3" aria-label="Pedidos por alistar">
                    <label className="relative block">
                        <span className="sr-only">Buscar pedido</span>
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <input className={`${fieldClass} pl-8`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Busca por pedido, producto, código o SKU" />
                    </label>
                    {shown.length
                        ? <ul className="max-h-[70vh] space-y-2 overflow-y-auto pr-1" data-pick-orders>{shown.map(order => <PickCard key={order.id} order={order} selected={order.id === selected?.id}
                            onSelect={() => setSelectedId(order.id)} onScan={() => { setSelectedId(order.id); setRejected(''); setScanningId(order.id); }} />)}</ul>
                        : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{orders.length ? 'Ningún pedido coincide con la búsqueda.' : 'No hay pedidos pagados pendientes de alistamiento en este canal.'}</p>}
                </section>
                {selected ? <PickDetail order={selected} fixed={fixed} onFix={setFixed} code={code} onCode={setCode} busy={busy} rejected={rejected}
                    onSubmit={() => void scan(selected, code)} onCamera={() => { setRejected(''); setScanningId(selected.id); }} />
                    : <p className="text-sm text-muted-foreground">Elige un pedido de la lista.</p>}
            </div>
        </PermissionGuard>
        <Dialog open={Boolean(scanning)} onOpenChange={open => { if (!open) setScanningId(''); }}>
            <DialogContent className="sm:max-w-xl" data-pick-scanner>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><QrCode className="size-5" aria-hidden="true" />Escanear pares · Pedido {scanning?.code}</DialogTitle>
                    <DialogDescription>Apunta al QR de cada caja. Al validarse un par, la cámara se cierra; si no corresponde al pedido, se marca en rojo.</DialogDescription>
                </DialogHeader>
                {scanning && <>
                    <CodeScanner kinds={['qr']} continuous closeOnSuccess autoStart rejectedText={rejected} onCode={value => scan(scanning, value)} onClose={() => setScanningId('')} label="Abrir la cámara" />
                    {rejected && <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 p-3 text-sm font-medium text-red-900 dark:border-red-500 dark:bg-red-950/50 dark:text-red-200" data-pick-rejected>
                        <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{rejected}
                    </p>}
                </>}
            </DialogContent>
        </Dialog>
    </div>;
}
