import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, toast, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Search, X } from 'lucide-react';
import { matchesPickLine, pickLineLabel } from './pick-line-search';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { useActionToast } from '../../shared/dashboard/action-toast';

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

type PickLineOption = PickOrder['lines'][number] & { orderCode: string };

/**
 * ECOMM-145: buscador de líneas por código del pedido, nombre o código del producto, variante o SKU. Sin elegir una, cada
 * QR se asigna solo a la línea pendiente de su variante.
 */
function LineSearch({ orders, value, onChange }: { orders: PickOrder[]; value: string; onChange: (id: string) => void }) {
    const options = useMemo<PickLineOption[]>(() => orders.flatMap(order => order.lines.filter(line => line.scanned < line.quantity || line.id === value).map(line => ({ ...line, orderCode: order.code }))), [orders, value]);
    const selected = options.find(option => option.id === value);
    const [text, setText] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const matches = options.filter(option => matchesPickLine(option, text)).slice(0, 30);
    useEffect(() => {
        const close = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, []);
    const choose = (option: PickLineOption) => { onChange(option.id); setText(''); setOpen(false); };
    return <div ref={box} className="relative text-sm" data-line-search>
        <label htmlFor="pick-line-search" className="block">Línea de pedido</label>
        <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input id="pick-line-search" role="combobox" aria-expanded={open} aria-controls="pick-line-options" aria-autocomplete="list" autoComplete="off"
                className={`${fieldClass} pl-8 pr-8`} placeholder={selected ? pickLineLabel(selected) : 'Busca por pedido, producto, código o SKU'}
                value={text} onFocus={() => setOpen(true)} onChange={event => { setText(event.target.value); setOpen(true); setActive(0); }}
                onKeyDown={event => {
                    if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive(index => Math.min(index + 1, matches.length - 1)); }
                    if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(index - 1, 0)); }
                    if (event.key === 'Enter' && open && matches[active]) { event.preventDefault(); choose(matches[active]); }
                    if (event.key === 'Escape') setOpen(false);
                }} />
            {(selected || text) && <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Quitar la línea elegida" onClick={() => { onChange(''); setText(''); }}><X className="size-4" /></button>}
        </div>
        {selected && !text && <p className="mt-1 truncate text-xs text-muted-foreground" title={pickLineLabel(selected)}>Elegida: {pickLineLabel(selected)}</p>}
        {open && <ul id="pick-line-options" role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
            {matches.length ? matches.map((option, index) => <li key={option.id} role="option" aria-selected={option.id === value}
                className={`cursor-pointer rounded px-2 py-1.5 ${index === active ? 'bg-muted' : ''} ${option.id === value ? 'font-semibold' : ''}`}
                onMouseEnter={() => setActive(index)} onMouseDown={event => { event.preventDefault(); choose(option); }}>
                <span className="block font-mono text-xs text-muted-foreground">{option.orderCode} · {option.sku}</span>
                <span className="block">{option.productName}{option.productCode ? ` (${option.productCode})` : ''} · {option.variantName}</span>
                <span className="block text-xs text-muted-foreground">{option.scanned} de {option.quantity} pares validados</span>
            </li>) : <li className="px-2 py-1.5 text-muted-foreground">No hay líneas pendientes que coincidan.</li>}
        </ul>}
    </div>;
}

function Picking() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error } = useWarehouseQuery<{ warehousePickOrders: PickOrder[] }>('warehouse-picking', pickQuery);
    const [lineId, setLineId] = useState('');
    const [shelfId, setShelfId] = useState('');
    const [code, setCode] = useState('');
    const [message, setMessage] = useState('');
    const [success, setSuccess] = useState(false);
    const [busy, setBusy] = useState(false);
    const selectedLine = data?.warehousePickOrders.flatMap(order => order.lines).find(line => line.id === lineId);

    /** Sin línea elegida, el QR selecciona la primera línea y percha pendientes de su variante. */
    async function target(value: string) {
        if (lineId && shelfId) return { line: lineId, shelf: shelfId };
        const found = await lookupScan(value);
        for (const order of data?.warehousePickOrders ?? []) for (const line of order.lines) {
            const shelf = line.variantId === found.variantId ? line.shelves.find(item => item.scanned < item.quantity) : undefined;
            if (shelf) { setLineId(line.id); setShelfId(shelf.shelfId); return { line: line.id, shelf: shelf.shelfId }; }
        }
        throw new Error(`${found.sku} no está pendiente en ningún pedido por alistar.`);
    }

    /** ECOMM-145: devuelve si el par se validó, para que la cámara marque el recuadro en verde y se cierre. */
    async function scan(value: string): Promise<boolean> {
        setBusy(true); setMessage('');
        try {
            const { line, shelf } = await target(value);
            const response = await api.mutate(scanMutation, { input: { orderLineId: line, shelfId: shelf, code: value } }) as { scanWarehousePair: { scanned: number; expected: number; shelfCode: string } };
            const done = response.scanWarehousePair.scanned >= response.scanWarehousePair.expected;
            const text = `✓ Par validado. ${response.scanWarehousePair.scanned} de ${response.scanWarehousePair.expected} pares en ${response.scanWarehousePair.shelfCode}.${done ? ' Línea completa.' : ''}`;
            setSuccess(true); setMessage(text);
            toast.success(text);
            setCode(''); if (done) { setLineId(''); setShelfId(''); }
            await client.invalidateQueries({ queryKey: ['warehouse-picking', activeChannel?.id] });
            return true;
        } catch (error) { setSuccess(false); setMessage(`✗ ${messageOf(error)}`); return false; } finally { setBusy(false); }
    }

    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Alistamiento con QR</h1><p className="text-sm text-muted-foreground">El pedido indica las perchas asignadas. Escanea cada caja antes del despacho, con un lector o con la cámara del celular. Usa etiquetas nuevas con QR individual.</p></div>
        {error && <p role="alert" className="text-destructive">No se pudieron cargar los pedidos del almacén.</p>}
        <PermissionGuard requires="ReadProduct"><Card><CardHeader><CardTitle>Validar par físico</CardTitle></CardHeader><CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
                <LineSearch orders={data?.warehousePickOrders ?? []} value={lineId} onChange={id => { setLineId(id); setShelfId(''); }} />
                <label className="block text-sm">Percha<select className={fieldClass} value={shelfId} onChange={event => setShelfId(event.target.value)}><option value="">Selecciona la ubicación</option>{selectedLine?.shelves.map(shelf => <option key={shelf.shelfId} value={shelf.shelfId}>{shelf.code} · {shelf.scanned}/{shelf.quantity}</option>)}</select></label>
            </div>
            <div className="space-y-3"><CodeScanner kinds={['qr']} continuous closeOnSuccess onCode={scan} label="Escanear caja con la cámara" /><p className="text-xs text-muted-foreground">Sin elegir línea, cada QR se asigna solo a la línea y percha pendientes de su variante.</p><form onSubmit={event => { event.preventDefault(); void scan(code); }} className="flex gap-2"><input className={fieldClass} value={code} onChange={event => setCode(event.target.value)} placeholder="QR individual de la caja" aria-label="Código QR leído" /><Button type="submit" disabled={busy || !code.trim()}>Validar</Button></form>{message && <p role={success ? 'status' : 'alert'} className={`flex items-start gap-2 rounded-md p-2 text-sm ${success ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}>{success && <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}{message}</p>}</div>
        </CardContent></Card></PermissionGuard>
        <div className="space-y-4">{data?.warehousePickOrders.map(order => <Card key={order.id}><CardHeader><CardTitle>Pedido {order.code}</CardTitle></CardHeader><CardContent>{order.lines.filter(line => line.unlocated > 0).map(line => <p key={line.id} role="alert" className="mb-3 rounded-md bg-amber-100 p-3 text-sm text-amber-950">{line.sku}: {line.unlocated} pares reservados sin percha activa. El administrador debe regularizar esta reserva antes del alistamiento y despacho.</p>)}<div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Variante</th><th className="p-2">Percha</th><th className="p-2 text-right">Requeridos</th><th className="p-2 text-right">Validados</th><th className="p-2">Estado</th></tr></thead><tbody>{order.lines.flatMap(line => line.shelves.map(shelf => <tr key={`${line.id}-${shelf.shelfId}`} className="border-t"><td className="p-2">{line.sku}</td><td className="p-2 font-medium">{shelf.code}</td><td className="p-2 text-right">{shelf.quantity}</td><td className="p-2 text-right">{shelf.scanned}</td><td className={`p-2 ${shelf.scanned >= shelf.quantity ? 'text-green-700' : 'text-amber-700'}`}>{shelf.scanned >= shelf.quantity ? '✓ Validado' : 'Pendiente'}</td></tr>))}</tbody></table></div><p className="mt-3 text-sm">{order.lines.every(line => line.unlocated === 0 && line.shelves.every(shelf => shelf.scanned >= shelf.quantity)) ? 'Pedido validado. Ya puedes registrar el despacho en el pedido.' : 'El despacho queda bloqueado hasta validar todos los pares.'}</p></CardContent></Card>)}</div>
        {!data?.warehousePickOrders.length && <p className="text-sm text-muted-foreground">No hay pedidos pagados pendientes de alistamiento en este canal.</p>}
    </div>;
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
