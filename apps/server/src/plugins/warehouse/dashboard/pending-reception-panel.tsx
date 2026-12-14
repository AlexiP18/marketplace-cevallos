import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, usePermissions } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Merge, Printer, QrCode, ScanLine, Tag } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { useRefreshPairs } from './use-refresh-pairs';
import { LabelSheetsDialog } from './label-sheets-dialog';
import { labelSheets, matchesPending, orderKeyOf, orderName, pendingOrders, type LabelSheet, type OrderStatus, type PendingOrder, type PendingReception, type PendingRow } from './pending-reception';
import { ProductSummary, ShoeThumb } from './product-info';
import { fieldClass, mergeReceiptsMutation, messageOf, newRequestKey, rejectPendingMutation } from './warehouse-queries';

const pairs = (count: number) => count === 1 ? '1 par' : `${count} pares`;
const variantsText = (count: number) => count === 1 ? '1 variante' : `${count} variantes`;
const day = (value: string | Date) => new Date(value).toLocaleDateString('es-EC', { dateStyle: 'short' });
const dayTime = (value: string) => new Date(value).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
const total = (rows: PendingRow[]) => rows.reduce((sum, row) => sum + row.pairs, 0);

/** Casilla con estado intermedio para una lista de filas. */
function GroupCheckbox({ rows, selected, onToggle, label, hideLabel }: { rows: PendingRow[]; selected: ReadonlySet<string>; onToggle: (keys: string[], on: boolean) => void; label: string; hideLabel?: boolean }) {
    const count = rows.filter(row => selected.has(row.key)).length;
    const all = rows.length > 0 && count === rows.length;
    return <label className="inline-flex min-h-6 items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-primary" checked={all} ref={element => { if (element) element.indeterminate = count > 0 && !all; }} onChange={() => onToggle(rows.map(row => row.key), !all)} /><span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
    </label>;
}

const ordersText = (count: number) => count === 1 ? '1 orden' : `${count} órdenes`;
const SECTIONS: Array<{ status: OrderStatus; title: string; text: string }> = [
    { status: 'POR_ETIQUETAR', title: 'Por etiquetar', text: 'Genera sus etiquetas y pégalas en las cajas.' },
    { status: 'ETIQUETADA', title: 'Etiquetadas', text: 'Con la etiqueta pegada, escanea cada caja al dejarla en su percha.' },
    { status: 'SIN_QR', title: 'Sin QR', text: 'Pares cargados antes de que cada uno tuviera su código.' },
];
const sheetsOf = (rows: PendingRow[]) => {
    const orders = new Set(rows.flatMap(row => row.receipt ? [orderKeyOf(row.receipt)] : []));
    const [only] = orders;
    return labelSheets(rows.flatMap(row => row.receipt ? [{ labelBatchId: row.receipt.labelBatchId, variantId: row.receipt.variantId, pairs: row.pairs, product: row.product, sku: row.sku }] : []), true, orders.size === 1 ? only : '');
};

/** Estado de la orden, siempre con texto e icono. */
function StatusBadge({ order }: { order: PendingOrder }) {
    const [Icon, text, tone] = order.status === 'ETIQUETADA' ? [Tag, 'Etiquetado', 'border-emerald-600/50 bg-emerald-600/10'] as const
        : order.status === 'SIN_QR' ? [QrCode, 'Sin QR', 'bg-muted'] as const
            : [Printer, order.unprinted < order.pairs ? `Por etiquetar: faltan ${order.unprinted} de ${order.pairs}` : 'Por etiquetar', 'border-amber-500/60 bg-amber-500/10'] as const;
    return <span className={`inline-flex min-h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium ${tone}`} data-order-status={order.status}><Icon className="size-3.5 shrink-0" aria-hidden="true" />{text}</span>;
}

/** Abre Etiquetas con las cajas elegidas: directo si es un producto, o con la lista de hojas si son varios. */
function LabelsButton({ sheets, text, onChoose, variant, size, className }: { sheets: LabelSheet[]; text: string; onChoose: (sheets: LabelSheet[]) => void; variant?: 'outline' | 'ghost'; size?: 'sm'; className?: string }) {
    const content = <><Printer className="size-4" aria-hidden="true" />{text}</>;
    return sheets.length === 1
        ? <Button variant={variant} size={size} className={className} render={<Link to="/etiquetas" search={sheets[0].search as never} />}>{content}</Button>
        : <Button type="button" variant={variant} size={size} className={className} disabled={!sheets.length} onClick={() => onChoose(sheets)}>{content}</Button>;
}

/** Una orden: qué trae, su estado y su paso siguiente. Se despliega para ver y elegir variantes sueltas. */
function OrderItem({ order, visible, selected, onToggle, open, onOpen, admin, onLabels, onPlace, onGiveCodes }: {
    order: PendingOrder; /** Filas que dejan ver la búsqueda. */ visible: PendingRow[]; selected: ReadonlySet<string>; onToggle: (keys: string[], on: boolean) => void;
    open: boolean; onOpen: (open: boolean) => void; admin: boolean; onLabels: (sheets: LabelSheet[]) => void; onPlace: () => void; onGiveCodes: (rows: PendingRow[]) => void;
}) {
    const products = [...new Map(order.rows.map(row => [row.product?.productId ?? row.sku, row.product?.productName || row.sku])).values()];
    const colors = [...new Set(order.rows.flatMap(row => row.product?.attributes.color || []))];
    const sheets = sheetsOf(order.rows);
    const listId = `order-${order.id}`;
    return <li className="border-b last:border-b-0" data-order={order.id}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3">
            <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
                <span className="mt-2.5"><GroupCheckbox rows={visible} selected={selected} onToggle={onToggle} label={`Elegir ${order.name}`} hideLabel /></span>
                <ShoeThumb src={order.rows[0].product?.featuredAsset?.preview} alt={products[0]} />
                <div className="min-w-0 space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h4 className="font-semibold [overflow-wrap:anywhere]">{order.name}</h4><StatusBadge order={order} /></div>
                    <p className="[overflow-wrap:anywhere]">{products.slice(0, 2).join(' y ')}{products.length > 2 ? ` y ${products.length - 2} más` : ''}{colors.length > 0 && <span className="text-muted-foreground"> · {colors.slice(0, 3).join(', ')}{colors.length > 3 ? ` y ${colors.length - 3} más` : ''}</span>}</p>
                    <p className="text-xs text-muted-foreground"><strong className="text-foreground tabular-nums">{pairs(order.pairs)}</strong> en {variantsText(order.rows.length)}{order.createdAt ? ` · ${dayTime(order.createdAt)}` : ''}</p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="ghost" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => onOpen(!open)}><ChevronRight className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden="true" />{open ? 'Ocultar pares' : 'Ver pares'}<span className="sr-only"> de {order.name}</span></Button>
                {order.status === 'POR_ETIQUETAR' && <LabelsButton sheets={sheets} text="Generar etiquetas" size="sm" variant="outline" onChoose={onLabels} />}
                {order.status === 'ETIQUETADA' && <><LabelsButton sheets={sheets} text="Reimprimir" size="sm" variant="ghost" onChoose={onLabels} />
                    <Button type="button" size="sm" variant="outline" aria-haspopup="dialog" onClick={onPlace}><ScanLine className="size-4" aria-hidden="true" />Ubicar en perchas</Button></>}
                {order.status === 'SIN_QR' && admin && <Button type="button" size="sm" variant="outline" aria-haspopup="dialog" onClick={() => onGiveCodes(order.rows)}><QrCode className="size-4" aria-hidden="true" />Crear orden con QR</Button>}
            </div>
        </div>
        {open && <ul id={listId} className="border-t bg-muted/30 sm:pl-9">{visible.map(row => <li key={row.key} className="border-b last:border-b-0">
            <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-muted/40 has-checked:bg-primary/5">
                <input type="checkbox" className="mt-3.5 size-4 shrink-0 accent-primary" checked={selected.has(row.key)} onChange={event => onToggle([row.key], event.target.checked)} />
                <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-start sm:justify-between">
                    <ProductSummary product={row.product} sku={row.sku} />
                    <span className="shrink-0 sm:text-right"><strong className="tabular-nums">{pairs(row.pairs)}</strong>
                        <span className="block text-xs text-muted-foreground">{!row.receipt ? `Sin QR · ${row.legacy!.sourceName}` : !row.receipt.unprinted ? 'Etiquetado' : row.receipt.unprinted === row.pairs ? 'Por etiquetar' : `${row.receipt.unprinted} por etiquetar`}</span></span>
                </span>
            </label>
        </li>)}</ul>}
    </li>;
}

/**
 * ECOMM-212: pares que entraron al almacén y no se venden porque no tienen percha. ECOMM-221: van por orden de ingreso, lo
 * que se guardó junto en «Gestionar variantes» o en el ingreso del taller. Cada orden pasa de «Por etiquetar» a
 * «Etiquetado» al generar sus etiquetas, y solo entonces ofrece ubicarla. Varias se pueden etiquetar juntas o unificar.
 */
export function PendingReceptionPanel({ data, focusOrder, onFocused, onPlace, onMessage, onFailure }: { data: PendingReception; /** Orden que se abre y se elige al llegar desde un ingreso. */ focusOrder: string; onFocused: () => void; onPlace: () => void; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const refresh = useRefreshPairs();
    const { hasPermissions } = usePermissions();
    const admin = hasPermissions(['UpdateSeller']);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
    const [search, setSearch] = useState('');
    const [merging, setMerging] = useState<PendingRow[] | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [sheetsToChoose, setSheetsToChoose] = useState<LabelSheet[] | null>(null);
    // Tras unificar, la orden nueva queda elegida para generar sus etiquetas.
    const [joined, setJoined] = useState('');
    const panel = useRef<HTMLElement>(null);
    const orders = useMemo(() => pendingOrders(data), [data]);
    const rows = orders.flatMap(order => order.rows);
    const searching = Boolean(search.trim());
    const shown = orders.map(order => ({ order, visible: order.rows.filter(row => matchesPending(row, search)) })).filter(item => item.visible.length);
    const shownRows = shown.flatMap(item => item.visible);
    const chosen = rows.filter(row => selected.has(row.key));
    const chosenOrders = orders.filter(order => order.rows.some(row => selected.has(row.key)));
    const withoutQr = chosen.filter(row => row.legacy);
    const sheets = sheetsOf(chosen);

    useEffect(() => {
        const wanted = joined || focusOrder;
        const order = wanted && orders.find(item => item.id === wanted);
        if (!order) return;
        setSelected(new Set(order.rows.map(row => row.key)));
        setOpened(current => new Set([...current, order.id]));
        setSearch('');
        setJoined('');
        if (!focusOrder) return;
        onFocused();
        window.setTimeout(() => panel.current?.querySelector(`[data-order="${CSS.escape(order.id)}"]`)?.scrollIntoView({ block: 'center' }), 50);
    }, [orders, joined, focusOrder]);

    if (!rows.length) return null;
    const toggle = (keys: string[], on: boolean) => setSelected(current => {
        const next = new Set(current);
        for (const key of keys) { if (on) next.add(key); else next.delete(key); }
        return next;
    });
    const openOrder = (id: string, on: boolean) => setOpened(current => { const next = new Set(current); if (on) next.add(id); else next.delete(id); return next; });
    // Se unifican órdenes enteras, aunque solo se hayan elegido algunas de sus variantes. El stock sin QR es del Administrador.
    const mergeRows = chosenOrders.flatMap(order => order.status === 'SIN_QR' ? withoutQr : order.rows);
    const canMerge = chosenOrders.length > 1 && (!withoutQr.length || admin);

    return <section ref={panel} aria-labelledby="pending-reception-title" className="min-w-0 space-y-4 rounded-lg border border-amber-500/60 bg-amber-500/5 p-4 sm:p-5" data-pending-reception>
        <div className="space-y-1">
            <h2 id="pending-reception-title" className="text-2xl font-semibold">{pairs(total(rows))} sin percha</h2>
            <p className="max-w-[75ch] text-sm text-muted-foreground">Cada guardado de un ingreso es una orden. Genera sus etiquetas, pégalas en las cajas y ubícalas: {total(rows) === 1 ? 'el par se vende' : 'los pares se venden'} cuando {total(rows) === 1 ? 'tiene' : 'tienen'} percha. {admin ? 'Si un ingreso fue un error, recházalo.' : 'Si un ingreso fue un error, pide al administrador que lo rechace.'}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
            <GroupCheckbox rows={shownRows} selected={selected} onToggle={toggle} label={searching ? `Elegir lo encontrado (${pairs(total(shownRows))})` : `Elegir todo (${pairs(total(shownRows))})`} />
            {rows.length > 6 && <input type="search" className={`${fieldClass} max-w-xs`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Orden, producto, color, talla o SKU" aria-label="Buscar en las órdenes de ingreso" />}
        </div>
        {!shown.length && <p className="rounded-md border bg-background p-4 text-sm text-muted-foreground">Ninguna orden coincide con la búsqueda.</p>}
        {SECTIONS.map(section => {
            const items = shown.filter(item => item.order.status === section.status);
            if (!items.length) return null;
            return <section key={section.status} aria-labelledby={`orders-${section.status}`} className="space-y-2" data-order-section={section.status}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5"><h3 id={`orders-${section.status}`} className="font-semibold">{section.title}{section.status !== 'SIN_QR' && ` (${ordersText(items.length)})`}</h3><p className="text-sm text-muted-foreground">{section.text}</p></div>
                <ul className="rounded-md border bg-background">{items.map(({ order, visible }) => <OrderItem key={order.id} order={order} visible={visible} selected={selected} onToggle={toggle} open={searching || opened.has(order.id)} onOpen={on => openOrder(order.id, on)} admin={admin} onLabels={setSheetsToChoose} onPlace={onPlace} onGiveCodes={setMerging} />)}</ul>
            </section>;
        })}
        <div className="space-y-2 border-t pt-4">
            <p className="text-sm" aria-live="polite">{chosen.length ? <><strong>{pairs(total(chosen))}</strong> de {chosenOrders.length === 1 ? `«${chosenOrders[0].name}»` : ordersText(chosenOrders.length)}.{withoutQr.length > 0 && ` ${variantsText(withoutQr.length)} sin QR: ${admin ? 'crea su orden para darles etiquetas' : 'pide al administrador que cree su orden para darles etiquetas'}.`}</> : `Elige una o varias órdenes para ${admin ? 'etiquetarlas juntas, unificarlas o rechazarlas' : 'etiquetarlas juntas o unificarlas'}.`}</p>
            <div className="flex flex-wrap gap-2">
                <LabelsButton sheets={sheets} text={chosen.length > 0 && chosen.every(row => row.receipt && !row.receipt.unprinted) ? 'Reimprimir lo elegido' : 'Generar etiquetas de lo elegido'} onChoose={setSheetsToChoose} />
                <Button type="button" variant="outline" aria-haspopup="dialog" disabled={!canMerge} onClick={() => setMerging(mergeRows)}><Merge className="size-4" aria-hidden="true" />{canMerge ? `Unificar ${chosenOrders.length} órdenes` : 'Unificar órdenes'}</Button>
                {admin && <Button type="button" variant="destructive" className="sm:ml-auto" disabled={!chosen.length} onClick={() => setRejecting(true)}>Rechazar</Button>}
            </div>
        </div>
        {sheetsToChoose && <LabelSheetsDialog sheets={sheetsToChoose} onClose={() => setSheetsToChoose(null)} />}
        {merging && <MergeDialog rows={merging} onClose={() => setMerging(null)} onFailure={onFailure} onDone={async (groupId, text) => { setMerging(null); setSearch(''); await refresh(); setJoined(groupId); onMessage(text); }} />}
        {rejecting && <RejectDialog rows={chosen} selection={selectionOf(chosen)} onClose={() => setRejecting(false)} onFailure={onFailure} onDone={async text => { setRejecting(false); setSelected(new Set()); await refresh(); onMessage(text); }} />}
    </section>;
}

/** Lo elegido, como lo pide el servidor. */
const selectionOf = (rows: PendingRow[]): Selection => ({
    receiptIds: rows.flatMap(row => row.receipt?.id ?? []),
    legacy: rows.flatMap(row => row.legacy ? [{ variantId: row.legacy.variantId, sourceLocationId: row.legacy.sourceLocationId }] : []),
});
type Selection = { receiptIds: string[]; legacy: Array<{ variantId: string; sourceLocationId: string }> };

/** Unifica órdenes enteras en una con nombre, o crea la orden con QR del stock anterior. */
function MergeDialog({ rows, onClose, onFailure, onDone }: { rows: PendingRow[]; onClose: () => void; onFailure: (text: string) => void; onDone: (groupId: string, text: string) => Promise<void> }) {
    const [name, setName] = useState(() => rows.find(row => row.receipt?.groupName)?.receipt?.groupName ?? `${rows.every(row => row.legacy) ? 'Stock anterior' : 'Orden unificada'} del ${day(new Date())}`);
    const [busy, setBusy] = useState(false);
    // Una clave por unión: si el envío falla y se repite, no se emiten QR dos veces.
    const requestKey = useRef(newRequestKey());
    const withoutQr = rows.filter(row => row.legacy);
    const orders = [...new Map(rows.flatMap(row => row.receipt ? [[orderKeyOf(row.receipt), orderName(row.receipt)] as const] : [])).values()];
    const creating = !orders.length;
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const result = (await api.mutate(mergeReceiptsMutation, { input: { ...selectionOf(rows), name, requestKey: requestKey.current } }) as { mergeWarehouseReceipts: { groupId: string; groupName: string } }).mergeWarehouseReceipts;
            await onDone(result.groupId, `«${result.groupName}» reúne ${pairs(total(rows))}.`);
        } catch (error) { onFailure(messageOf(error)); setBusy(false); }
    }
    return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent><form onSubmit={event => void submit(event)} className="space-y-4">
        <DialogHeader><DialogTitle>{creating ? 'Crear orden con QR' : 'Unificar órdenes'}</DialogTitle><DialogDescription>{creating ? `${pairs(total(rows))} del stock anterior pasan a una orden por etiquetar. El stock no cambia.` : `${pairs(total(rows))} quedan en una sola orden para etiquetar y ubicar. Las etiquetas ya generadas siguen sirviendo y el stock no cambia.`}</DialogDescription></DialogHeader>
        {!creating && <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-sm">{orders.map(name => <li key={name}>{name}</li>)}</ul>}
        {withoutQr.length > 0 && <p className="text-sm">{pairs(total(withoutQr))} sin QR {total(withoutQr) === 1 ? 'recibe el suyo y pasa' : 'reciben uno cada uno y pasan'} a recepción.</p>}
        <label className="block text-sm font-medium">Nombre de la orden<input className={`${fieldClass} mt-1 font-normal`} value={name} onChange={event => setName(event.target.value)} required maxLength={120} /></label>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" aria-busy={busy || undefined}>{busy ? 'Guardando…' : creating ? 'Crear orden' : 'Unificar órdenes'}</Button></DialogFooter>
    </form></DialogContent></Dialog>;
}

function RejectDialog({ rows, selection, onClose, onFailure, onDone }: { rows: PendingRow[]; selection: Selection; onClose: () => void; onFailure: (text: string) => void; onDone: (text: string) => Promise<void> }) {
    const [reasonCode, setReasonCode] = useState<AdjustmentReason | ''>('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const count = total(rows);
    const minimum = reasonCode ? minimumAdjustmentNote(reasonCode) : 8;
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const result = (await api.mutate(rejectPendingMutation, { input: { ...selection, reasonCode, reason } }) as { rejectWarehousePending: { pairs: number } }).rejectWarehousePending;
            await onDone(`${result.pairs === 1 ? '1 par rechazado: ya no cuenta' : `${result.pairs} pares rechazados: ya no cuentan`} como stock.`);
        } catch (error) { onFailure(messageOf(error)); setBusy(false); }
    }
    return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent><form onSubmit={event => void submit(event)} className="space-y-4">
        <DialogHeader><DialogTitle>Rechazar {pairs(count)} sin percha</DialogTitle><DialogDescription>{count === 1 ? 'Deja de contar como stock y su etiqueta deja' : 'Dejan de contar como stock y sus etiquetas dejan'} de servir. Los pares que ya tienen percha no cambian. No se puede deshacer: para volver a contarlos hay que registrar otro ingreso.</DialogDescription></DialogHeader>
        <label className="block text-sm font-medium">Motivo<select className={`${fieldClass} mt-1 font-normal`} required value={reasonCode} onChange={event => setReasonCode(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>
        <label className="block text-sm font-medium">Nota<input className={`${fieldClass} mt-1 font-normal`} value={reason} onChange={event => setReason(event.target.value)} required minLength={minimum} maxLength={400} placeholder={`Qué pasó (al menos ${minimum} caracteres)`} /></label>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" variant="destructive" aria-busy={busy || undefined}>{busy ? 'Rechazando…' : `Rechazar ${pairs(count)}`}</Button></DialogFooter>
    </form></DialogContent></Dialog>;
}
