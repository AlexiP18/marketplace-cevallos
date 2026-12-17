import { api, Button } from '@vendure/dashboard';
import { Loader2, PackagePlus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildVocabulary, isAllowedSize, type WorkshopVocabularyValue } from '../../footwear-catalog/catalog-vocabulary';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { usePageSize, usePinnedColumns, VariantGridFilterBar, VariantGridPager, VariantGridTable } from '../../shared/dashboard/variant-grid-table';
import { similarReceiptsQuery, similarReceiptsText, type SimilarReceipt } from '../../shared/similar-receipts';
import { activeFilters, cellKey, cellOptionIds, filterGrid, gridSummary, gridTotals, MAX_CELL_QUANTITY, NO_FILTERS, pageOf, parseQuantity, variantForCell, type CellApplies, type GridFilters } from '../../shared/variant-grid';
import { ReceiptSteps } from './pair-operations';
import { labelSheets, type LabelSheet } from './pending-reception';
import { receiptGrid, receivedOnly, sizesInUse, type ReceiptVariantData } from './receipt-grid';
import type { ChoiceGroup, ChoiceProduct } from './variant-choice';
import { MissingVariantHint, ProductPicker, scannedProduct } from './variant-picker';
import { fieldClass, messageOf, newRequestKey, receiptGridQuery, receiveMutation, useWarehouseQuery, type ReceiptResult, type ScanLookup, type Shelf } from './warehouse-queries';

type ScanInto = (code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) => Promise<void>;
type GridData = { warehouseReceivedVariants: string[]; product: { optionGroups: ChoiceGroup[] } | null; footwearVariantGrid: ReceiptVariantData[]; workshopCatalogValues: WorkshopVocabularyValue[] };
const pairsText = (count: number) => count === 1 ? '1 par' : `${count} pares`;
const variantsText = (count: number) => count === 1 ? '1 variante' : `${count} variantes`;

/**
 * ECOMM-216: «Ingreso del taller» como tabla de combinaciones por talla, con los filtros de «Gestionar variantes». ECOMM-222:
 * solo trae las variantes que ya tuvieron un ingreso. Cada celda con pares es un ingreso: entra a recepción con sus QR, sin
 * percha, que se elige al ubicar cada caja.
 */
export function WorkshopReceipt({ shelves, active, scanInto, refresh, onOpenOrder, onMessage, onFailure }: {
    shelves: Shelf[];
    /** La cámara solo existe en la pestaña visible. */
    active: boolean;
    scanInto: ScanInto;
    refresh: () => Promise<unknown>;
    onOpenOrder: (orderId: string) => void;
    onMessage: (text: string) => void;
    onFailure: (text: string) => void;
}) {
    const [product, setProduct] = useState<ChoiceProduct | null>(null);
    /** Producto que se quiere abrir con pares escritos en el actual. */
    const [switching, setSwitching] = useState<{ to: ChoiceProduct | null } | null>(null);
    /** Variante de la etiqueta leída, hasta llevar el foco a su celda. */
    const [scanned, setScanned] = useState('');
    const [quantities, setQuantities] = useState<Record<string, string>>({});
    const [reference, setReference] = useState('');
    const [filters, setFilters] = useState<GridFilters>(NO_FILTERS);
    const [pinned, setPinned] = usePinnedColumns();
    const [pageSize, setPageSize] = usePageSize();
    const [page, setPage] = useState(0);
    const [progress, setProgress] = useState('');
    const [similar, setSimilar] = useState<SimilarReceipt[] | null>(null);
    const [receipt, setReceipt] = useState<{ pairs: number; orderId: string; sheets: LabelSheet[] } | null>(null);
    const region = useRef<HTMLDivElement>(null);
    const nextSteps = useRef<HTMLDivElement>(null);
    useEffect(() => { if (receipt) nextSteps.current?.scrollIntoView({ block: 'nearest' }); }, [receipt]);
    // Una clave por variante: si el envío falla y se reintenta, el servidor no suma dos veces.
    const requestKeys = useRef(new Map<string, string>());
    // ECOMM-221: todo lo que se registra junto es una orden; si se corta, lo que falta sigue en la misma.
    const orderKey = useRef('');
    const { data, error, isLoading } = useWarehouseQuery<GridData>('warehouse-receipt-grid', receiptGridQuery, { productId: product?.id }, Boolean(product));

    const locations = useMemo(() => new Set(shelves.filter(shelf => shelf.active && shelf.stockLocationId).map(shelf => String(shelf.stockLocationId))), [shelves]);
    // ECOMM-222: solo lo que ya se ingresó alguna vez; lo demás de la ficha empieza en «Gestionar variantes».
    const received = useMemo(() => receivedOnly(data?.footwearVariantGrid ?? [], data?.warehouseReceivedVariants ?? []), [data]);
    const grid = useMemo(() => receiptGrid(data?.product?.optionGroups ?? [], received.variants, locations), [data, received, locations]);
    const ranges = useMemo(() => buildVocabulary(data?.workshopCatalogValues ?? []).ranges, [data]);
    const inRange = (size: { name: string }, range: string) => isAllowedSize(size.name, [range], ranges);
    const applies: CellApplies = (row, size) => Boolean(variantForCell(grid.variants, cellOptionIds(row, size)));
    const filtered = filterGrid(grid.rows, grid.sizes, grid.variants, filters, applies, inRange);
    const view = { ...filtered, sizes: sizesInUse(filtered.rows, filtered.sizes, applies) };
    const paged = pageOf(view.rows, page, pageSize);
    // El ingreso cuenta todas las celdas; la tabla y su pie, solo lo que dejan ver los filtros.
    const totals = gridTotals(grid.rows, grid.sizes, quantities, applies);
    const viewTotals = gridTotals(view.rows, view.sizes, quantities, applies);
    const cells = grid.rows.flatMap(row => grid.sizes.flatMap(size => {
        const key = cellKey(row, size);
        const quantity = parseQuantity(quantities[key] ?? '') ?? 0;
        const variant = quantity > 0 ? variantForCell(grid.variants, cellOptionIds(row, size)) : undefined;
        return variant ? [{ key, quantity, variant }] : [];
    }));
    const byColor = gridSummary(grid.rows, grid.sizes, grid.variants, quantities, applies).byColor.filter(item => item.pairsToReceive > 0);
    const busy = Boolean(progress);
    const written = totals.total > 0 || totals.invalid.length > 0;

    const changeFilters = (next: GridFilters) => { setFilters(next); setPage(0); };
    const goToPage = (next: number) => { setPage(next); region.current?.scrollTo({ top: 0 }); };
    function open(next: ChoiceProduct | null) {
        setSwitching(null); setProduct(next); setQuantities({}); changeFilters(NO_FILTERS);
        requestKeys.current.clear();
        orderKey.current = '';
    }
    function choose(next: ChoiceProduct | null) {
        if (next?.id === product?.id) return;
        if (written) setSwitching({ to: next }); else open(next);
    }
    const scan = (code: string) => void scanInto(code, found => {
        if (!found.product) return { text: 'No se pudo cargar el producto de esa etiqueta.', error: true };
        if (found.product.productId !== product?.id) {
            if (written) return { text: `Esa caja es de ${found.product.productName}. Registra o limpia antes los pares de ${product?.name}.`, error: true };
            open(scannedProduct(found.product));
        }
        setScanned(String(found.variantId));
        return `${found.sku}: escribe cuántos pares ingresan.`;
    });

    useEffect(() => {
        if (!scanned || !data || !product) return;
        const variant = grid.variants.find(item => item.id === scanned);
        if (!variant) { setScanned(''); onFailure('Esa talla todavía no tuvo un ingreso: registra el primero en «Gestionar variantes».'); return; }
        const index = grid.rows.findIndex(row => grid.sizes.some(size => variantForCell(grid.variants, cellOptionIds(row, size)) === variant));
        setFilters(NO_FILTERS);
        setPage(pageSize ? Math.floor(index / pageSize) : 0);
        const timer = window.setTimeout(() => {
            region.current?.querySelector<HTMLElement>(`[data-grid-cell="${scanned}"]`)?.focus();
            setScanned('');
        }, 50);
        return () => window.clearTimeout(timer);
    }, [scanned, data, grid]);

    async function save(confirmed = false) {
        if (busy) return;
        setSimilar(null);
        if (totals.invalid.length) {
            const row = view.rows.findIndex(item => totals.invalid.some(key => key.startsWith(`${item.key}|`)));
            if (row >= 0 && pageSize) setPage(Math.floor(row / pageSize));
            onFailure(`Hay ${totals.invalid.length === 1 ? '1 celda' : `${totals.invalid.length} celdas`} con un valor no válido. Usa números enteros de 0 a ${MAX_CELL_QUANTITY}.`);
            return;
        }
        if (!cells.length) { onFailure('Escribe cuántos pares ingresan en al menos una celda.'); return; }
        setProgress('Revisando…');
        const entries: Parameters<typeof labelSheets>[0] = [];
        let pairs = 0;
        let orderId = '';
        try {
            if (!confirmed) {
                // ECOMM-214: la misma entrega registrada dos veces contaría el stock dos veces.
                const items = cells.map(({ variant, quantity }) => ({ variantId: variant.id, quantity, requestKey: requestKeys.current.get(variant.id) ?? null }));
                const found = (await api.query<{ warehouseSimilarReceipts: SimilarReceipt[] }>(similarReceiptsQuery, { items })).warehouseSimilarReceipts;
                if (found.length) { setSimilar(found); return; }
            }
            setReceipt(null);
            orderKey.current ||= newRequestKey();
            for (const [index, { key, quantity, variant }] of cells.entries()) {
                setProgress(`Ingresando ${index + 1} de ${cells.length}…`);
                if (!requestKeys.current.has(variant.id)) requestKeys.current.set(variant.id, newRequestKey());
                const result = (await api.mutate(receiveMutation, { input: { variantId: variant.id, quantity, reason: reference.trim(), requestKey: requestKeys.current.get(variant.id), orderKey: orderKey.current } }) as { receiveWarehouseStock: ReceiptResult }).receiveWarehouseStock;
                requestKeys.current.delete(variant.id);
                pairs += result.pairs ?? quantity;
                orderId = result.orderId ?? orderId;
                if (result.labelBatchId && result.pairs) entries.push({ labelBatchId: result.labelBatchId, variantId: variant.id, pairs: result.pairs, sku: variant.sku, product: { productId: product!.id, productName: product!.name } });
                setQuantities(current => { const next = { ...current }; delete next[key]; return next; });
            }
            orderKey.current = '';
            setReference('');
            onMessage(`Ingresaste ${pairsText(pairs)} a recepción.`);
        } catch (cause) {
            onFailure(`No se completó el ingreso${entries.length ? ` (${entries.length === 1 ? 'entró 1 celda' : `entraron ${entries.length} celdas`}, que ya no muestran cantidad)` : ''}: ${messageOf(cause)}`);
        } finally {
            // Lo que sí entró se puede etiquetar aunque el guardado se haya cortado.
            if (entries.length) { setReceipt({ pairs, orderId, sheets: labelSheets(entries, true, orderId) }); await refresh(); }
            setProgress('');
        }
    }

    return <div className="space-y-5" data-workshop-receipt>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <ProductPicker id="receipt-product" product={product} onChoose={choose} disabled={busy} />
            {active && <CodeScanner onCode={scan} label="Elegir con una etiqueta (opcional)" hint="Apunta a la etiqueta de una caja de la misma variante" />}
        </div>
        {!product && !receipt && <p className="rounded-md border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">Elige el producto que llegó del taller. Aquí aparece la tabla con sus combinaciones y tallas para escribir cuántos pares ingresan de cada una.</p>}
        {product && isLoading && <p className="py-6 text-sm text-muted-foreground" aria-busy="true">Cargando las combinaciones de {product.name}…</p>}
        {product && Boolean(error) && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las combinaciones del producto. Elígelo de nuevo.</p>}
        {product && data && !grid.rows.length && <p className="rounded-md border border-dashed px-4 py-12 text-center text-sm">Este producto todavía no tiene ingresos. <MissingVariantHint productId={product.id} /></p>}
        {product && data && grid.rows.length > 0 && <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <p>Mostrando <strong>{view.rows.length}</strong> de {grid.rows.length === 1 ? '1 combinación' : `${grid.rows.length} combinaciones`} con ingresos{activeFilters(filters) ? ` (${activeFilters(filters) === 1 ? '1 filtro' : `${activeFilters(filters)} filtros`})` : ''}. Debajo de cada celda está su stock en percha.</p>
                <p className="text-muted-foreground">{received.missing > 0 && `${received.missing === 1 ? '1 variante de la ficha no aparece porque nunca ingresó' : `${received.missing} variantes de la ficha no aparecen porque nunca ingresaron`}. `}<MissingVariantHint productId={product.id} /></p>
            </div>
            <VariantGridFilterBar
                ranges={ranges.filter(range => grid.sizes.some(size => inRange(size, range.value))).map(range => ({ id: range.value, name: range.label, hint: range.from === range.to ? `Talla ${range.from}` : `Tallas ${range.from} a ${range.to}` }))}
                colors={grid.colors} uppers={grid.uppers} soles={grid.soles} filters={filters} onFilters={changeFilters} pinned={pinned} onPinned={setPinned} hiddenPairs={totals.total - viewTotals.total} />
            <VariantGridTable view={view} rows={paged.items} variants={grid.variants} quantities={quantities} onQuantity={(key, value) => setQuantities(current => ({ ...current, [key]: value }))} totals={viewTotals} invalid={new Set(totals.invalid)} applies={applies}
                colorsOf={row => grid.colors.find(color => color.id === row.color.id)?.colors ?? []} pinned={pinned} busy={busy} missingText="Esta talla todavía no tuvo un ingreso en esta combinación" onClearFilters={() => changeFilters(NO_FILTERS)} regionRef={region} />
            <VariantGridPager paged={paged} total={view.rows.length} pageSize={pageSize} onPageSize={setPageSize} onPage={goToPage} />
            {grid.repeated.length > 0 && <p className="text-sm text-muted-foreground">{variantsText(grid.repeated.length)} con las mismas opciones que otra no {grid.repeated.length === 1 ? 'aparece' : 'aparecen'}: {grid.repeated.slice(0, 3).join(', ')}{grid.repeated.length > 3 ? ` y ${grid.repeated.length - 3} más` : ''}. Revísalas en «Gestionar variantes».</p>}
            <div className="grid items-end gap-4 rounded-md border bg-muted/30 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)_auto]" data-receipt-summary>
                <div aria-live="polite"><p><strong className="text-4xl font-semibold tabular-nums">{totals.total}</strong> <span className="text-sm">{totals.total === 1 ? 'par a ingresar' : 'pares a ingresar'}{cells.length ? ` en ${variantsText(cells.length)}` : ''}</span></p>
                    {byColor.length > 1 && <p className="text-xs text-muted-foreground">{byColor.map(item => `${item.color}: ${item.pairsToReceive}`).join(' · ')}</p>}</div>
                <label className="block min-w-0 text-sm">Referencia (opcional)<input className={`${fieldClass} mt-1`} value={reference} onChange={event => setReference(event.target.value)} placeholder="Remisión del taller" maxLength={500} disabled={busy} /></label>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => void save()} aria-busy={busy || undefined}>{busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <PackagePlus className="size-4" aria-hidden="true" />}{busy ? progress : 'Registrar ingreso'}</Button>
                    <Button type="button" variant="outline" disabled={busy || !Object.keys(quantities).length} onClick={() => setQuantities({})}>Limpiar cantidades</Button>
                </div>
            </div>
        </>}
        {/* Junto al botón que se acaba de pulsar, y a la vista. */}
        {receipt && <div ref={nextSteps}><ReceiptSteps pairs={receipt.pairs} sheets={receipt.sheets} onClose={() => setReceipt(null)} onOpenOrder={() => onOpenOrder(receipt.orderId)} /></div>}
        <ConfirmDialog open={Boolean(similar)} onOpenChange={next => { if (!next) setSimilar(null); }} title="¿Es un ingreso repetido?" description={similar ? similarReceiptsText(similar) : ''}
            cancelLabel="No registrar" confirmLabel="Registrar de todos modos" onConfirm={() => save(true)} />
        <ConfirmDialog open={Boolean(switching)} onOpenChange={next => { if (!next) setSwitching(null); }} title="¿Cambiar de producto?" description={`Escribiste ${pairsText(totals.total)} de ${product?.name ?? ''} que todavía no registras. Si cambias de producto se borran.`}
            cancelLabel="Seguir aquí" confirmLabel="Cambiar de producto" onConfirm={() => { if (switching) open(switching.to); }} />
    </div>;
}
