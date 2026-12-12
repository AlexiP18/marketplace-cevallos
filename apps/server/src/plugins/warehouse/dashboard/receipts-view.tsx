import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, Tabs, TabsContent, TabsList, TabsTrigger, useChannel, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useRef, useState } from 'react';
import { PairPlacementCard, ReceiptNotice, RecentReceiptsCard, RelocationTasksCard, SerializationCard } from './pair-operations';
import { ShelvesPanel } from './shelves-panel';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { useActionToast } from '../../shared/dashboard/action-toast';
import {
    adjustMutation,
    fieldClass,
    inventoryQuery,
    lookupScan,
    messageOf,
    moveMutation,
    newRequestKey,
    placeMutation,
    receiveMutation,
    relocationTasksQuery,
    shelvesQuery,
    unlocatedQuery,
    useWarehouseQuery,
    variantsQuery,
    type ReceiptResult,
    type RelocationTask,
    type ScanLookup,
    type Shelf,
    type Stock,
    type Unlocated,
} from './warehouse-queries';

/** ECOMM-209: pestañas de la página, en el orden del trabajo. `?pestana=` abre una directamente. */
const TABS = ['perchas', 'movimiento', 'ubicar', 'ingresos', 'trasladar', 'existencias'] as const;
type TabId = typeof TABS[number];
const tabFrom = (search: string): TabId => TABS.find(id => id === new URLSearchParams(search).get('pestana')?.replace(/"/g, '')) ?? 'perchas';
const tabClass = 'h-8 grow px-3';

export function ReceiptsView() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data: shelvesData, error: shelvesError } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const { data: stockData } = useWarehouseQuery<{ warehouseInventory: Stock[] }>('warehouse-inventory', inventoryQuery);
    const { data: unlocatedData } = useWarehouseQuery<{ warehouseUnlocatedStock: Unlocated[] }>('warehouse-unlocated', unlocatedQuery);
    const { data: relocationData } = useWarehouseQuery<{ warehouseRelocationTasks: RelocationTask[] }>('warehouse-relocation', relocationTasksQuery);
    const [tab, setTab] = useState<TabId>(() => tabFrom(window.location.search));
    const [variantSearch, setVariantSearch] = useState('');
    const [selectedVariant, setSelectedVariant] = useState('');
    const { data: variantsData } = useWarehouseQuery<{ productVariants: { items: Array<{ id: string; sku: string; name: string }> } }>('warehouse-variants', variantsQuery, { search: variantSearch });
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    const [busy, setBusy] = useState(false);
    const [mode, setMode] = useState<'receive' | 'adjust'>('receive');
    // ECOMM-202: el ajuste lleva un código de motivo; «Otro» pide una nota más larga.
    const [adjustReason, setAdjustReason] = useState<AdjustmentReason | ''>('');
    // ECOMM-200: una clave por ingreso; si el envío falla se reutiliza, así un reintento no suma dos veces.
    const requestKey = useRef(newRequestKey());
    const [receipt, setReceipt] = useState<ReceiptResult | null>(null);
    const [placeSource, setPlaceSource] = useState('');
    const [moveSource, setMoveSource] = useState('');
    const [stockFilter, setStockFilter] = useState('');
    // ECOMM-205: el QR que «Por reubicar» manda a la tarjeta de ubicación.
    const [presetCode, setPresetCode] = useState('');
    const filteredStock = (stockData?.warehouseInventory ?? []).filter(row => !stockFilter || `${row.sku} ${row.variantName}`.toLowerCase().includes(stockFilter.toLowerCase()));
    const unlocatedRows = unlocatedData?.warehouseUnlocatedStock ?? [];
    const unlocatedPairs = unlocatedRows.reduce((sum, row) => sum + Math.max(0, row.onHand - row.allocated), 0);
    const unlocatedVariants = new Set(unlocatedRows.map(row => row.variantId)).size;

    /** Lee un código y aplica la variante encontrada al formulario indicado. */
    async function scanInto(code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) {
        setMessage('');
        setFailure('');
        try {
            const result = apply(await lookupScan(code));
            if (typeof result === 'string') setMessage(result);
            else if (result.error) setFailure(result.text);
            else setMessage(result.text);
        } catch (error) { setFailure(messageOf(error)); }
    }
    const scanForMovement = (code: string) => void scanInto(code, found => {
        setVariantSearch(found.sku); setSelectedVariant(found.variantId);
        return `Variante seleccionada: ${found.sku} · ${found.variantName}.`;
    });
    const scanForPlacement = (code: string) => void scanInto(code, found => {
        const row = unlocatedRows.find(item => item.variantId === found.variantId && item.onHand > item.allocated);
        if (!row) return { text: `${found.sku} no tiene pares libres sin percha.`, error: true };
        setPlaceSource(`${row.variantId}:${row.sourceLocationId}`);
        return `Origen seleccionado: ${row.sku} · ${row.sourceName}.`;
    });
    const scanForMove = (code: string) => void scanInto(code, found => {
        const rows = (stockData?.warehouseInventory ?? []).filter(item => item.variantId === found.variantId && item.available > 0);
        if (!rows.length) return { text: `${found.sku} no tiene pares libres en perchas.`, error: true };
        setMoveSource(`${rows[0].variantId}:${rows[0].shelfId}`);
        return rows.length > 1 ? `${found.sku} está en ${rows.map(row => row.shelfCode).join(', ')}; se eligió ${rows[0].shelfCode}, cámbialo si hace falta.` : `Origen seleccionado: ${found.sku} en ${rows[0].shelfCode}.`;
    });
    const scanForStock = (code: string) => void scanInto(code, found => {
        setStockFilter(found.sku);
        const shelves = (stockData?.warehouseInventory ?? []).filter(item => item.variantId === found.variantId).map(item => `${item.shelfCode} (${item.available} libres)`);
        return shelves.length ? `${found.sku} · ${found.variantName}: ${shelves.join(', ')}.` : { text: `${found.sku} no tiene existencias en perchas.`, error: true };
    });

    function openTab(next: TabId) {
        setTab(next);
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${next === 'perchas' ? '' : `?pestana=${next}`}`);
    }
    /** Consultas que cambian con un ingreso, un ajuste o un traslado, incluidos los diagramas de las perchas. */
    const refreshStock = () => Promise.all(['warehouse-inventory', 'warehouse-unlocated', 'warehouse-shelves', 'warehouse-shelf-map', 'warehouse-shelf-products', 'warehouse-kardex', 'warehouse-receipts', 'warehouse-serialization'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));

    async function postStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        if (busy) return;
        setBusy(true); setMessage(''); setFailure(''); setReceipt(null);
        try {
            const shelfId = String(data.get('shelfId') || '');
            const base = { variantId: selectedVariant, quantity: Number(data.get('quantity')), reason: String(data.get('reason') || '') };
            if (mode === 'receive') {
                const result = await api.mutate(receiveMutation, { input: { ...base, shelfId: shelfId || null, requestKey: requestKey.current } }) as { receiveWarehouseStock: ReceiptResult };
                requestKey.current = newRequestKey();
                setReceipt(result.receiveWarehouseStock);
            } else {
                await api.mutate(adjustMutation, { input: { ...base, shelfId, reasonCode: String(data.get('reasonCode') || '') } });
                setMessage('Ajuste registrado en el kardex.');
                setAdjustReason('');
            }
            form.reset(); setSelectedVariant(''); setVariantSearch('');
            await refreshStock();
        } catch (error) { setFailure(messageOf(error)); } finally { setBusy(false); }
    }

    async function placeStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const source = unlocatedData?.warehouseUnlocatedStock.find(row => `${row.variantId}:${row.sourceLocationId}` === data.get('source'));
        if (!source) return;
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(placeMutation, { input: { variantId: source.variantId, sourceLocationId: source.sourceLocationId, shelfId: String(data.get('shelfId')), quantity: Number(data.get('quantity')) } });
            form.reset(); setPlaceSource('');
            await refreshStock();
            setMessage('Pares trasladados a la percha sin cambiar el total del inventario.');
        } catch (error) { setFailure(messageOf(error)); } finally { setBusy(false); }
    }

    async function moveStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const source = stockData?.warehouseInventory.find(row => `${row.variantId}:${row.shelfId}` === data.get('source'));
        if (!source) return;
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(moveMutation, { input: { variantId: source.variantId, fromShelfId: source.shelfId, toShelfId: String(data.get('toShelfId')), quantity: Number(data.get('quantity')), reason: String(data.get('reason') || '') } });
            form.reset(); setMoveSource('');
            await refreshStock();
            setMessage('Pares trasladados entre perchas sin cambiar el total.');
        } catch (error) { setFailure(messageOf(error)); } finally { setBusy(false); }
    }

    const linkButton = 'inline-flex min-h-6 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
    const relocations = relocationData?.warehouseRelocationTasks.length ?? 0;
    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Recepción física y perchas</h1><p className="max-w-[75ch] text-sm text-muted-foreground">Canal: {activeChannel?.code || 'Selecciona tu almacén'}. Cada par ingresado recibe su propio QR. Sin percha, el ingreso queda en recepción (no se vende) hasta ubicar cada par escaneándolo.</p></div>
        {shelvesError && <p role="alert" className="text-destructive">No se pudieron cargar las perchas. Selecciona el canal de tu almacén.</p>}
        {shelvesData && !shelvesData.warehouseShelves.length && <p role="alert" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>Este almacén aún no tiene perchas.</strong> La tienda solo vende los pares ubicados en una percha activa: crea la primera en {tab === 'perchas' ? '«Perchas y ubicaciones»' : <button type="button" className={linkButton} onClick={() => openTab('perchas')}>Perchas y ubicaciones</button>} y después registra o ubica tu stock en ella.
        </p>}
        {unlocatedPairs > 0 && <p role="alert" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>{unlocatedPairs} pares sin ubicar no se venden.</strong> Están fuera de percha ({unlocatedVariants} variantes). Ubícalos en «Stock anterior sin percha», en {tab === 'ubicar' ? 'esta pestaña' : <button type="button" className={linkButton} onClick={() => openTab('ubicar')}>Ubicar cajas escaneando</button>}, para que aparezcan en la tienda; el traslado queda en el kardex.
        </p>}
        {/* ECOMM-209: una pestaña por tarea. Los paneles siguen montados para no perder lo escrito ni la percha elegida al
            cambiar de pestaña; los escáneres solo existen en la pestaña visible, así la cámara se apaga. */}
        <Tabs value={tab} onValueChange={value => openTab(value as TabId)} className="gap-4" data-receipts-tabs>
            <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 p-1">
                <TabsTrigger value="perchas" data-tour="shelves" className={tabClass}>Perchas y ubicaciones</TabsTrigger>
                <TabsTrigger value="movimiento" data-tour="stock-movement" className={tabClass}>Registrar movimiento físico</TabsTrigger>
                <TabsTrigger value="ubicar" data-tour="place-boxes" className={tabClass}>Ubicar cajas escaneando{relocations > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{relocations}<span className="sr-only"> por reubicar</span></span>}</TabsTrigger>
                <TabsTrigger value="ingresos" data-tour="receipts" className={tabClass}>Ingresos con QR</TabsTrigger>
                <TabsTrigger value="trasladar" data-tour="move-stock" className={tabClass}>Trasladar entre perchas</TabsTrigger>
                <TabsTrigger value="existencias" data-tour="located-stock" className={tabClass}>Existencias ubicadas</TabsTrigger>
            </TabsList>
            <TabsContent value="perchas" keepMounted><ShelvesPanel unlocated={unlocatedRows} onMessage={setMessage} onFailure={setFailure} /></TabsContent>
            <TabsContent value="movimiento" keepMounted><div className="max-w-3xl">
            <Card><CardHeader><CardTitle>Registrar movimiento físico</CardTitle></CardHeader><CardContent>
                <form onSubmit={event => void postStock(event)} className="space-y-3">
                    <div className="flex gap-2"><Button type="button" variant={mode === 'receive' ? 'default' : 'outline'} onClick={() => setMode('receive')}>Ingreso del taller</Button><PermissionGuard requires="UpdateSeller"><Button type="button" variant={mode === 'adjust' ? 'default' : 'outline'} onClick={() => setMode('adjust')}>Ajuste justificado</Button></PermissionGuard></div>
                    {tab === 'movimiento' && <CodeScanner onCode={scanForMovement} label="Escanear etiqueta (QR o código de barras)" />}
                    <label className="block text-sm">Buscar variante por SKU<input className={fieldClass} value={variantSearch} onChange={event => { setVariantSearch(event.target.value); setSelectedVariant(''); }} placeholder="Código SKU" /></label>
                    <label className="block text-sm">Variante<select className={fieldClass} value={selectedVariant} onChange={event => setSelectedVariant(event.target.value)} required><option value="">Selecciona una variante</option>{variantsData?.productVariants.items.map(variant => <option key={variant.id} value={variant.id}>{variant.sku} · {variant.name}</option>)}</select></label>
                    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Percha<select key={mode} name="shelfId" className={fieldClass} required={mode === 'adjust'}><option value="">{mode === 'receive' ? 'En recepción, sin percha' : 'Selecciona una percha'}</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">{mode === 'receive' ? 'Pares recibidos' : 'Diferencia de pares (+ / -)'}<input name="quantity" type="number" step="1" min={mode === 'receive' ? 1 : undefined} className={fieldClass} required /></label></div>
                    {mode === 'adjust' && <label className="block text-sm">Motivo del ajuste<select name="reasonCode" className={fieldClass} required value={adjustReason} onChange={event => setAdjustReason(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>}
                    <label className="block text-sm">{mode === 'receive' ? 'Referencia' : 'Nota del ajuste'}<input name="reason" className={fieldClass} placeholder={mode === 'receive' ? 'Remisión del taller' : adjustReason === 'OTRO' ? 'Explica el motivo (al menos 15 caracteres)' : 'Qué se encontró y dónde'} minLength={mode === 'adjust' ? (adjustReason ? minimumAdjustmentNote(adjustReason) : 8) : undefined} required={mode === 'adjust'} maxLength={500} /></label>
                    <Button type="submit" disabled={!selectedVariant} aria-busy={busy}>{busy ? 'Guardando…' : mode === 'receive' ? 'Confirmar recepción' : 'Registrar ajuste'}</Button>
                </form>
                {receipt && <div className="mt-3"><ReceiptNotice result={receipt} onClose={() => setReceipt(null)} /></div>}
            </CardContent></Card>
            </div></TabsContent>
            <TabsContent value="ubicar" keepMounted className="space-y-5">
                <RelocationTasksCard onPlace={code => { setPresetCode(code); document.querySelector('[data-pair-placement]')?.scrollIntoView({ block: 'start' }); }} />
                <PairPlacementCard presetCode={presetCode} onPresetUsed={() => setPresetCode('')} active={tab === 'ubicar'} />
                <PermissionGuard requires="UpdateSeller">{!!unlocatedData?.warehouseUnlocatedStock.length && <Card><CardHeader><CardTitle>Stock anterior sin percha</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Ubica pares ya registrados. Este traslado conserva el total de existencias y excluye pares reservados.</p><form onSubmit={event => void placeStock(event)} className="grid gap-3 sm:grid-cols-4"><div className="sm:col-span-4">{tab === 'ubicar' && <CodeScanner onCode={scanForPlacement} label="Escanear etiqueta para ubicar" />}</div><label className="text-sm">Origen<select name="source" className={fieldClass} required value={placeSource} onChange={event => setPlaceSource(event.target.value)}><option value="">Selecciona variante</option>{unlocatedData.warehouseUnlocatedStock.map(row => <option key={`${row.variantId}:${row.sourceLocationId}`} value={`${row.variantId}:${row.sourceLocationId}`}>{row.sku} · {row.sourceName} · {row.onHand - row.allocated} libres</option>)}</select></label><label className="text-sm">Percha de destino<select name="shelfId" className={fieldClass} required><option value="">Selecciona percha</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">Pares<input name="quantity" type="number" min="1" step="1" className={fieldClass} required /></label><Button type="submit" className="self-end" disabled={busy}>Ubicar pares</Button></form></CardContent></Card>}</PermissionGuard>
            </TabsContent>
            <TabsContent value="ingresos" keepMounted className="space-y-5"><RecentReceiptsCard /><SerializationCard /></TabsContent>
            <TabsContent value="trasladar" keepMounted>
                {stockData?.warehouseInventory.length ? <Card><CardHeader><CardTitle>Trasladar entre perchas</CardTitle></CardHeader><CardContent><form onSubmit={event => void moveStock(event)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><div className="sm:col-span-2 lg:col-span-5">{tab === 'trasladar' && <CodeScanner onCode={scanForMove} label="Escanear etiqueta para trasladar" />}</div><label className="text-sm">Variante y origen<select name="source" className={fieldClass} required value={moveSource} onChange={event => setMoveSource(event.target.value)}><option value="">Selecciona stock libre</option>{stockData.warehouseInventory.filter(row => row.available > 0).map(row => <option key={`${row.variantId}:${row.shelfId}`} value={`${row.variantId}:${row.shelfId}`}>{row.sku} · {row.shelfCode} · {row.available} libres</option>)}</select></label><label className="text-sm">Destino<select name="toShelfId" className={fieldClass} required><option value="">Selecciona percha</option>{shelvesData?.warehouseShelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label><label className="text-sm">Pares<input name="quantity" type="number" min="1" step="1" className={fieldClass} required /></label><label className="text-sm">Motivo<input name="reason" className={fieldClass} required minLength={4} maxLength={400} placeholder="Reorganización de bodega" /></label><Button type="submit" className="self-end" disabled={busy}>Trasladar</Button></form></CardContent></Card> : <Card><CardHeader><CardTitle>Trasladar entre perchas</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">No hay pares en perchas para trasladar. Ubica cajas en una percha primero.</p></CardContent></Card>}
            </TabsContent>
            <TabsContent value="existencias" keepMounted>
                <Card><CardHeader><CardTitle>Existencias ubicadas</CardTitle></CardHeader><CardContent><div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start"><input className={fieldClass} value={stockFilter} onChange={event => setStockFilter(event.target.value)} placeholder="Filtrar por SKU o nombre" aria-label="Filtrar existencias" />{tab === 'existencias' && <CodeScanner onCode={scanForStock} label="¿Dónde está este par?" />}</div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Variante</th><th className="p-2">Percha</th><th className="p-2 text-right">Físico</th><th className="p-2 text-right">Reservado</th><th className="p-2 text-right">Libre</th></tr></thead><tbody>{filteredStock.map(row => <tr key={`${row.variantId}-${row.shelfId}`} className="border-t"><td className="p-2"><span className="font-medium">{row.sku}</span><br />{row.variantName}</td><td className="p-2">{row.shelfCode}</td><td className="p-2 text-right">{row.onHand}</td><td className="p-2 text-right">{row.allocated}</td><td className="p-2 text-right">{row.available}</td></tr>)}</tbody></table></div>{!stockData?.warehouseInventory.length && <p className="pt-3 text-sm text-muted-foreground">Todavía no hay existencias ubicadas en perchas.</p>}</CardContent></Card>
            </TabsContent>
        </Tabs>
    </div>;
}
