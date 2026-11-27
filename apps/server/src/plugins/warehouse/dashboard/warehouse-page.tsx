import { api, Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { QrCode, Search, XCircle } from 'lucide-react';
import { matchesPickOrder, PICK_STATUS_LABELS, pickSummary, pickTarget, sortPickOrders, type PickStatus } from './pick-orders';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { showActionToast, useActionToast } from '../../shared/dashboard/action-toast';

type Shelf = { id: string; code: string; description: string; active: boolean; pairs: number };
type Stock = { variantId: string; sku: string; variantName: string; shelfId: string; shelfCode: string; onHand: number; allocated: number; available: number };
type Unlocated = { variantId: string; sourceLocationId: string; sku: string; sourceName: string; onHand: number; allocated: number };
type PickOrder = { id: string; code: string; state: string; lines: Array<{ id: string; variantId: string; sku: string; productName: string; productCode: string; variantName: string; quantity: number; scanned: number; unlocated: number; shelves: Array<{ shelfId: string; code: string; quantity: number; scanned: number }> }> };
type KardexEntry = { id: string; createdAt: string; type: string; quantity: number; sku: string; modelCode?: string; locationCode: string; actorUserId?: string; actorName?: string; operation?: string; reason?: string; onHandAfter: number; allocatedAfter: number };

const shelvesQuery = `query WarehouseShelves { warehouseShelves { id code description active pairs } }`;
const inventoryQuery = `query WarehouseInventory($search: String) { warehouseInventory(search: $search) { variantId sku variantName shelfId shelfCode onHand allocated available } }`;
const unlocatedQuery = `query WarehouseUnlocated { warehouseUnlocatedStock { variantId sourceLocationId sku sourceName onHand allocated } }`;
const pickQuery = `query WarehousePickOrders { warehousePickOrders { id code state lines { id variantId sku productName productCode variantName quantity scanned unlocated shelves { shelfId code quantity scanned } } } }`;
const kardexQuery = `query WarehouseKardex($filter: WarehouseKardexFilter) { warehouseKardex(filter: $filter) { totalItems items { id createdAt type quantity sku modelCode locationCode actorUserId actorName operation reason onHandAfter allocatedAfter } } }`;
const actorsQuery = `query WarehouseKardexActors { warehouseKardexActors { id name } }`;
const createShelfMutation = `mutation CreateWarehouseShelf($input: CreateWarehouseShelfInput!) { createWarehouseShelf(input: $input) { id } }`;
const receiveMutation = `mutation ReceiveWarehouseStock($input: WarehouseStockInput!) { receiveWarehouseStock(input: $input) { variantId onHand } }`;
const placeMutation = `mutation PlaceWarehouseStock($input: WarehousePlacementInput!) { placeWarehouseStock(input: $input) { variantId onHand } }`;
const moveMutation = `mutation MoveWarehouseStock($input: WarehouseMoveInput!) { moveWarehouseStock(input: $input) { variantId onHand } }`;
const adjustMutation = `mutation AdjustWarehouseStock($input: WarehouseStockInput!) { adjustWarehouseStock(input: $input) { variantId onHand } }`;
const scanMutation = `mutation ScanWarehousePair($input: WarehouseScanInput!) { scanWarehousePair(input: $input) { id scanned expected shelfCode } }`;
const variantsQuery = `query WarehouseVariantSearch($search: String!) { productVariants(options: { take: 30, filter: { sku: { contains: $search } } }) { items { id sku name } } }`;
const scanLookupQuery = `query WarehouseScanLookup($code: String!) { warehouseScanLookup(code: $code) { variantId sku variantName source } }`;
const fieldClass = 'h-9 w-full rounded-md border bg-background px-3 text-sm';

type ScanLookup = { variantId: string; sku: string; variantName: string; source: 'LABEL_QR' | 'BARCODE' };
/** Variante del almacén para un QR individual o un código de barras leído con la cámara o un lector. */
async function lookupScan(code: string) {
    return (await api.query(scanLookupQuery, { code }) as { warehouseScanLookup: ScanLookup }).warehouseScanLookup;
}

function messageOf(error: unknown) {
    return error instanceof Error ? error.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo completar la operación.';
}

function useWarehouseQuery<T>(key: string, query: string, variables?: Record<string, unknown>) {
    const { activeChannel } = useChannel();
    return useQuery({ queryKey: [key, activeChannel?.id, variables], queryFn: () => api.query<T>(query, variables) });
}

function Receipts() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data: shelvesData, error: shelvesError } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const { data: stockData } = useWarehouseQuery<{ warehouseInventory: Stock[] }>('warehouse-inventory', inventoryQuery);
    const { data: unlocatedData } = useWarehouseQuery<{ warehouseUnlocatedStock: Unlocated[] }>('warehouse-unlocated', unlocatedQuery);
    const [variantSearch, setVariantSearch] = useState('');
    const [selectedVariant, setSelectedVariant] = useState('');
    const { data: variantsData } = useWarehouseQuery<{ productVariants: { items: Array<{ id: string; sku: string; name: string }> } }>('warehouse-variants', variantsQuery, { search: variantSearch });
    const [message, setMessage] = useState('');
    useActionToast(message, setMessage);
    const [busy, setBusy] = useState(false);
    const [mode, setMode] = useState<'receive' | 'adjust'>('receive');
    const [placeSource, setPlaceSource] = useState('');
    const [moveSource, setMoveSource] = useState('');
    const [stockFilter, setStockFilter] = useState('');
    const filteredStock = (stockData?.warehouseInventory ?? []).filter(row => !stockFilter || `${row.sku} ${row.variantName}`.toLowerCase().includes(stockFilter.toLowerCase()));

    /** Lee un código y aplica la variante encontrada al formulario indicado. */
    async function scanInto(code: string, apply: (found: ScanLookup) => string) {
        try { setMessage(apply(await lookupScan(code))); } catch (error) { setMessage(messageOf(error)); }
    }
    const scanForMovement = (code: string) => void scanInto(code, found => {
        setVariantSearch(found.sku); setSelectedVariant(found.variantId);
        return `Variante seleccionada: ${found.sku} · ${found.variantName}.`;
    });
    const scanForPlacement = (code: string) => void scanInto(code, found => {
        const row = unlocatedRows.find(item => item.variantId === found.variantId && item.onHand > item.allocated);
        if (!row) return `${found.sku} no tiene pares libres sin percha.`;
        setPlaceSource(`${row.variantId}:${row.sourceLocationId}`);
        return `Origen seleccionado: ${row.sku} · ${row.sourceName}.`;
    });
    const scanForMove = (code: string) => void scanInto(code, found => {
        const rows = (stockData?.warehouseInventory ?? []).filter(item => item.variantId === found.variantId && item.available > 0);
        if (!rows.length) return `${found.sku} no tiene pares libres en perchas.`;
        setMoveSource(`${rows[0].variantId}:${rows[0].shelfId}`);
        return rows.length > 1 ? `${found.sku} está en ${rows.map(row => row.shelfCode).join(', ')}; se eligió ${rows[0].shelfCode}, cámbialo si hace falta.` : `Origen seleccionado: ${found.sku} en ${rows[0].shelfCode}.`;
    });
    const scanForStock = (code: string) => void scanInto(code, found => {
        setStockFilter(found.sku);
        const shelves = (stockData?.warehouseInventory ?? []).filter(item => item.variantId === found.variantId).map(item => `${item.shelfCode} (${item.available} libres)`);
        return shelves.length ? `${found.sku} · ${found.variantName}: ${shelves.join(', ')}.` : `${found.sku} no tiene existencias en perchas.`;
    });
    const unlocatedRows = unlocatedData?.warehouseUnlocatedStock ?? [];
    const unlocatedPairs = unlocatedRows.reduce((sum, row) => sum + Math.max(0, row.onHand - row.allocated), 0);
    const unlocatedVariants = new Set(unlocatedRows.map(row => row.variantId)).size;

    async function createShelf(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setBusy(true); setMessage('');
        try {
            await api.mutate(createShelfMutation, { input: { code: String(data.get('code') || ''), description: String(data.get('description') || ''), sourceLocationId: String(data.get('sourceLocationId') || '') || undefined } });
            form.reset(); await Promise.all(['warehouse-shelves', 'warehouse-inventory', 'warehouse-unlocated', 'warehouse-picking'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
            setMessage(data.get('sourceLocationId') ? 'Ubicación vinculada a la percha; se conservaron las existencias, reservas e historial.' : 'Percha creada.');
        } catch (error) { setMessage(messageOf(error)); } finally { setBusy(false); }
    }

    async function postStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setBusy(true); setMessage('');
        try {
            await api.mutate(mode === 'receive' ? receiveMutation : adjustMutation, { input: {
                variantId: selectedVariant, shelfId: String(data.get('shelfId') || ''),
                quantity: Number(data.get('quantity')), reason: String(data.get('reason') || ''),
            } });
            form.reset(); setSelectedVariant(''); setVariantSearch('');
            await Promise.all(['warehouse-inventory', 'warehouse-unlocated', 'warehouse-shelves', 'warehouse-kardex'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
            setMessage(mode === 'receive' ? 'Recepción confirmada y stock actualizado.' : 'Ajuste registrado en el kardex.');
        } catch (error) { setMessage(messageOf(error)); } finally { setBusy(false); }
    }

    async function placeStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const source = unlocatedData?.warehouseUnlocatedStock.find(row => `${row.variantId}:${row.sourceLocationId}` === data.get('source'));
        if (!source) return;
        setBusy(true); setMessage('');
        try {
            await api.mutate(placeMutation, { input: { variantId: source.variantId, sourceLocationId: source.sourceLocationId, shelfId: String(data.get('shelfId')), quantity: Number(data.get('quantity')) } });
            form.reset(); setPlaceSource('');
            await Promise.all(['warehouse-inventory', 'warehouse-unlocated', 'warehouse-shelves', 'warehouse-kardex'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
            setMessage('Pares trasladados a la percha sin cambiar el total del inventario.');
        } catch (error) { setMessage(messageOf(error)); } finally { setBusy(false); }
    }

    async function moveStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const source = stockData?.warehouseInventory.find(row => `${row.variantId}:${row.shelfId}` === data.get('source'));
        if (!source) return;
        setBusy(true); setMessage('');
        try {
            await api.mutate(moveMutation, { input: { variantId: source.variantId, fromShelfId: source.shelfId, toShelfId: String(data.get('toShelfId')), quantity: Number(data.get('quantity')), reason: String(data.get('reason') || '') } });
            form.reset(); setMoveSource('');
            await Promise.all(['warehouse-inventory', 'warehouse-shelves', 'warehouse-kardex'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
            setMessage('Pares trasladados entre perchas sin cambiar el total.');
        } catch (error) { setMessage(messageOf(error)); } finally { setBusy(false); }
    }

    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Recepción física y perchas</h1><p className="text-sm text-muted-foreground">Canal: {activeChannel?.code || 'Selecciona tu almacén'}. El ingreso se suma al stock físico de la percha elegida.</p></div>
        {shelvesError && <p role="alert" className="text-destructive">No se pudieron cargar las perchas. Selecciona el canal de tu almacén.</p>}
        {shelvesData && !shelvesData.warehouseShelves.length && <p role="alert" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>Este almacén aún no tiene perchas.</strong> La tienda solo vende los pares ubicados en una percha activa: crea la primera en «Perchas y ubicaciones» y después registra o ubica tu stock en ella.
        </p>}
        {unlocatedPairs > 0 && <p role="alert" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>{unlocatedPairs} pares sin ubicar no se venden.</strong> Están fuera de percha ({unlocatedVariants} variantes). Ubícalos en «Stock anterior sin percha» para que aparezcan en la tienda; el traslado queda en el kardex.
        </p>}
        <div className="grid gap-5 lg:grid-cols-2">
            <Card><CardHeader><CardTitle>Perchas y ubicaciones</CardTitle></CardHeader><CardContent className="space-y-4">
                <PermissionGuard requires="UpdateSeller"><form onSubmit={event => void createShelf(event)} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <label className="text-sm">Código<input name="code" className={fieldClass} placeholder="P-A01" required maxLength={60} /></label>
                    <label className="text-sm">Descripción<input name="description" className={fieldClass} placeholder="Fila A, nivel 1" maxLength={255} /></label>
                    <label className="text-sm sm:col-span-2">Ubicación anterior (opcional)<select name="sourceLocationId" className={fieldClass}><option value="">Crear una ubicación nueva</option>{Array.from(new Map((unlocatedData?.warehouseUnlocatedStock || []).map(row => [row.sourceLocationId, row])).values()).map(row => <option key={row.sourceLocationId} value={row.sourceLocationId}>{row.sourceName}</option>)}</select><span className="mt-1 block text-xs text-muted-foreground">Vincula una ubicación existente para conservar sus pares y reservas sin mover ni duplicar stock.</span></label><Button type="submit" disabled={busy} className="self-end">Agregar</Button>
                </form></PermissionGuard>
                <div className="max-h-72 overflow-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-2 text-left">Percha</th><th className="p-2 text-left">Descripción</th><th className="p-2 text-right">Pares</th></tr></thead><tbody>{shelvesData?.warehouseShelves.map(shelf => <tr key={shelf.id} className="border-t"><td className="p-2 font-medium">{shelf.code}</td><td className="p-2">{shelf.description || '—'}</td><td className="p-2 text-right">{shelf.pairs}</td></tr>)}</tbody></table></div>
            </CardContent></Card>
            <Card><CardHeader><CardTitle>Registrar movimiento físico</CardTitle></CardHeader><CardContent>
                <form onSubmit={event => void postStock(event)} className="space-y-3">
                    <div className="flex gap-2"><Button type="button" variant={mode === 'receive' ? 'default' : 'outline'} onClick={() => setMode('receive')}>Ingreso del taller</Button><PermissionGuard requires="UpdateSeller"><Button type="button" variant={mode === 'adjust' ? 'default' : 'outline'} onClick={() => setMode('adjust')}>Ajuste justificado</Button></PermissionGuard></div>
                    <CodeScanner onCode={scanForMovement} label="Escanear etiqueta (QR o código de barras)" />
                    <label className="block text-sm">Buscar variante por SKU<input className={fieldClass} value={variantSearch} onChange={event => { setVariantSearch(event.target.value); setSelectedVariant(''); }} placeholder="Código SKU" /></label>
                    <label className="block text-sm">Variante<select className={fieldClass} value={selectedVariant} onChange={event => setSelectedVariant(event.target.value)} required><option value="">Selecciona una variante</option>{variantsData?.productVariants.items.map(variant => <option key={variant.id} value={variant.id}>{variant.sku} · {variant.name}</option>)}</select></label>
                    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Percha<select name="shelfId" className={fieldClass} required><option value="">Selecciona una percha</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">{mode === 'receive' ? 'Pares recibidos' : 'Diferencia de pares (+ / -)'}<input name="quantity" type="number" step="1" min={mode === 'receive' ? 1 : undefined} className={fieldClass} required /></label></div>
                    <label className="block text-sm">Referencia o motivo<input name="reason" className={fieldClass} placeholder={mode === 'receive' ? 'Remisión del taller' : 'Explica el conteo o merma'} minLength={mode === 'adjust' ? 8 : undefined} required={mode === 'adjust'} maxLength={500} /></label>
                    <Button type="submit" disabled={busy || !selectedVariant}>{busy ? 'Guardando…' : mode === 'receive' ? 'Confirmar recepción' : 'Registrar ajuste'}</Button>
                </form>
            </CardContent></Card>
        </div>
        <PermissionGuard requires="UpdateSeller">{!!unlocatedData?.warehouseUnlocatedStock.length && <Card><CardHeader><CardTitle>Stock anterior sin percha</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Ubica pares ya registrados. Este traslado conserva el total de existencias y excluye pares reservados.</p><form onSubmit={event => void placeStock(event)} className="grid gap-3 sm:grid-cols-4"><div className="sm:col-span-4"><CodeScanner onCode={scanForPlacement} label="Escanear etiqueta para ubicar" /></div><label className="text-sm">Origen<select name="source" className={fieldClass} required value={placeSource} onChange={event => setPlaceSource(event.target.value)}><option value="">Selecciona variante</option>{unlocatedData.warehouseUnlocatedStock.map(row => <option key={`${row.variantId}:${row.sourceLocationId}`} value={`${row.variantId}:${row.sourceLocationId}`}>{row.sku} · {row.sourceName} · {row.onHand - row.allocated} libres</option>)}</select></label><label className="text-sm">Percha de destino<select name="shelfId" className={fieldClass} required><option value="">Selecciona percha</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">Pares<input name="quantity" type="number" min="1" step="1" className={fieldClass} required /></label><Button type="submit" className="self-end" disabled={busy}>Ubicar pares</Button></form></CardContent></Card>}</PermissionGuard>
        {!!stockData?.warehouseInventory.length && <Card><CardHeader><CardTitle>Trasladar entre perchas</CardTitle></CardHeader><CardContent><form onSubmit={event => void moveStock(event)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><div className="sm:col-span-2 lg:col-span-5"><CodeScanner onCode={scanForMove} label="Escanear etiqueta para trasladar" /></div><label className="text-sm">Variante y origen<select name="source" className={fieldClass} required value={moveSource} onChange={event => setMoveSource(event.target.value)}><option value="">Selecciona stock libre</option>{stockData.warehouseInventory.filter(row => row.available > 0).map(row => <option key={`${row.variantId}:${row.shelfId}`} value={`${row.variantId}:${row.shelfId}`}>{row.sku} · {row.shelfCode} · {row.available} libres</option>)}</select></label><label className="text-sm">Destino<select name="toShelfId" className={fieldClass} required><option value="">Selecciona percha</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">Pares<input name="quantity" type="number" min="1" step="1" className={fieldClass} required /></label><label className="text-sm">Motivo<input name="reason" className={fieldClass} required minLength={4} maxLength={400} placeholder="Reorganización de bodega" /></label><Button type="submit" className="self-end" disabled={busy}>Trasladar</Button></form></CardContent></Card>}
        <Card><CardHeader><CardTitle>Existencias ubicadas</CardTitle></CardHeader><CardContent><div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start"><input className={fieldClass} value={stockFilter} onChange={event => setStockFilter(event.target.value)} placeholder="Filtrar por SKU o nombre" aria-label="Filtrar existencias" /><CodeScanner onCode={scanForStock} label="¿Dónde está este par?" /></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Variante</th><th className="p-2">Percha</th><th className="p-2 text-right">Físico</th><th className="p-2 text-right">Reservado</th><th className="p-2 text-right">Libre</th></tr></thead><tbody>{filteredStock.map(row => <tr key={`${row.variantId}-${row.shelfId}`} className="border-t"><td className="p-2"><span className="font-medium">{row.sku}</span><br />{row.variantName}</td><td className="p-2">{row.shelfCode}</td><td className="p-2 text-right">{row.onHand}</td><td className="p-2 text-right">{row.allocated}</td><td className="p-2 text-right">{row.available}</td></tr>)}</tbody></table></div>{!stockData?.warehouseInventory.length && <p className="pt-3 text-sm text-muted-foreground">Todavía no hay existencias ubicadas en perchas.</p>}</CardContent></Card>
    </div>;
}

/** ECOMM-149: pares de un pedido por estado, para la tarjeta. */
const STATUS_STYLES: Record<PickStatus, string> = {
    READY: 'bg-emerald-600 text-white', IN_PROGRESS: 'bg-blue-100 text-blue-900', PENDING: 'bg-muted text-foreground', BLOCKED: 'bg-amber-100 text-amber-950',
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

/**
 * ECOMM-149: Alistamiento. A la izquierda, los pedidos por alistar en tarjetas (una columna) con un botón de QR que abre la
 * cámara para ese pedido; a la derecha, el detalle del pedido elegido con sus perchas y el ingreso con lector USB. Un par
 * que no corresponde se marca en rojo sobre la cámara, con sonido y vibración.
 */
function Picking() {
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
                    {rejected && <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 p-3 text-sm font-medium text-red-900" data-pick-rejected>
                        <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{rejected}
                    </p>}
                </>}
            </DialogContent>
        </Dialog>
    </div>;
}

function PickDetail({ order, fixed, onFix, code, onCode, busy, rejected, onSubmit, onCamera }: {
    order: PickOrder; fixed: { lineId: string; shelfId: string } | null; onFix: (value: { lineId: string; shelfId: string } | null) => void;
    code: string; onCode: (value: string) => void; busy: boolean; rejected: string; onSubmit: () => void; onCamera: () => void;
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
            {order.lines.filter(line => line.unlocated > 0).map(line => <p key={line.id} role="alert" className="rounded-md bg-amber-100 p-3 text-sm text-amber-950">{line.sku}: {line.unlocated} pares reservados sin percha activa. El administrador debe regularizar esta reserva antes del alistamiento y despacho.</p>)}
            <div className="overflow-x-auto rounded-md border">
                <table className="w-full min-w-[560px] text-sm">
                    <thead className="bg-muted/50 text-left"><tr><th className="p-2">Producto</th><th className="p-2">Percha</th><th className="p-2 text-right">Requeridos</th><th className="p-2 text-right">Validados</th><th className="p-2">Estado</th></tr></thead>
                    <tbody>{order.lines.flatMap(line => line.shelves.map(shelf => {
                        const isFixed = fixed?.lineId === line.id && fixed.shelfId === shelf.shelfId;
                        const done = shelf.scanned >= shelf.quantity;
                        return <tr key={`${line.id}-${shelf.shelfId}`} className={`border-t ${isFixed ? 'bg-primary/10' : ''} ${done ? '' : 'cursor-pointer hover:bg-muted/50'}`}
                            onClick={() => { if (!done) onFix(isFixed ? null : { lineId: line.id, shelfId: shelf.shelfId }); }} aria-selected={isFixed}>
                            <td className="p-2"><span className="block font-medium">{line.productName || line.sku}{line.productCode ? ` (${line.productCode})` : ''}</span><span className="block text-xs text-muted-foreground">{line.variantName} · {line.sku}</span></td>
                            <td className="p-2 font-medium">{shelf.code}{isFixed && <span className="ml-1 text-xs text-primary">(fijada)</span>}</td>
                            <td className="p-2 text-right">{shelf.quantity}</td>
                            <td className="p-2 text-right">{shelf.scanned}</td>
                            <td className={`p-2 ${done ? 'text-green-700' : 'text-amber-700'}`}>{done ? '✓ Validado' : 'Pendiente'}</td>
                        </tr>;
                    }))}</tbody>
                </table>
            </div>
            <p className="text-xs text-muted-foreground">Cada QR se asigna solo a la percha pendiente de su variante. Para fijar otra percha, pulsa su fila.</p>
            <form onSubmit={event => { event.preventDefault(); onSubmit(); }} className="flex gap-2">
                <input className={fieldClass} value={code} onChange={event => onCode(event.target.value)} placeholder="QR individual de la caja (lector conectado)" aria-label="Código QR leído" />
                <Button type="submit" disabled={busy || !code.trim()}>Validar</Button>
            </form>
            {rejected && <p role="alert" className="flex items-start gap-2 rounded-md border-2 border-red-600 bg-red-50 p-3 text-sm font-medium text-red-900"><XCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{rejected}</p>}
            <p className={`text-sm ${summary.status === 'READY' ? 'font-medium text-green-700' : ''}`}>{summary.status === 'READY' ? '✓ Pedido alistado. Ya puedes despacharlo en Pagos y despacho.' : 'El despacho queda bloqueado hasta validar todos los pares.'}</p>
        </CardContent>
    </Card>;
}

function Kardex() {
    const [filter, setFilter] = useState({ sku: '', type: '', from: '', to: '', userId: '', skip: 0, take: 30 });
    const [scanError, setScanError] = useState('');
    async function scanSku(code: string) {
        setScanError('');
        try { const found = await lookupScan(code); setFilter(current => ({ ...current, sku: found.sku, skip: 0 })); } catch (error) { setScanError(messageOf(error)); }
    }
    const { data, error } = useWarehouseQuery<{ warehouseKardex: { totalItems: number; items: KardexEntry[] } }>('warehouse-kardex', kardexQuery, { filter: Object.fromEntries(Object.entries(filter).filter(([key, value]) => value || key === 'skip' || key === 'take')) });
    const { data: actors } = useWarehouseQuery<{ warehouseKardexActors: Array<{ id: string; name: string }> }>('warehouse-kardex-actors', actorsQuery);
    return <div className="mx-auto max-w-7xl space-y-5 p-6"><div><h1 className="text-2xl font-semibold">Kardex de existencias</h1><p className="text-sm text-muted-foreground">Movimientos cronológicos de Vendure, sin edición ni eliminación desde esta bitácora.</p></div>
        <Card><CardHeader><CardTitle>Filtros</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm">SKU o código del modelo<input className={fieldClass} value={filter.sku} onChange={event => setFilter({ ...filter, sku: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Movimiento<select className={fieldClass} value={filter.type} onChange={event => setFilter({ ...filter, type: event.target.value, skip: 0 })}><option value="">Todos</option>{['ADJUSTMENT', 'ALLOCATION', 'RELEASE', 'SALE', 'CANCELLATION'].map(type => <option key={type} value={type}>{type}</option>)}</select></label>
            <label className="text-sm">Desde<input type="date" className={fieldClass} value={filter.from} onChange={event => setFilter({ ...filter, from: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Hasta<input type="date" className={fieldClass} value={filter.to} onChange={event => setFilter({ ...filter, to: event.target.value, skip: 0 })} /></label>
            <div className="sm:col-span-2 lg:col-span-5"><CodeScanner onCode={code => void scanSku(code)} label="Filtrar escaneando una etiqueta" />{scanError && <p role="alert" className="mt-1 text-sm text-destructive">{scanError}</p>}</div>
            <label className="text-sm">Usuario<select className={fieldClass} value={filter.userId} onChange={event => setFilter({ ...filter, userId: event.target.value, skip: 0 })}><option value="">Todos</option>{actors?.warehouseKardexActors.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}</select></label>
        </CardContent></Card>
        {error && <p role="alert" className="text-destructive">No se pudo cargar el kardex. Revisa los filtros y el canal activo.</p>}
        <Card><CardHeader><CardTitle>Movimientos ({data?.warehouseKardex.totalItems || 0})</CardTitle></CardHeader><CardContent>{/* ECOMM-104: en el celular, una tarjeta por movimiento; la tabla de 8 columnas no cabe. */}<ul className="space-y-2 md:hidden">{data?.warehouseKardex.items.map(row => <li key={row.id} className="rounded-md border p-3 text-sm"><div className="flex items-start justify-between gap-3"><p className="font-medium">{row.operation || row.type}</p><p className={`shrink-0 text-base font-semibold ${row.quantity < 0 ? 'text-destructive' : ''}`}>{row.quantity} {Math.abs(row.quantity) === 1 ? 'par' : 'pares'}</p></div><p className="break-all">{row.modelCode || '—'} / {row.sku}</p><p className="text-muted-foreground">Ubicación {row.locationCode} · Físico {row.onHandAfter} · Reservado {row.allocatedAfter}</p><p className="text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleString('es-EC')} · {row.actorName || 'Sistema'}{row.reason ? ` · ${row.reason}` : ''}</p></li>)}</ul><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Modelo / SKU</th><th className="p-2">Ubicación</th><th className="p-2">Tipo</th><th className="p-2 text-right">Cantidad</th><th className="p-2 text-right">Físico</th><th className="p-2 text-right">Reservado</th><th className="p-2">Usuario / motivo</th></tr></thead><tbody>{data?.warehouseKardex.items.map(row => <tr key={row.id} className="border-t"><td className="whitespace-nowrap p-2">{new Date(row.createdAt).toLocaleString('es-EC')}</td><td className="p-2">{row.modelCode || '—'} / {row.sku}</td><td className="p-2">{row.locationCode}</td><td className="p-2">{row.operation || row.type}</td><td className="p-2 text-right">{row.quantity}</td><td className="p-2 text-right">{row.onHandAfter}</td><td className="p-2 text-right">{row.allocatedAfter}</td><td className="p-2">{row.actorName || 'Sistema'}{row.reason ? ` · ${row.reason}` : ''}</td></tr>)}</tbody></table></div><div className="mt-4 flex items-center justify-end gap-3"><Button variant="outline" disabled={filter.skip === 0} onClick={() => setFilter({ ...filter, skip: Math.max(0, filter.skip - filter.take) })}>Anterior</Button><span className="text-sm">{filter.skip + 1}–{Math.min(filter.skip + filter.take, data?.warehouseKardex.totalItems || 0)}</span><Button variant="outline" disabled={filter.skip + filter.take >= (data?.warehouseKardex.totalItems || 0)} onClick={() => setFilter({ ...filter, skip: filter.skip + filter.take })}>Siguiente</Button></div></CardContent></Card>
    </div>;
}

export function WarehousePage({ tab }: { tab: 'receipts' | 'picking' | 'kardex' }) {
    return tab === 'receipts' ? <Receipts /> : tab === 'picking' ? <Picking /> : <Kardex />;
}
