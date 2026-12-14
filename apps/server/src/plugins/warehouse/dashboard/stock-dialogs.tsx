import { api, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard } from '@vendure/dashboard';
import { type FormEvent, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { PairPlacementCard, RelocationTasksCard } from './pair-operations';
import { PlacementSaveBar, useLeaveGuard, usePlacementQueue } from './placement-save';
import { useRefreshPairs } from './use-refresh-pairs';
import { fieldClass, messageOf, placeMutation, type ScanLookup, type Shelf, type Stock, type Unlocated } from './warehouse-queries';

/** Lee un código y aplica la variante encontrada; devuelve el texto del aviso. */
type ScanInto = (code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) => Promise<void>;

/**
 * ECOMM-212: «Ubicar cajas escaneando» en un modal: lectura de cajas, cajas por reubicar y stock anterior por cantidad.
 * ECOMM-214: se abre con la percha de destino del ingreso, si tiene, y nada cambia hasta guardar.
 */
export function PlacementDialog({ presetShelf, shelves, unlocated, scanInto, onClose, onMessage, onFailure }: { presetShelf?: string; shelves: Shelf[]; unlocated: Unlocated[]; scanInto: ScanInto; onClose: () => void; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const refresh = useRefreshPairs();
    const queue = usePlacementQueue();
    const guard = useLeaveGuard(queue, onClose);
    const content = useRef<HTMLDivElement>(null);
    const [presetCode, setPresetCode] = useState('');
    const [source, setSource] = useState('');
    const [busy, setBusy] = useState(false);
    const rows = unlocated.filter(row => row.onHand > row.allocated);
    const scan = (code: string) => void scanInto(code, found => {
        const row = rows.find(item => item.variantId === found.variantId);
        if (!row) return { text: `${found.sku} no tiene pares libres sin percha.`, error: true };
        setSource(`${row.variantId}:${row.sourceLocationId}`);
        return `Origen seleccionado: ${row.sku} · ${row.sourceName}.`;
    });
    async function placeStock(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const row = rows.find(item => `${item.variantId}:${item.sourceLocationId}` === data.get('source'));
        if (!row || busy) return;
        setBusy(true);
        try {
            await api.mutate(placeMutation, { input: { variantId: row.variantId, sourceLocationId: row.sourceLocationId, shelfId: String(data.get('shelfId')), quantity: Number(data.get('quantity')) } });
            form.reset(); setSource('');
            await refresh();
            onMessage('Pares trasladados a la percha sin cambiar el total del inventario.');
        } catch (error) { onFailure(messageOf(error)); } finally { setBusy(false); }
    }
    return <Dialog open onOpenChange={open => { if (!open) guard.requestClose(); }}><DialogContent ref={content} className="max-h-[90vh] scroll-pb-24 overflow-y-auto sm:max-w-4xl" data-placement-dialog>
        <DialogHeader className="pr-10"><DialogTitle className="text-2xl">Ubicar cajas escaneando</DialogTitle><DialogDescription className="max-w-[65ch]">Escanea la percha, elige el nivel y la columna, y escanea cada caja. Al guardar, una caja en recepción empieza a venderse y una que estaba en otro lugar se traslada. El total de existencias no cambia.</DialogDescription></DialogHeader>
        <div className="min-w-0 space-y-6">
            <PairPlacementCard queue={queue} presetShelf={presetShelf} presetCode={presetCode} onPresetUsed={() => setPresetCode('')} />
            <RelocationTasksCard onPlace={code => { setPresetCode(code); content.current?.scrollTo({ top: 0 }); }} />
            <PermissionGuard requires="UpdateSeller">{rows.length > 0 && <section aria-labelledby="legacy-stock-title" className="space-y-3 border-t pt-5">
                <h3 id="legacy-stock-title" className="text-base font-semibold">Stock anterior sin percha</h3>
                <p className="max-w-[65ch] text-sm text-muted-foreground">Ubica por cantidad pares que no tienen QR. El traslado conserva el total de existencias y excluye los pares reservados.</p>
                <CodeScanner onCode={scan} label="Escanear etiqueta para ubicar" />
                <form onSubmit={event => void placeStock(event)} className="grid items-start gap-3 sm:grid-cols-4">
                    <label className="text-sm">Origen<select name="source" className={fieldClass} required value={source} onChange={event => setSource(event.target.value)}><option value="">Selecciona variante</option>{rows.map(row => <option key={`${row.variantId}:${row.sourceLocationId}`} value={`${row.variantId}:${row.sourceLocationId}`}>{row.sku} · {row.sourceName} · {row.onHand - row.allocated} libres</option>)}</select></label>
                    <label className="text-sm">Percha de destino<select name="shelfId" className={fieldClass} required><option value="">Selecciona percha</option>{shelves.filter(shelf => shelf.active).map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}</select></label>
                    <label className="text-sm">Pares<input name="quantity" type="number" min="1" step="1" className={fieldClass} required /></label>
                    <Button type="submit" className="self-end" aria-busy={busy || undefined}>{busy ? 'Ubicando…' : 'Ubicar pares'}</Button>
                </form>
            </section>}</PermissionGuard>
        </div>
        <PlacementSaveBar queue={queue} />
        {guard.dialog}
    </DialogContent></Dialog>;
}

/** ECOMM-212: «Existencias ubicadas» en un modal: qué hay en cada percha y dónde está un par. */
export function LocatedStockDialog({ stock, loading, scanInto, onClose }: { stock: Stock[]; loading: boolean; scanInto: ScanInto; onClose: () => void }) {
    const [filter, setFilter] = useState('');
    const rows = stock.filter(row => !filter || `${row.sku} ${row.variantName} ${row.shelfCode}`.toLowerCase().includes(filter.trim().toLowerCase()));
    const scan = (code: string) => void scanInto(code, found => {
        setFilter(found.sku);
        const shelves = stock.filter(item => item.variantId === found.variantId).map(item => `${item.shelfCode} (${item.available} libres)`);
        return shelves.length ? `${found.sku} · ${found.variantName}: ${shelves.join(', ')}.` : { text: `${found.sku} no tiene existencias en perchas.`, error: true };
    });
    const sum = (key: 'onHand' | 'allocated' | 'available') => rows.reduce((total, row) => total + row[key], 0);
    return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl" data-located-stock-dialog>
        <DialogHeader className="pr-10"><DialogTitle className="text-2xl">Existencias ubicadas</DialogTitle><DialogDescription>Los pares de cada percha: los que hay, los reservados por pedidos y los libres para vender.</DialogDescription></DialogHeader>
        <div className="min-w-0 space-y-3">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"><input className={fieldClass} value={filter} onChange={event => setFilter(event.target.value)} placeholder="SKU, nombre o percha" aria-label="Filtrar existencias" /><CodeScanner onCode={scan} label="¿Dónde está este par?" /></div>
            {loading ? <p className="text-sm text-muted-foreground" aria-busy="true">Cargando existencias…</p>
                : !rows.length ? <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{stock.length ? 'Ninguna existencia coincide con el filtro.' : 'Todavía no hay existencias ubicadas en perchas.'}</p>
                : <div className="max-h-[55vh] overflow-auto rounded-md border [scrollbar-width:thin]" tabIndex={0} role="region" aria-label="Tabla de existencias por percha"><table className="w-full min-w-[560px] text-sm">
                    <thead className="sticky top-0 bg-muted text-left"><tr><th className="p-2">Variante</th><th className="p-2">Percha</th><th className="p-2 text-right">Físico</th><th className="p-2 text-right">Reservado</th><th className="p-2 text-right">Libre</th></tr></thead>
                    <tbody>{rows.map(row => <tr key={`${row.variantId}-${row.shelfId}`} className="border-t"><td className="p-2"><span className="font-medium">{row.variantName}</span><span className="block font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{row.sku}</span></td><td className="p-2">{row.shelfCode}</td><td className="p-2 text-right tabular-nums">{row.onHand}</td><td className="p-2 text-right tabular-nums">{row.allocated}</td><td className="p-2 text-right tabular-nums">{row.available}</td></tr>)}</tbody>
                    <tfoot className="sticky bottom-0 bg-muted font-medium"><tr><td className="p-2" colSpan={2}>Total</td><td className="p-2 text-right tabular-nums">{sum('onHand')}</td><td className="p-2 text-right tabular-nums">{sum('allocated')}</td><td className="p-2 text-right tabular-nums">{sum('available')}</td></tr></tfoot>
                </table></div>}
        </div>
    </DialogContent></Dialog>;
}
