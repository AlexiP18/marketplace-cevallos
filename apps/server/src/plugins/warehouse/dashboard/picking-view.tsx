import { api, Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard, useChannel, useQueryClient } from '@vendure/dashboard';
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Footprints, MapPin, Phone, QrCode, Search, UserRound, XCircle } from 'lucide-react';
import { matchesPickOrder, PICK_STATUS_LABELS, pickComplete, pickDate, pickSummary, pickTarget, sortPickOrders, type PickStatus } from './pick-orders';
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

type PickLine = PickOrder['lines'][number];
const lineName = (line: PickLine) => `${line.productName || line.sku}${line.productCode ? ` (${line.productCode})` : ''}`;

/** ECOMM-169: foto del calzado; sin foto (o si no carga), un icono del mismo tamaño. */
function ShoeThumb({ src, alt, size = 'md' }: { src?: string | null; alt: string; size?: 'sm' | 'md' | 'lg' }) {
    const [failed, setFailed] = useState(false);
    const box = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-16' : 'size-11';
    if (!src || failed) return <span className={`grid ${box} shrink-0 place-items-center rounded-md border bg-muted text-muted-foreground`} role="img" aria-label={`${alt} (sin foto)`}><Footprints className="size-4" aria-hidden="true" /></span>;
    return <img src={`${src}${src.includes('?') ? '&' : '?'}preset=thumb`} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`${box} shrink-0 rounded-md border bg-white object-contain p-0.5`} data-shoe-photo />;
}

/** ECOMM-180: talla, color, capellada y suela del par, cada uno con su nombre, para identificarlo en la percha. */
const ATTRIBUTE_LABELS = [['talla', 'Talla'], ['color', 'Color'], ['capellada', 'Capellada'], ['suela', 'Suela']] as const;
function PairAttributes({ line }: { line: PickLine }) {
    const items = ATTRIBUTE_LABELS.map(([key, label]) => [label, line.attributes?.[key] ?? ''] as const).filter(([, value]) => value);
    // Sin opciones (variante sin talla ni color), el nombre de la variante como antes.
    if (!items.length) return <p className="truncate text-xs text-muted-foreground">{line.variantName}</p>;
    return <dl className="mt-1 flex flex-wrap gap-1.5 text-xs" data-pair-attributes>
        {items.map(([label, value]) => <div key={label} className="inline-flex items-baseline gap-1 rounded-md border bg-muted/40 px-1.5 py-0.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold text-foreground">{value}</dd>
        </div>)}
    </dl>;
}

/** ECOMM-169: zapatos del pedido en el modal de escaneo: foto, producto, variante, SKU, percha pendiente y avance. */
function ScanList({ order, fixed }: { order: PickOrder; fixed: { lineId: string; shelfId: string } | null }) {
    const lines = [...order.lines].sort((a, b) => Number(a.scanned >= a.quantity) - Number(b.scanned >= b.quantity));
    return <section aria-labelledby="scan-list-title" className="min-w-0 space-y-2" data-scan-list>
        <h3 id="scan-list-title" className="text-sm font-medium">Zapatos por escanear</h3>
        <ul className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {lines.map(line => {
                const done = line.scanned >= line.quantity;
                const shelves = line.shelves.filter(shelf => shelf.scanned < shelf.quantity).map(shelf => shelf.code);
                const isFixed = fixed?.lineId === line.id;
                return <li key={line.id} className={`flex gap-3 rounded-md border p-2 ${done ? 'bg-muted/40' : 'bg-card'} ${isFixed ? 'border-primary ring-1 ring-primary' : ''}`} data-scan-line={line.id}>
                    <ShoeThumb src={line.featuredAsset?.preview} alt={lineName(line)} size="lg" />
                    <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                        <p className="truncate font-medium" title={lineName(line)}>{lineName(line)}</p>
                        <PairAttributes line={line} />
                        <p className="truncate font-mono text-xs text-muted-foreground">{line.sku}</p>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs">
                            {done
                                ? <span className="inline-flex items-center gap-1 font-medium text-green-700 dark:text-green-400"><Check className="size-3.5" aria-hidden="true" />Completo</span>
                                : <span className="font-medium tabular-nums">{line.scanned} de {line.quantity} pares</span>}
                            {!done && shelves.length > 0 && <span className="text-muted-foreground">Percha {shelves.join(', ')}</span>}
                            {!done && <PositionHint line={line} />}
                            {isFixed && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 font-medium text-primary">Percha fijada</span>}
                        </p>
                    </div>
                </li>;
            })}
        </ul>
    </section>;
}

/**
 * ECOMM-205: nivel y columna donde hay cajas libres de la variante (en orden de recorrido), con las que están por
 * reubicar marcadas con texto, no solo con color.
 */
function PositionHint({ line, shelfId }: { line: PickLine; shelfId?: string }) {
    const positions = (line.positions ?? []).filter(position => position.code && (!shelfId || position.shelfId === shelfId)).slice(0, 4);
    if (!positions.length) return null;
    return <span className="block text-xs font-normal text-muted-foreground" data-pick-positions>{positions.map(position => `${shelfId ? '' : `${position.shelfCode} `}${position.code} (${position.pairs})${position.relocation ? ', por reubicar' : ''}`).join(' · ')}</span>;
}

/** ECOMM-149: quién compró, cuándo y cuánto falta, en la cabecera del modal de escaneo. */
function ScanCustomer({ order }: { order: PickOrder }) {
    const summary = pickSummary(order);
    const left = summary.pairs - summary.scanned;
    return <dl className="grid gap-x-4 gap-y-1.5 rounded-md border bg-muted/30 p-3 text-sm sm:grid-cols-2" data-scan-customer>
        <div className="flex min-w-0 items-center gap-2"><dt className="shrink-0"><UserRound className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">Cliente</span></dt><dd className="truncate font-medium" title={order.customer?.name}>{order.customer?.name || 'Cliente sin nombre'}</dd></div>
        <div className="flex min-w-0 items-center gap-2"><dt className="shrink-0"><QrCode className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">Pedido</span></dt><dd className="truncate font-mono">{order.code}</dd></div>
        {pickDate(order.placedAt) && <div className="flex min-w-0 items-center gap-2"><dt className="shrink-0"><CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">Fecha del pedido</span></dt><dd>{pickDate(order.placedAt)}</dd></div>}
        {order.customer?.city && <div className="flex min-w-0 items-center gap-2"><dt className="shrink-0"><MapPin className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">Ciudad de envío</span></dt><dd className="truncate">{order.customer.city}</dd></div>}
        {order.customer?.phone && <div className="flex min-w-0 items-center gap-2"><dt className="shrink-0"><Phone className="size-4 text-muted-foreground" aria-hidden="true" /><span className="sr-only">Teléfono</span></dt><dd className="tabular-nums">{order.customer.phone}</dd></div>}
        <div className="flex min-w-0 items-center gap-2 font-medium sm:col-span-2" role="status" data-scan-progress>
            <dt className="sr-only">Avance</dt>
            <dd>{left > 0 ? `${summary.scanned} de ${summary.pairs} pares validados · faltan ${left}` : `Pedido completo: ${summary.pairs} de ${summary.pairs} pares`}</dd>
        </div>
    </dl>;
}

function PickCard({ order, selected, onSelect, onScan }: { order: PickOrder; selected: boolean; onSelect: () => void; onScan: () => void }) {
    const summary = pickSummary(order);
    const products = [...new Set(order.lines.map(line => line.productName || line.sku))];
    // ECOMM-169: una foto por producto del pedido (hasta tres) junto a sus nombres.
    const shoes = [...new Map(order.lines.map(line => [line.productName || line.sku, line])).values()];
    return <li className={`flex items-stretch gap-2 rounded-lg border bg-card transition ${selected ? 'border-primary ring-2 ring-primary/30' : 'hover:border-primary/50'}`} data-pick-order={order.code}>
        <button type="button" onClick={onSelect} aria-pressed={selected} className="min-w-0 flex-1 space-y-2 p-3 text-left">
            {/* ECOMM-149: cliente y fecha del pedido; el código queda como dato secundario (sirve para buscar). */}
            <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 space-y-0.5">
                    <span className="block truncate text-sm font-semibold" title={order.customer?.name || order.code} data-pick-customer>{order.customer?.name || 'Cliente sin nombre'}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {pickDate(order.placedAt) && <span className="inline-flex items-center gap-1" data-pick-date><CalendarDays className="size-3.5" aria-hidden="true" />{pickDate(order.placedAt)}</span>}
                        <span className="font-mono">{order.code}</span>
                    </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[summary.status]}`} data-pick-status={summary.status}>
                    {summary.status === 'IN_PROGRESS' ? `${PICK_STATUS_LABELS.IN_PROGRESS} ${summary.scanned}/${summary.pairs}` : PICK_STATUS_LABELS[summary.status]}
                </span>
            </span>
            <span className="flex items-center gap-2" data-pick-photos>
                <span className="flex shrink-0 -space-x-2">
                    {shoes.slice(0, 3).map(line => <ShoeThumb key={line.id} src={line.featuredAsset?.preview} alt={lineName(line)} size="sm" />)}
                </span>
                {shoes.length > 3 && <span className="shrink-0 text-xs font-medium text-muted-foreground">+{shoes.length - 3}</span>}
                <span className="min-w-0 truncate text-xs text-muted-foreground" title={products.join(', ')}>{products.join(', ')}</span>
            </span>
            <span className="flex items-center gap-2 text-xs">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${summary.percent}%` }} /></span>
                <span className="tabular-nums text-muted-foreground">{summary.scanned}/{summary.pairs} pares</span>
            </span>
        </button>
        <button type="button" onClick={onScan} disabled={summary.status === 'READY' || summary.status === 'BLOCKED'} aria-label={`Escanear pares del pedido de ${order.customer?.name || order.code} con la cámara`}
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
                <CardTitle>{order.customer?.name || `Pedido ${order.code}`}</CardTitle>
                <p className="text-sm text-muted-foreground">Pedido <span className="font-mono">{order.code}</span>{pickDate(order.placedAt) ? ` · ${pickDate(order.placedAt)}` : ''} · {summary.scanned} de {summary.pairs} pares validados</p>
            </div>
            <Button type="button" onClick={onCamera} disabled={summary.status === 'READY' || summary.status === 'BLOCKED'}><QrCode className="mr-1 size-4" />Escanear con la cámara</Button>
        </CardHeader>
        <CardContent className="space-y-4">
            {order.lines.filter(line => (line.relocationPending ?? 0) > 0 && line.scanned < line.quantity).map(line => <p key={`relocation-${line.id}`} role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm" data-relocation-warning>
                <strong>{line.sku}:</strong> {line.relocationPending === 1 ? '1 caja de esta variante está por reubicar' : `${line.relocationPending} cajas de esta variante están por reubicar`} (volvieron de un pedido cancelado). Puede que no esté en su posición; búscala también en la zona de despacho.</p>)}
            {order.lines.filter(line => line.unlocated > 0).map(line => <p key={line.id} role="alert" className="rounded-md bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">{line.sku}: {line.unlocated} pares reservados sin percha activa. El administrador debe regularizar esta reserva antes del alistamiento y despacho.</p>)}
            <div className="overflow-x-auto rounded-md border">
                <table className="w-full min-w-[620px] text-sm">
                    <thead className="bg-muted/50 text-left"><tr><th className="p-2">Producto</th><th className="p-2">Percha</th><th className="p-2 text-right">Requeridos</th><th className="p-2 text-right">Validados</th><th className="p-2">Estado</th></tr></thead>
                    <tbody>{order.lines.flatMap(line => line.shelves.map(shelf => {
                        const isFixed = fixed?.lineId === line.id && fixed.shelfId === shelf.shelfId;
                        const done = shelf.scanned >= shelf.quantity;
                        return <tr key={`${line.id}-${shelf.shelfId}`} className={`border-t ${isFixed ? 'bg-primary/10' : ''}`}>
                            <td className="p-2"><div className="flex items-center gap-3"><ShoeThumb src={line.featuredAsset?.preview} alt={lineName(line)} /><div className="min-w-0"><span className="block font-medium">{lineName(line)}</span><PairAttributes line={line} /><span className="mt-0.5 block font-mono text-xs text-muted-foreground">{line.sku}</span></div></div></td>
                            <td className="p-2 font-medium">
                                {done
                                    ? shelf.code
                                    : <button type="button" aria-pressed={isFixed} onClick={() => onFix(isFixed ? null : { lineId: line.id, shelfId: shelf.shelfId })}
                                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                                        <span>{shelf.code}</span>
                                        <span className={`text-xs ${isFixed ? 'text-primary' : 'text-muted-foreground'}`}>{isFixed ? '(fijada)' : '(fijar)'}</span>
                                    </button>}
                                {!done && <PositionHint line={line} shelfId={shelf.shelfId} />}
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
                <input className={fieldClass} value={code} onChange={event => onCode(event.target.value)} placeholder="QR o código de barras de la caja (lector conectado)" aria-label="Código de la caja leído" />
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
    // ECOMM-149: el modal de escaneo se cierra solo cuando todos los pares del pedido quedan validados (también si otro
    // dispositivo terminó el pedido); se deja ver el recuadro verde un momento.
    const scanningDone = Boolean(scanning) && pickComplete(scanning);
    useEffect(() => {
        if (!scanningDone) return;
        const timer = window.setTimeout(() => setScanningId(''), 900);
        return () => window.clearTimeout(timer);
    }, [scanningDone]);

    /** Valida un par del pedido; devuelve si se validó, para que la cámara marque verde (y se cierre) o rojo. */
    async function scan(order: PickOrder, value: string): Promise<boolean> {
        setBusy(true); setRejected('');
        try {
            const found = await lookupScan(value);
            const target = pickTarget(order, found.variantId, order.id === selected?.id ? fixed : null);
            if (!target) throw new Error(`${found.sku} (${found.variantName}) no corresponde a un par pendiente del pedido ${order.code}.`);
            // ECOMM-200: con un QR de par, el servidor usa la percha donde está registrado; shelfId solo cuenta para etiquetas anteriores.
            const response = await api.mutate(scanMutation, { input: { orderLineId: target.lineId, shelfId: target.shelfId, code: value } }) as { scanWarehousePair: { scanned: number; expected: number; shelfCode: string; repeated?: boolean | null } };
            if (response.scanWarehousePair.repeated) {
                showActionToast(`Ese par ya estaba validado en ${response.scanWarehousePair.shelfCode}; no se contó dos veces.`, 'success');
                setCode('');
                return true;
            }
            const done = response.scanWarehousePair.scanned >= response.scanWarehousePair.expected;
            // ECOMM-149: el modal de escaneo se cierra solo cuando el pedido completo queda alistado.
            const summary = pickSummary(order);
            const orderDone = summary.scanned + 1 >= summary.pairs;
            if (orderDone) showActionToast(`Pedido de ${order.customer?.name || order.code} alistado: ${summary.pairs} de ${summary.pairs} pares.`, 'success');
            else showActionToast(`Par validado en ${response.scanWarehousePair.shelfCode}: ${response.scanWarehousePair.scanned} de ${response.scanWarehousePair.expected}. Faltan ${summary.pairs - summary.scanned - 1} del pedido.`, 'success');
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
            <DialogContent className="sm:max-w-3xl" data-pick-scanner>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><QrCode className="size-5" aria-hidden="true" />Escanear pares · {scanning?.customer?.name || `Pedido ${scanning?.code}`}</DialogTitle>
                    <DialogDescription>Apunta al QR de cada caja. La cámara sigue abierta hasta validar todos los pares del pedido; si un par no corresponde, se marca en rojo.</DialogDescription>
                </DialogHeader>
                {/* ECOMM-149: cliente del pedido y avance, además del código. */}
                {scanning && <ScanCustomer order={scanning} />}
                {/* ECOMM-169: a la izquierda la cámara; a la derecha (debajo en el celular), los zapatos por escanear con su foto. */}
                {scanning && <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_17rem]">
                    <div className="min-w-0 space-y-3">
                        <CodeScanner continuous autoStart rejectedText={rejected} onCode={value => scan(scanning, value)} manual={false} label="Abrir la cámara" hint="Apunta a cada caja; la cámara sigue abierta hasta completar el pedido" />
                        {rejected && <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 p-3 text-sm font-medium text-red-900 dark:border-red-500 dark:bg-red-950/50 dark:text-red-200" data-pick-rejected>
                            <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{rejected}
                        </p>}
                    </div>
                    <ScanList order={scanning} fixed={scanning.id === selected?.id ? fixed : null} />
                </div>}
            </DialogContent>
        </Dialog>
    </div>;
}
