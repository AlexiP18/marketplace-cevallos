import {
    api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Popover, PopoverContent, PopoverTrigger, useQuery,
} from '@vendure/dashboard';
import { Link, useParams } from '@tanstack/react-router';
import { usePriceTax } from './price-tax';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight, EyeOff, Filter, Layers, ListChecks, Loader2, PackagePlus, Pin, Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { MAX_REPRINT_BATCHES, receiptReprintSearch, type ReceiptReprintEntry } from '../../../labeling/shared/receipt-reprint';
import { ConfirmDialog } from '../../../shared/dashboard/confirm-dialog';
import { similarReceiptsQuery, similarReceiptsText, type SimilarReceipt } from '../../../shared/similar-receipts';
import { useFootwearVariantOptions } from './create-footwear-variant';
import { StockCell } from './variant-matrix-table';
import {
    createFootwearVariantDocument,
    deleteFootwearVariantsDocument,
    stockSplit,
    stockTitle,
    useShelfLocations,
    useVariantGrid,
    type Color,
} from './variant-matrix-model';
import {
    activeFilters,
    allCombinations,
    cellKey,
    cellOptionIds,
    chosenRows,
    filterGrid,
    gridRows,
    gridSummary,
    gridTotals,
    MAX_CELL_QUANTITY,
    MAX_PINNED,
    NO_FILTERS,
    normalizePageSize,
    normalizePinned,
    PAGE_SIZES,
    pageOf,
    parseQuantity,
    PINNABLE_COLUMNS,
    pinnedOffsets,
    sizeApplies,
    variantForCell,
    variantPrice,
    type CellApplies,
    type CombinationChoice,
    type GridFilters,
    type GridOption,
    type GridRow,
    type GridVariant,
    type PinnedColumn,
} from './variant-grid';

const shelvesListQuery = `query FootwearReceiptShelves { warehouseShelves { id code description active } }`;
// ECOMM-205: desde las fases de Bodega (ECOMM-200) el ingreso usa WarehouseReceiveInput y devuelve el lote de etiquetas.
const receiveMutation = `mutation ReceiveFootwearStock($input: WarehouseReceiveInput!) { receiveWarehouseStock(input: $input) { variantId onHand labelBatchId pairs repeated } }`;
type ReceiveResult = { variantId: string; onHand: number; labelBatchId?: string | null; pairs?: number | null; repeated?: boolean | null };
type Shelf = { id: string; code: string; description: string; active: boolean };
/** Valor del selector de percha para crear variantes sin ingresar pares. */
const ONLY_CREATE = 'only-create';
/** ECOMM-205: los pares quedan en recepción con su QR; se imprimen las etiquetas y se ubican escaneando percha y posición. */
const RECEPTION = 'reception';
/** Clave de un ingreso para que un reintento no sume dos veces (Bodega la guarda con el ingreso). */
const newRequestKey = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * ECOMM-203: columnas que quedan fijas al desplazar la tabla a lo ancho; se recuerdan en este navegador. ECOMM-204: hasta
 * dos, con «Color» por defecto; «Subtotal» queda siempre fija a la derecha.
 */
const PINNED_KEY = 'footwear-variant-grid-pinned';
const PINNED_LABELS: Record<PinnedColumn, string> = { color: 'Color', upper: 'Capellada', sole: 'Suela' };
function usePinnedColumns() {
    const [pinned, setPinned] = useState<PinnedColumn[]>(() => {
        try {
            const saved = window.localStorage.getItem(PINNED_KEY);
            return saved == null ? ['color'] : normalizePinned(saved.startsWith('[') ? JSON.parse(saved) : saved);
        } catch { return ['color']; }
    });
    useEffect(() => { try { window.localStorage.setItem(PINNED_KEY, JSON.stringify(pinned)); } catch { /* sin almacenamiento: solo esta visita */ } }, [pinned]);
    return [pinned, (next: string[]) => setPinned(normalizePinned(next))] as const;
}

/** ECOMM-209: filas por página de la tabla; se recuerda en este navegador. */
const PAGE_SIZE_KEY = 'footwear-variant-grid-page-size';
function usePageSize() {
    const [size, setSize] = useState(() => { try { return normalizePageSize(window.localStorage.getItem(PAGE_SIZE_KEY)); } catch { return normalizePageSize(null); } });
    return [size, (next: number) => { setSize(next); try { window.localStorage.setItem(PAGE_SIZE_KEY, String(next)); } catch { /* sin almacenamiento: solo esta visita */ } }] as const;
}

/** ECOMM-204: ancho real de las cabeceras que pueden quedar fijas, para poner dos columnas fijas una junto a otra. */
function useColumnWidths() {
    const [widths, setWidths] = useState<Partial<Record<PinnedColumn, number>>>({});
    const observer = useRef<ResizeObserver | null>(null);
    const columns = useRef(new Map<Element, PinnedColumn>());
    const callbacks = useRef(new Map<PinnedColumn, (element: HTMLElement | null) => void>());
    useEffect(() => () => observer.current?.disconnect(), []);
    const ref = (column: PinnedColumn) => {
        const known = callbacks.current.get(column);
        if (known) return known;
        let current: HTMLElement | null = null;
        const callback = (element: HTMLElement | null) => {
            if (current) { observer.current?.unobserve(current); columns.current.delete(current); }
            current = element;
            if (!element || typeof ResizeObserver === 'undefined') return;
            observer.current ??= new ResizeObserver(() => setWidths(previous => {
                let next = previous;
                columns.current.forEach((name, target) => {
                    const width = (target as HTMLElement).offsetWidth;
                    if (next[name] !== width) next = { ...next, [name]: width };
                });
                return next;
            }));
            columns.current.set(element, column);
            observer.current.observe(element);
        };
        callbacks.current.set(column, callback);
        return callback;
    };
    return [widths, ref] as const;
}

/**
 * Celda fija: fondo opaco para tapar lo que pasa por debajo y borde derecho que marca el corte. ECOMM-206: en el
 * encabezado y el pie (`edge`), que también quedan fijos al desplazar en vertical, va por encima de las demás.
 */
const pinnedCell = (edge: boolean) => `sticky left-0 border-r ${edge ? 'z-30 bg-muted' : 'z-10 bg-background'}`;
/** ECOMM-204: «Subtotal» queda siempre fija a la derecha, con fondo opaco. */
const subtotalCell = (edge = false) => `sticky right-0 border-l bg-muted ${edge ? 'z-30' : 'z-10'}`;
/**
 * ECOMM-206: el encabezado de tallas queda fijo arriba y «Subtotal por talla» abajo al desplazar la tabla en vertical.
 * La línea va como sombra interior: con bordes colapsados, el borde de la fila no acompaña a la celda fija.
 */
const headCell = 'sticky top-0 bg-muted shadow-[inset_0_-1px_0_var(--border)]';
const footCell = 'sticky bottom-0 bg-muted shadow-[inset_0_2px_0_var(--border)]';
const triggerClass = 'mt-1 flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** ECOMM-206: `colors` muestra la muestra del color junto a su nombre. */
type SelectOption = { id: string; name: string; hint?: string; colors?: Color[] };

/**
 * ECOMM-204: lista desplegable de opción múltiple para los filtros y las columnas fijas. Sin nada marcado muestra
 * `emptyLabel`. Con `max`, las opciones sin marcar se desactivan al llegar al límite.
 */
function MultiSelect({ label, icon, options, value, onChange, emptyLabel, max, hint }: {
    label: string;
    icon?: ReactNode;
    options: SelectOption[];
    value: string[];
    onChange: (next: string[]) => void;
    emptyLabel: string;
    max?: number;
    hint?: string;
}) {
    const id = useId();
    const chosen = options.filter(option => value.includes(option.id));
    const summary = !chosen.length ? emptyLabel : chosen.length === 1 ? chosen[0].name : chosen.length === 2 ? `${chosen[0].name} y ${chosen[1].name}` : `${chosen.length} elegidos`;
    const full = max != null && chosen.length >= max;
    const toggle = (optionId: string, on: boolean) => onChange(on ? [...value, optionId] : value.filter(item => item !== optionId));
    return <div className="min-w-0 text-sm" data-multi-select>
        <span id={`${id}-label`} className="flex items-center gap-1">{icon}{label}</span>
        <Popover>
            <PopoverTrigger render={<button type="button" aria-labelledby={`${id}-label ${id}-value`} aria-describedby={hint ? `${id}-hint` : undefined}
                className={`${triggerClass} ${chosen.length ? 'border-primary bg-primary/5' : ''}`} />}>
                <span id={`${id}-value`} className="flex min-w-0 items-center gap-2">{chosen.slice(0, 3).map(option => option.colors ? <ColorSwatches key={option.id} colors={option.colors} /> : null)}<span className="truncate">{summary}</span></span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-2">
                <fieldset>
                    <legend className="px-2 pb-1 text-xs text-muted-foreground">{max ? `${label}: elige hasta ${max}` : `${label}: elige una o varias`}</legend>
                    <ul className="max-h-64 space-y-0.5 overflow-y-auto">
                        {options.map(option => {
                            const checked = value.includes(option.id);
                            const disabled = !checked && full;
                            return <li key={option.id}>
                                <label className={`flex min-h-9 items-center gap-2 rounded-md px-2 py-1.5 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-muted'}`}>
                                    <input type="checkbox" className="size-4 shrink-0" checked={checked} disabled={disabled} onChange={event => toggle(option.id, event.target.checked)} />
                                    {option.colors && <ColorSwatches colors={option.colors} />}
                                    <span className="min-w-0"><span className="block">{option.name}</span>{option.hint && <span className="block text-xs text-muted-foreground">{option.hint}</span>}</span>
                                </label>
                            </li>;
                        })}
                    </ul>
                </fieldset>
                {chosen.length > 0 && <Button type="button" variant="ghost" size="sm" className="mt-1 w-full" onClick={() => onChange([])}><X className="size-4" aria-hidden="true" />Limpiar</Button>}
            </PopoverContent>
        </Popover>
        {hint && <span id={`${id}-hint`} className="sr-only">{hint}</span>}
    </div>;
}

function ColorSwatches({ colors }: { colors: Color[] }) {
    return <span className="inline-flex shrink-0 overflow-hidden rounded-full border" aria-hidden="true">
        {colors.map((color, index) => <span key={index} className="size-3.5" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(color.codigo) ? color.codigo : 'transparent' }} />)}
    </span>;
}

/**
 * ECOMM-198: gestor de variantes del producto como tabla de combinaciones. Filas: color × capellada × suela; columnas:
 * tallas de la ficha. En cada celda se escribe cuántos pares ingresan; al guardar se crean las variantes que faltan y
 * cada cantidad entra como recepción en la percha elegida (con su asiento en el kardex de Bodega).
 */
export function EditableFootwearVariantMatrix() {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    const setup = useFootwearVariantOptions();
    const shelfLocations = useShelfLocations();
    const shelvesQuery = useQuery({
        queryKey: ['footwear-receipt-shelves'],
        queryFn: async () => {
            try { return (await api.query(shelvesListQuery) as { warehouseShelves: Shelf[] }).warehouseShelves.filter(shelf => shelf.active); } catch { return null; }
        },
    });
    const { data: variants, isLoading, error, refetch } = useVariantGrid(productId);
    const [quantities, setQuantities] = useState<Record<string, string>>({});
    /** `ONLY_CREATE`, `RECEPTION` o la percha de destino: los pares entran siempre a recepción (ECOMM-214). */
    const [shelfId, setShelfId] = useState('');
    const [similar, setSimilar] = useState<SimilarReceipt[] | null>(null);
    const [saving, setSaving] = useState(false);
    const [progress, setProgress] = useState('');
    const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [message, setMessage] = useState('');
    // ECOMM-205: ingresos del último guardado, para imprimir las etiquetas de todas sus cajas en un PDF.
    const [printable, setPrintable] = useState<ReceiptReprintEntry[]>([]);
    const requestKeys = useRef(new Map<string, string>());
    const [failure, setFailure] = useState('');
    // ECOMM-199: antes de la tabla se elige qué combinaciones manejar; `null` mientras no se haya elegido.
    const [choice, setChoice] = useState<CombinationChoice | null>(null);
    // ECOMM-204: «Elegir combinaciones» abre un modal sobre la tabla.
    const [choosing, setChoosing] = useState(false);
    const [confirmCreateAll, setConfirmCreateAll] = useState(false);
    const [filters, setFilters] = useState<GridFilters>(NO_FILTERS);
    const [pinned, setPinned] = usePinnedColumns();
    const [widths, headerRef] = useColumnWidths();
    const [pageSize, setPageSize] = usePageSize();
    const [page, setPage] = useState(0);
    const tableRegion = useRef<HTMLDivElement>(null);
    // ECOMM-204: filas sin variantes que el almacén quitó de la tabla; vuelven al elegir combinaciones otra vez.
    const [excluded, setExcluded] = useState<Set<string>>(new Set());
    // ECOMM-208: el precio de la variante lleva el IVA del almacén cuando el canal guarda precios con IVA. Va antes de los
    // `return` de carga: React exige llamar siempre los mismos hooks.
    const { tax: priceTax } = usePriceTax();
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    // ECOMM-212: la lista conserva su identidad entre renders, así `variantForCell` reutiliza su índice al escribir.
    const gridVariants = useMemo<Array<GridVariant & { sku: string; split: ReturnType<typeof stockSplit> }>>(() => (variants ?? []).map(variant => {
        const split = stockSplit(variant.stockLevels, shelfLocations);
        return { id: variant.id, sku: variant.sku, optionIds: variant.optionIds, stock: split.sellable, split };
    }), [variants, shelfLocations]);

    if (setup.status === 'loading' || isLoading) return <p className="py-6 text-sm text-muted-foreground">Cargando variantes…</p>;
    if (setup.status === 'missing') return <p className="py-6 text-sm text-muted-foreground">Configura {setup.missing.join(', ')} en la ficha del producto para armar sus combinaciones.</p>;
    if (setup.status === 'syncing' || setup.status === 'error') return <div role="status" className="space-y-2 py-6 text-sm">
        <p>{setup.syncError || 'Preparando las opciones del producto…'}</p>
        {setup.syncError && <Button type="button" variant="outline" onClick={setup.retry}>Reintentar</Button>}
    </div>;
    if (error) return <p className="py-6 text-sm text-destructive">No se pudieron cargar las variantes: {error instanceof Error ? error.message : 'Error desconocido.'}</p>;
    if (!setup.colors.length) return <p className="py-6 text-sm text-muted-foreground">Agrega al menos una combinación de color en la ficha del producto.</p>;

    const product = setup.product!;
    const sizes = setup.sizes;
    const allRows = gridRows(setup.colors, setup.uppers, setup.soles);
    const colorsOfRow = new Map(setup.colors.map(color => [color.id, color.colors]));
    const rowVariants = (row: GridRow) => sizes.flatMap(size => { const variant = variantForCell(gridVariants, cellOptionIds(row, size)); return variant ? [variant] : []; });
    // ECOMM-204: una fila quitada de la tabla vuelve a verse si tiene variantes (su stock no desaparece).
    const rows = chosenRows(allRows, choice, sizes, gridVariants).filter(row => !excluded.has(row.key) || rowVariants(row).length > 0);
    // ECOMM-203: una celda aplica si su talla cae en un rango de su combinación y en los elegidos; una variante ya creada
    // se muestra siempre, para que su stock no desaparezca.
    const rangesOfColor = new Map(setup.colors.map(color => [color.id, color.ranges]));
    const applies: CellApplies = (row, size) => sizeApplies(size.name, rangesOfColor.get(row.color.id) ?? [], choice?.ranges ?? [], setup.rangesOf)
        || Boolean(variantForCell(gridVariants, cellOptionIds(row, size)));
    const chosenSizes = sizes.filter(size => rows.some(row => applies(row, size)));
    const view = filterGrid(rows, chosenSizes, gridVariants, filters, applies, (size, range) => setup.rangesOf(size.name).includes(range));
    const filterCount = activeFilters(filters);
    // ECOMM-209: la tabla muestra una página de las filas filtradas; los subtotales, los filtros y el ingreso cuentan todas.
    const paged = pageOf(view.rows, page, pageSize);
    // El ingreso y el resumen cuentan todas las filas elegidas; la tabla y su pie, solo lo que dejan ver los filtros.
    const totals = gridTotals(rows, chosenSizes, quantities, applies);
    const invalidCells = new Set(totals.invalid);
    const viewTotals = gridTotals(view.rows, view.sizes, quantities, applies);
    const summary = gridSummary(rows, chosenSizes, gridVariants, quantities, applies);
    const inGrid = new Set(allRows.flatMap(row => sizes.map(size => variantForCell(gridVariants, cellOptionIds(row, size))?.id)).filter(Boolean));
    const outside = gridVariants.filter(variant => !inGrid.has(variant.id)).length;
    const shelves = shelvesQuery.data;
    const onlyCreate = shelfId === ONLY_CREATE;
    const shelf = shelves?.find(item => item.id === shelfId);
    const busy = saving || deleting;
    const label = (row: GridRow) => `${row.color.name}, ${row.upper.name}, ${row.sole.name}`;
    // ECOMM-203: «Crear las que faltan» crea lo que muestra la tabla con sus filtros, y solo tallas que aplican.
    const missingCells = view.rows.flatMap(row => view.sizes.flatMap(size => !applies(row, size) || variantForCell(gridVariants, cellOptionIds(row, size)) ? [] : [{ row, size }]));
    type Cell = { row: GridRow; size: GridOption };
    const priceOf = (cell: Cell) => variantPrice(product.customFields ?? {}, { range: setup.rangeOf(cell.size.name), upper: cell.row.upper.name, sole: cell.row.sole.name }, priceTax);
    const TAX_MISSING = 'Todavía no se cargó el IVA del almacén para calcular el PVP. Espera un momento y vuelve a intentarlo.';

    /** Crea las variantes de esas celdas, en tandas de 100, y devuelve su id por celda. */
    async function createVariants(cells: Cell[]) {
        const ids = new Map<string, string>();
        for (let start = 0; start < cells.length; start += 100) {
            const batch = cells.slice(start, start + 100);
            const result = await api.mutate(createFootwearVariantDocument, {
                input: batch.map(cell => {
                    const name = `${product.name} ${cell.row.color.name} ${cell.size.name} ${cell.row.upper.name} ${cell.row.sole.name}`.trim();
                    const [color, size, upper, sole] = cellOptionIds(cell.row, cell.size);
                    return {
                        productId, sku: '', price: priceOf(cell), stockOnHand: 0,
                        optionIds: [color, size, upper, sole],
                        customFields: { colores: colorsOfRow.get(cell.row.color.id) ?? [] },
                        translations: [{ languageCode: 'en', name }, { languageCode: 'es', name }],
                    };
                }),
            }) as { createProductVariants: Array<{ id: string } | null> };
            result.createProductVariants.forEach((variant, index) => { if (variant?.id) ids.set(cellKey(batch[index].row, batch[index].size), variant.id); });
        }
        return ids;
    }

    async function refreshAll() {
        await refetch();
        await queryClient.invalidateQueries({ queryKey: ['footwear-variant-matrix', productId] });
        await queryClient.invalidateQueries({ queryKey: ['footwear-color-options', productId] });
        await queryClient.invalidateQueries({ queryKey: ['DetailPage', 'product', productId] });
        await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
    }

    /** ECOMM-199: todas las variantes que faltan en las combinaciones elegidas, sin stock. */
    async function createAllMissing() {
        setConfirmCreateAll(false);
        setMessage('');
        setFailure('');
        if (!priceTax) { setFailure(TAX_MISSING); return; }
        if (missingCells.some(cell => priceOf(cell) < 0)) { setFailure('Las reglas de precio generan un valor negativo. Corrige los ajustes en la ficha del producto.'); return; }
        setSaving(true);
        setProgress(`Creando ${missingCells.length === 1 ? '1 variante' : `${missingCells.length} variantes`}…`);
        try {
            const created = await createVariants(missingCells);
            setMessage(`Listo: creaste ${created.size === 1 ? '1 variante' : `${created.size} variantes`} sin stock.`);
        } catch (cause) {
            setFailure(`No se completó la creación: ${cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.'}`);
        } finally {
            setSaving(false);
            setProgress('');
            await refreshAll();
        }
    }

    async function save(confirmed = false) {
        setSimilar(null);
        setMessage('');
        setFailure('');
        if (totals.invalid.length) {
            // ECOMM-209: lleva a la página de la primera celda con error, si los filtros la dejan ver.
            const row = view.rows.findIndex(item => totals.invalid.some(key => key.startsWith(`${item.key}|`)));
            if (row >= 0 && pageSize) setPage(Math.floor(row / pageSize));
            setFailure(`Hay ${totals.invalid.length === 1 ? '1 celda' : `${totals.invalid.length} celdas`} con un valor no válido. Usa números enteros de 0 a ${MAX_CELL_QUANTITY}.`);
            return;
        }
        const cells = rows.flatMap(row => chosenSizes.flatMap(size => {
            if (!applies(row, size)) return [];
            const quantity = parseQuantity(quantities[cellKey(row, size)] ?? '') ?? 0;
            return quantity > 0 ? [{ row, size, quantity, variant: variantForCell(gridVariants, cellOptionIds(row, size)) }] : [];
        }));
        if (!cells.length) { setFailure('Escribe cuántos pares ingresan en al menos una celda.'); return; }
        if (!shelfId) { setFailure('Elige si los pares entran a recepción o si solo creas las variantes.'); return; }
        const toCreate = cells.filter(cell => !cell.variant);
        if (toCreate.length && !priceTax) { setFailure(TAX_MISSING); return; }
        if (toCreate.some(cell => priceOf(cell) < 0)) { setFailure('Las reglas de precio generan un valor negativo. Corrige los ajustes en la ficha del producto.'); return; }
        setSaving(true);
        if (!onlyCreate && !confirmed) {
            // ECOMM-214: la misma entrega registrada aquí y en Bodega contaría dos veces.
            try {
                const items = cells.flatMap(cell => cell.variant ? [{ variantId: cell.variant.id, quantity: cell.quantity, requestKey: requestKeys.current.get(cellKey(cell.row, cell.size)) ?? null }] : []);
                const found = items.length ? (await api.query(similarReceiptsQuery, { items }) as { warehouseSimilarReceipts: SimilarReceipt[] }).warehouseSimilarReceipts : [];
                if (found.length) { setSimilar(found); setSaving(false); return; }
            } catch (cause) {
                setFailure(`No se registró el ingreso: ${cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.'}`);
                setSaving(false);
                return;
            }
        }
        setPrintable([]);
        const receipts: ReceiptReprintEntry[] = [];
        let created = 0;
        let received = 0;
        let pairs = 0;
        try {
            const variantIds = new Map(cells.flatMap(cell => cell.variant ? [[cellKey(cell.row, cell.size), cell.variant.id] as const] : []));
            if (toCreate.length) {
                setProgress(`Creando ${toCreate.length === 1 ? '1 variante' : `${toCreate.length} variantes`}…`);
                const ids = await createVariants(toCreate);
                ids.forEach((id, key) => variantIds.set(key, id));
                created = ids.size;
            }
            if (!onlyCreate) {
                for (const cell of cells) {
                    const key = cellKey(cell.row, cell.size);
                    const variantId = variantIds.get(key);
                    if (!variantId) continue;
                    setProgress(`Ingresando ${received + 1} de ${cells.length}…`);
                    // Una clave por celda: si el envío falla y se reintenta, el servidor no suma dos veces.
                    if (!requestKeys.current.has(key)) requestKeys.current.set(key, newRequestKey());
                    const result = (await api.mutate(receiveMutation, { input: { variantId, destinationShelfId: shelfId === RECEPTION ? null : shelfId, quantity: cell.quantity, reason: `Ingreso desde Variantes de ${product.name}`.slice(0, 500), requestKey: requestKeys.current.get(key) } }) as { receiveWarehouseStock: ReceiveResult }).receiveWarehouseStock;
                    requestKeys.current.delete(key);
                    if (result.labelBatchId && result.pairs) receipts.push({ batch: result.labelBatchId, variantId: String(variantId), pairs: result.pairs });
                    received += 1;
                    pairs += cell.quantity;
                    setQuantities(current => { const next = { ...current }; delete next[key]; return next; });
                }
            } else {
                setQuantities({});
            }
            const parts = [created ? `creaste ${created === 1 ? '1 variante' : `${created} variantes`}` : '', pairs ? `ingresaste ${pairs === 1 ? '1 par' : `${pairs} pares`} en recepción${shelf ? `, con destino a ${shelf.code}` : ''}` : ''].filter(Boolean);
            setMessage(parts.length ? `Listo: ${parts.join(' y ')}.` : 'Sin cambios.');
        } catch (cause) {
            const detail = cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.';
            const done = [created ? `${created === 1 ? 'se creó 1 variante' : `se crearon ${created} variantes`}` : '', received ? `${received === 1 ? 'entró 1 celda' : `entraron ${received} celdas`}` : ''].filter(Boolean).join(' y ');
            setFailure(`No se completó el ingreso${done ? ` (${done}; esas celdas ya no aparecen con cantidad)` : ''}: ${detail}`);
        } finally {
            // ECOMM-205: las etiquetas de lo que sí entró se pueden imprimir aunque el guardado se haya cortado.
            setPrintable(receipts.slice(0, MAX_REPRINT_BATCHES));
            setSaving(false);
            setProgress('');
            await refreshAll();
        }
    }

    // ECOMM-204: cada fila tiene su casilla. Las filas sin variantes se quitan de la tabla; las que tienen variantes se
    // eliminan con confirmación y después también salen de la tabla.
    const selected = rows.filter(row => selectedRows.has(row.key));
    const selectedEmpty = selected.filter(row => !rowVariants(row).length);
    const selectedWithVariants = selected.filter(row => rowVariants(row).length > 0);
    const ids = selectedWithVariants.flatMap(row => rowVariants(row).map(variant => variant.id));
    const visibleSelected = paged.items.filter(row => selectedRows.has(row.key)).length;
    async function removeSelected() {
        if (!ids.length) return;
        setDeleting(true);
        setMessage('');
        setFailure('');
        try {
            const response = await api.mutate(deleteFootwearVariantsDocument, { ids });
            const failed = response.deleteProductVariants.filter(result => result.result !== 'DELETED');
            if (failed.length) throw new Error(failed.map(result => result.message).filter(Boolean).join(' ') || 'No se pudieron eliminar las variantes seleccionadas.');
            const keys = selectedWithVariants.map(row => row.key);
            setConfirmDelete(false);
            setExcluded(current => new Set([...current, ...keys]));
            setSelectedRows(current => { const next = new Set(current); keys.forEach(key => next.delete(key)); return next; });
            await refetch();
            await queryClient.invalidateQueries({ queryKey: ['footwear-variant-matrix', productId] });
            await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
            setMessage(`Eliminaste ${ids.length === 1 ? '1 variante' : `${ids.length} variantes`} y ${keys.length === 1 ? 'su fila salió' : 'sus filas salieron'} de la tabla.`);
        } catch (deleteError) {
            setFailure(deleteError instanceof Error ? deleteError.message : 'No se pudieron eliminar las variantes.');
        } finally {
            setDeleting(false);
        }
    }
    function hideSelected() {
        const keys = selectedEmpty.map(row => row.key);
        if (!keys.length) return;
        setExcluded(current => new Set([...current, ...keys]));
        setSelectedRows(current => { const next = new Set(current); keys.forEach(key => next.delete(key)); return next; });
        setQuantities(current => Object.fromEntries(Object.entries(current).filter(([cell]) => !keys.some(key => cell.startsWith(`${key}|`)))));
        setMessage(`Quitaste ${keys.length === 1 ? '1 fila' : `${keys.length} filas`} de la tabla. Vuelven con «Elegir combinaciones».`);
    }
    const toggleRow = (key: string, checked: boolean) => setSelectedRows(current => { const next = new Set(current); if (checked) next.add(key); else next.delete(key); return next; });
    const selectVisible = (checked: boolean) => setSelectedRows(current => { const next = new Set(current); paged.items.forEach(row => { if (checked) next.add(row.key); else next.delete(row.key); }); return next; });
    const goToPage = (next: number) => { setPage(next); tableRegion.current?.scrollTo({ top: 0 }); };
    const setCell = (key: string, value: string) => setQuantities(current => ({ ...current, [key]: value }));

    // ECOMM-203: variantes posibles de una elección, contando solo las tallas de los rangos de cada combinación.
    const possibleCells = (next: CombinationChoice) => gridRows(setup.colors.filter(color => next.colors.includes(color.id)),
        setup.uppers.filter(upper => next.uppers.includes(upper.id)), setup.soles.filter(sole => next.soles.includes(sole.id)))
        .reduce((total, row) => total + sizes.filter(size => sizeApplies(size.name, rangesOfColor.get(row.color.id) ?? [], next.ranges, setup.rangesOf)).length, 0);
    const confirmChoice = (next: CombinationChoice) => { setChoice(next); setChoosing(false); setSelectedRows(new Set()); setExcluded(new Set()); setFilters(NO_FILTERS); setPage(0); };
    const chooser = (dialog: boolean) => <CombinationChooser colors={setup.colors} uppers={setup.uppers} soles={setup.soles} ranges={setup.ranges} possibleCells={possibleCells} initial={choice}
        dialog={dialog} onCancel={dialog ? () => setChoosing(false) : undefined} onConfirm={confirmChoice} />;
    // Sin filas todavía, la elección ocupa la sección; después se abre en un modal sobre la tabla.
    if (!rows.length) return chooser(false);
    const setFilter = <K extends keyof GridFilters>(key: K, value: GridFilters[K]) => { setFilters(current => ({ ...current, [key]: value })); setPage(0); };
    const hiddenPairs = totals.total - viewTotals.total;
    const offsets = pinnedOffsets(pinned, widths);
    const pinClass = (column: PinnedColumn, header = false) => pinned.includes(column) ? pinnedCell(header) : '';
    const pinStyle = (column: PinnedColumn) => pinned.includes(column) ? { left: offsets[column] ?? 0 } : undefined;
    // El rótulo del pie va en la primera columna fija, para que siga a la vista al desplazar la tabla.
    const footerLabelColumn = PINNABLE_COLUMNS.find(column => pinned.includes(column)) ?? 'color';
    const rangeOptions = setup.ranges.filter(range => !choice?.ranges.length || choice.ranges.includes(range.id)).map(range => ({ id: range.id, name: range.name, hint: range.sizes }));

    return <section className="space-y-5" data-variant-stock-grid>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-end">
            <div className="space-y-1">
                <h3 className="text-base font-semibold">Combinaciones y stock</h3>
                <p className="max-w-prose text-sm text-muted-foreground">Cada fila es una combinación de color, capellada y suela de la ficha; cada columna, una talla. Escribe cuántos pares ingresan: al guardar se crean las variantes que faltan y los pares entran a recepción con su QR. Debajo de cada celda está el stock actual en percha.</p>
            </div>
            <label className="block text-sm font-medium">Ingreso de los pares
                <select value={shelfId} onChange={event => setShelfId(event.target.value)} disabled={busy} className="mt-1 h-9 w-full rounded-md border bg-background px-3" data-receipt-shelf>
                    <option value="">Elegir…</option>
                    {shelves !== null && <option value={RECEPTION}>A recepción</option>}
                    {(shelves ?? []).map(item => <option key={item.id} value={item.id}>A recepción, con destino a {item.code}{item.description ? ` · ${item.description}` : ''}</option>)}
                    <option value={ONLY_CREATE}>Solo crear variantes (sin ingresar pares)</option>
                </select>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {shelves === null ? 'Tu rol no consulta perchas: solo puedes crear variantes.'
                        : shelves && !shelves.length ? <>Aún no tienes perchas. <Link to="/warehouse/receipts" className="underline">Crea una en Recepción y perchas</Link>.</>
                        : onlyCreate ? 'Cada celda con un número crea su variante sin stock.'
                        : 'Cada par recibe su QR y espera en recepción, sin venderse, hasta que lo escaneas en su percha, nivel y columna.'}
                </span>
            </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm" data-combination-bar>
            <p>Mostrando <strong>{view.rows.length}</strong> de {allRows.length} combinaciones de color, capellada y suela{filterCount ? ` (${filterCount === 1 ? '1 filtro' : `${filterCount} filtros`})` : ''}.</p>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setChoosing(true)} aria-haspopup="dialog"><ListChecks className="size-4" aria-hidden="true" />Elegir combinaciones</Button>
                <Button type="button" variant="outline" size="sm" disabled={busy || !missingCells.length} onClick={() => setConfirmCreateAll(true)}>
                    <Layers className="size-4" aria-hidden="true" />{missingCells.length ? `Crear las ${missingCells.length} variantes que faltan` : 'No faltan variantes'}
                </Button>
            </div>
        </div>
        <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto_minmax(0,12rem)] lg:items-end" data-grid-filters>
            <p className="flex items-center gap-2 text-sm font-medium sm:col-span-2 lg:col-span-6"><Filter className="size-4 text-muted-foreground" aria-hidden="true" />Filtrar la tabla</p>
            {setup.ranges.length > 1 && <MultiSelect label="Rango de talla" emptyLabel="Todos" value={filters.ranges} onChange={value => setFilter('ranges', value)} options={rangeOptions} />}
            <MultiSelect label="Color" emptyLabel="Todos" value={filters.colors} onChange={value => setFilter('colors', value)}
                options={setup.colors.filter(color => rows.some(row => row.color.id === color.id)).map(color => ({ id: color.id, name: color.name, colors: color.colors }))} />
            <MultiSelect label="Capellada" emptyLabel="Todas" value={filters.uppers} onChange={value => setFilter('uppers', value)}
                options={setup.uppers.filter(upper => rows.some(row => row.upper.id === upper.id))} />
            <MultiSelect label="Suela" emptyLabel="Todas" value={filters.soles} onChange={value => setFilter('soles', value)}
                options={setup.soles.filter(sole => rows.some(row => row.sole.id === sole.id))} />
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5" title="Muestra solo las tallas con 0 pares en percha">
                <input type="checkbox" className="size-4" checked={filters.withoutStock} onChange={event => setFilter('withoutStock', event.target.checked)} aria-describedby="without-stock-hint" />
                Sin existencias
                <span id="without-stock-hint" className="sr-only">Deja las filas y las tallas con 0 pares en percha.</span>
            </label>
            <MultiSelect label="Columna fija" icon={<Pin className="size-3.5 text-muted-foreground" aria-hidden="true" />} emptyLabel="Ninguna" max={MAX_PINNED}
                value={pinned} onChange={setPinned} options={PINNABLE_COLUMNS.map(column => ({ id: column, name: PINNED_LABELS[column] }))}
                hint={`Hasta ${MAX_PINNED} columnas quedan visibles al desplazar la tabla a lo ancho. «Subtotal» siempre queda fija.`} />
            {filterCount > 0 && <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
                <Button type="button" variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}><X className="size-4" aria-hidden="true" />Quitar filtros</Button>
                {hiddenPairs > 0 && <p className="text-xs text-muted-foreground">{hiddenPairs === 1 ? 'Hay 1 par escrito' : `Hay ${hiddenPairs} pares escritos`} en celdas que los filtros ocultan; también se guardan.</p>}
            </div>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm" data-selection-bar>
            <p className="mr-auto text-muted-foreground" aria-live="polite">{selected.length ? `${selected.length === 1 ? '1 fila seleccionada' : `${selected.length} filas seleccionadas`}` : 'Marca filas en la primera columna para quitarlas de la tabla.'}</p>
            {view.rows.length > 0 && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => selectVisible(visibleSelected < paged.items.length)}>
                {visibleSelected < paged.items.length ? (paged.pages > 1 ? 'Seleccionar las filas de esta página' : 'Seleccionar las filas visibles') : paged.pages > 1 ? 'Quitar la selección de esta página' : 'Quitar la selección'}
            </Button>}
            <Button type="button" variant="outline" size="sm" disabled={!selectedEmpty.length || busy} onClick={hideSelected}>
                <EyeOff className="size-4" aria-hidden="true" />Quitar de la tabla ({selectedEmpty.length})
            </Button>
            <Button type="button" variant="destructive" size="sm" disabled={!ids.length || busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden="true" />{deleting ? 'Eliminando…' : `Eliminar variantes de filas seleccionadas (${selectedWithVariants.length})`}
            </Button>
        </div>
        {/* La tabla se desplaza a lo ancho y, desde ECOMM-206, también a lo alto dentro de su marco, con el encabezado y
            el subtotal fijos; las barras de desplazamiento quedan visibles. */}
        <div role="region" aria-label="Combinaciones por talla" tabIndex={0} className="max-h-[min(70vh,44rem)] overflow-auto rounded-md border [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-ring" data-grid-scroll ref={tableRegion}>
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <caption className="sr-only">Pares a ingresar por combinación y talla, con subtotales por fila y por talla</caption>
                <thead>
                    <tr className="text-left">
                        <th scope="col" className={`z-20 w-12 px-2 py-2 text-center font-medium ${headCell}`}><span className="sr-only">Seleccionar filas para quitar o eliminar</span><Trash2 className="mx-auto size-4 text-muted-foreground" aria-hidden="true" /></th>
                        <th scope="col" ref={headerRef('color')} style={pinStyle('color')} className={`min-w-44 px-3 py-2 font-medium ${headCell} ${pinned.includes('color') ? '' : 'z-20'} ${pinClass('color', true)}`}>Color</th>
                        <th scope="col" ref={headerRef('upper')} style={pinStyle('upper')} className={`min-w-28 px-3 py-2 font-medium ${headCell} ${pinned.includes('upper') ? '' : 'z-20'} ${pinClass('upper', true)}`}>Capellada</th>
                        <th scope="col" ref={headerRef('sole')} style={pinStyle('sole')} className={`min-w-24 px-3 py-2 font-medium ${headCell} ${pinned.includes('sole') ? '' : 'z-20'} ${pinClass('sole', true)}`}>Suela</th>
                        {view.sizes.map(size => <th scope="col" key={size.id} className={`z-20 min-w-16 px-1 py-2 text-center font-medium tabular-nums ${headCell}`}>{size.name}</th>)}
                        <th scope="col" className={`min-w-20 px-3 py-2 text-right font-semibold ${headCell} ${subtotalCell(true)}`}>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    {!view.rows.length && <tr><td colSpan={5 + view.sizes.length} className="px-3 py-8 text-center text-sm text-muted-foreground">
                        Ninguna combinación coincide con los filtros. <Button type="button" variant="link" className="h-auto p-0" onClick={() => setFilters(NO_FILTERS)}>Quitar filtros</Button>
                    </td></tr>}
                    {paged.items.map(row => {
                        const existingInRow = rowVariants(row).length;
                        return <tr key={row.key} className="border-b last:border-b-0" data-grid-row={row.key}>
                            <td className="px-2 py-1 text-center">
                                <label className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-muted">
                                    <input type="checkbox" className="size-4" checked={selectedRows.has(row.key)} onChange={event => toggleRow(row.key, event.target.checked)} disabled={busy}
                                        aria-label={`Seleccionar ${label(row)}${existingInRow ? `: tiene ${existingInRow === 1 ? '1 variante creada' : `${existingInRow} variantes creadas`}` : ': sin variantes creadas'}`} />
                                </label>
                            </td>
                            <th scope="row" style={pinStyle('color')} className={`px-3 py-2 text-left font-normal ${pinClass('color')}`}><span className="flex items-center gap-2"><ColorSwatches colors={colorsOfRow.get(row.color.id) ?? []} />{row.color.name}</span></th>
                            <td style={pinStyle('upper')} className={`px-3 py-2 ${pinClass('upper')}`}>{row.upper.name}</td>
                            <td style={pinStyle('sole')} className={`px-3 py-2 ${pinClass('sole')}`}>{row.sole.name}</td>
                            {view.sizes.map(size => {
                                const key = cellKey(row, size);
                                if (!applies(row, size)) return <td key={size.id} className="px-1 py-1.5 text-center align-middle text-muted-foreground" title="Esta combinación no se fabrica en esta talla">
                                    <span aria-hidden="true">—</span><span className="sr-only">{label(row)}, talla {size.name}: no se fabrica en esta talla</span>
                                </td>;
                                const variant = variantForCell(gridVariants, cellOptionIds(row, size));
                                // ECOMM-204: con «Sin existencias», la talla con pares en percha queda vacía en esta fila.
                                if (view.withStock(row, size)) return <td key={size.id} className="px-1 py-1.5 text-center align-middle text-muted-foreground" title="Tiene pares en percha; quita «Sin existencias» para verla">
                                    <span aria-hidden="true">·</span><span className="sr-only">{label(row)}, talla {size.name}: tiene {variant?.split.sellable ?? 0} en percha</span>
                                </td>;
                                const invalid = invalidCells.has(key);
                                return <td key={size.id} className="px-1 py-1.5 text-center align-top">
                                    <input inputMode="numeric" pattern="[0-9]*" value={quantities[key] ?? ''} placeholder="0" disabled={busy}
                                        onChange={event => setCell(key, event.target.value)} aria-invalid={invalid || undefined}
                                        aria-label={`Pares a ingresar: ${label(row)}, talla ${size.name}${variant ? `; hay ${variant.split.sellable} en percha` : '; variante nueva'}`}
                                        className={`h-8 w-14 rounded-md border bg-background px-1 text-center tabular-nums ${invalid ? 'border-destructive' : ''}`} />
                                    {/* ECOMM-206: una talla sin variante no lleva texto debajo, para que la fila sea más baja. */}
                                    {variant && <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground" aria-hidden="true" title={stockTitle(variant.sku, variant.split)}>
                                        <StockCell split={variant.split} />
                                    </span>}
                                </td>;
                            })}
                            <td className={`px-3 py-2 text-right font-semibold tabular-nums ${subtotalCell()}`}>{viewTotals.rows[row.key] || <span className="font-normal text-muted-foreground">0</span>}</td>
                        </tr>;
                    })}
                </tbody>
                <tfoot>
                    <tr data-grid-subtotals>
                        <td className={`z-20 px-2 py-2 ${footCell}`} />
                        {PINNABLE_COLUMNS.map(column => column === footerLabelColumn
                            ? <th scope="row" key={column} style={pinStyle(column)} className={`px-3 py-2 text-left font-semibold ${footCell} ${pinned.includes(column) ? '' : 'z-20'} ${pinClass(column, true)}`}>Subtotal por talla</th>
                            : <td key={column} style={pinStyle(column)} className={`px-3 py-2 ${footCell} ${pinned.includes(column) ? '' : 'z-20'} ${pinClass(column, true)}`} />)}
                        {view.sizes.map(size => <td key={size.id} className={`z-20 px-1 py-2 text-center font-semibold tabular-nums ${footCell}`}>{viewTotals.columns[size.id] || <span className="font-normal text-muted-foreground">0</span>}</td>)}
                        <td className={`px-3 py-2 text-right text-base font-bold tabular-nums ${footCell} ${subtotalCell(true)}`} data-grid-total>{viewTotals.total}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
        <nav aria-label="Páginas de la tabla de combinaciones" className="flex flex-wrap items-center justify-between gap-3 text-sm" data-grid-pages>
            <label className="flex items-center gap-2">Filas por página
                <select className="h-9 rounded-md border bg-background px-2" value={pageSize} onChange={event => {
                    // Se queda en la página que contiene la primera fila que se estaba viendo.
                    const next = Number(event.target.value);
                    setPage(next ? Math.floor(Math.max(0, paged.from - 1) / next) : 0);
                    setPageSize(next);
                }}>{PAGE_SIZES.map(size => <option key={size} value={size}>{size || 'Todas'}</option>)}</select>
            </label>
            <p className="text-muted-foreground tabular-nums" aria-live="polite">{view.rows.length ? `Filas ${paged.from} a ${paged.to} de ${view.rows.length}${paged.pages > 1 ? '. El subtotal suma todas las páginas.' : ''}` : 'Sin filas'}</p>
            {paged.pages > 1 && <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => goToPage(paged.page - 1)}><ChevronLeft className="size-4" aria-hidden="true" />Anterior</Button>
                <span className="tabular-nums">Página {paged.page + 1} de {paged.pages}</span>
                <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => goToPage(paged.page + 1)}>Siguiente<ChevronRight className="size-4" aria-hidden="true" /></Button>
            </div>}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void save()} disabled={deleting} aria-busy={saving || undefined}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PackagePlus className="size-4" aria-hidden="true" />}
                {saving ? progress || 'Guardando…' : onlyCreate ? 'Crear variantes' : `Guardar ingreso${totals.total ? ` (${totals.total} ${totals.total === 1 ? 'par' : 'pares'})` : ''}`}
            </Button>
            <Button type="button" variant="outline" disabled={busy || !Object.keys(quantities).length} onClick={() => setQuantities({})}>Limpiar cantidades</Button>
            <Link to="/warehouse/receipts" className="text-sm underline">Gestionar stock por percha</Link>
        </div>
        {printable.length > 0 && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" data-receipt-labels>
            <p className="min-w-0 flex-1 basis-64"><strong>{printable.reduce((sum, entry) => sum + entry.pairs, 0)} cajas con QR</strong> en {printable.length === 1 ? '1 variante' : `${printable.length} variantes`}. Imprime sus etiquetas (QR y código de barras de cada caja, con el SKU debajo) y pégalas en las cajas; después <Link to="/warehouse/receipts" search={{ pestana: 'ubicar' } as never} className="underline underline-offset-4">ubícalas escaneando</Link>.</p>
            <div className="flex flex-wrap items-center gap-2">
                <Link to="/etiquetas" search={receiptReprintSearch(printable) as never} className="inline-flex min-h-9 items-center rounded-md bg-primary px-3 font-medium text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Imprimir etiquetas de las cajas</Link>
                <Button type="button" size="sm" variant="ghost" onClick={() => setPrintable([])}>Cerrar aviso</Button>
            </div>
        </div>}
        <GridSummaryView summary={summary} sizes={chosenSizes} rows={rows} outside={outside} />
        {choosing && <Dialog open onOpenChange={open => { if (!open) setChoosing(false); }}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">{chooser(true)}</DialogContent>
        </Dialog>}
        <ConfirmDialog
            open={confirmCreateAll}
            onOpenChange={setConfirmCreateAll}
            title={missingCells.length === 1 ? 'Crear 1 variante' : `Crear ${missingCells.length} variantes`}
            description={`Se crearán sin stock las tallas que faltan en las ${view.rows.length === 1 ? 'combinación' : `${view.rows.length} combinaciones`} que muestra la tabla${filterCount ? ' con los filtros actuales' : ''}${paged.pages > 1 ? ', en todas sus páginas' : ''}, solo en los rangos de talla de cada una.`}
            confirmLabel="Crear variantes"
            onConfirm={createAllMissing}
        />
        <ConfirmDialog
            open={Boolean(similar)}
            onOpenChange={open => { if (!open) setSimilar(null); }}
            title="¿Es un ingreso repetido?"
            description={similar ? similarReceiptsText(similar) : ''}
            cancelLabel="No registrar"
            confirmLabel="Registrar de todos modos"
            onConfirm={() => save(true)}
        />
        <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={ids.length === 1 ? 'Eliminar 1 variante' : `Eliminar ${ids.length} variantes`}
            description={`Eliminarás ${ids.length === 1 ? '1 variante' : `${ids.length} variantes`} de ${selectedWithVariants.length === 1 ? '1 fila' : `${selectedWithVariants.length} filas`}, con todas sus tallas, y ${selectedWithVariants.length === 1 ? 'esa fila saldrá' : 'esas filas saldrán'} de la tabla. Esta acción no se puede deshacer.`}
            confirmLabel={deleting ? 'Eliminando…' : 'Eliminar'}
            variant="destructive"
            busy={deleting}
            onConfirm={removeSelected}
        />
    </section>;
}

/**
 * ECOMM-199: paso previo a la tabla. El almacén decide qué colores, capelladas y suelas maneja. No crea nada: solo define
 * las filas de la tabla. ECOMM-204: cuatro columnas iguales (colores, capelladas, suelas y rangos de talla) con sus
 * opciones en lista; cada rango muestra sus tallas. Dentro del modal usa el título y la descripción del diálogo.
 */
function CombinationChooser({ colors, uppers, soles, ranges, possibleCells, initial, onConfirm, onCancel, dialog = false }: {
    colors: Array<GridOption & { colors: Color[] }>;
    uppers: GridOption[];
    soles: GridOption[];
    /** ECOMM-203: rangos de talla del producto. ECOMM-204: con las tallas que incluyen. */
    ranges: Array<GridOption & { sizes?: string }>;
    possibleCells: (choice: CombinationChoice) => number;
    initial: CombinationChoice | null;
    onConfirm: (choice: CombinationChoice) => void;
    onCancel?: () => void;
    dialog?: boolean;
}) {
    const all = allCombinations(colors, uppers, soles, ranges.map(range => range.id));
    // Sin elección previa se parte de todo marcado; una elección sin rangos (todos) los marca todos.
    const [picked, setPicked] = useState<CombinationChoice>(() => initial ? { ...initial, ranges: initial.ranges.length ? initial.ranges : all.ranges } : all);
    const rows = picked.ranges.length || !ranges.length ? picked.colors.length * picked.uppers.length * picked.soles.length : 0;
    const cells = rows ? possibleCells(picked) : 0;
    const toggle = (key: keyof CombinationChoice, id: string, on: boolean) =>
        setPicked(current => ({ ...current, [key]: on ? [...current[key], id] : current[key].filter(item => item !== id) }));
    const setGroup = (key: keyof CombinationChoice, ids: string[]) => setPicked(current => ({ ...current, [key]: ids }));
    const group = (key: keyof CombinationChoice, title: string, options: Array<GridOption & { colors?: Color[]; sizes?: string }>) => <fieldset className="flex min-w-0 flex-col rounded-lg border" data-choice-group={key}>
        <legend className="sr-only">{title}</legend>
        <div className="flex items-baseline justify-between gap-2 border-b px-3 py-2" aria-hidden="true">
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{picked[key].length} de {options.length}</span>
        </div>
        <div className="flex gap-1 border-b px-2 py-1">
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={picked[key].length === options.length} onClick={() => setGroup(key, options.map(option => option.id))}>Marcar todos<span className="sr-only"> en {title}</span></Button>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={!picked[key].length} onClick={() => setGroup(key, [])}>Quitar todos<span className="sr-only"> en {title}</span></Button>
        </div>
        <ul className="max-h-72 flex-1 space-y-0.5 overflow-y-auto p-2">
            {options.map(option => <li key={option.id}>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted has-[:checked]:bg-primary/5">
                    <input type="checkbox" className="size-4 shrink-0" checked={picked[key].includes(option.id)} onChange={event => toggle(key, option.id, event.target.checked)} />
                    {option.colors && <ColorSwatches colors={option.colors} />}
                    <span className="min-w-0"><span className="block">{option.name}</span>{option.sizes && <span className="block text-xs text-muted-foreground">{option.sizes}</span>}</span>
                </label>
            </li>)}
        </ul>
    </fieldset>;
    const title = '¿Qué combinaciones vas a manejar?';
    const description = 'Todavía no se crea nada. Con tu elección se arma la tabla; ahí indicas los pares que ingresan o creas las variantes sin stock.';
    const status = rows ? `${rows} ${rows === 1 ? 'fila' : 'filas'}: ${cells === 1 ? '1 variante posible' : `${cells} variantes posibles`} con las tallas de los rangos de cada color.`
        : `Marca al menos un color, una capellada y una suela${ranges.length ? ', y un rango de talla' : ''}.`;
    const actions = <>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
        <Button type="button" disabled={!rows} onClick={() => onConfirm(picked)}>Continuar con la tabla</Button>
    </>;
    const columns = <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4" data-choice-columns>
        {group('colors', 'Colores', colors)}
        {group('uppers', 'Capelladas', uppers)}
        {group('soles', 'Suelas', soles)}
        {group('ranges', 'Rangos de talla', ranges)}
    </div>;
    const statusLine = <p className="text-sm text-muted-foreground" aria-live="polite">{status}</p>;
    if (dialog) return <div className="space-y-4" data-combination-chooser>
        <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {columns}
        {statusLine}
        <DialogFooter>{actions}</DialogFooter>
    </div>;
    return <section className="space-y-5" aria-labelledby="combination-chooser-title" data-combination-chooser>
        <div className="space-y-1">
            <h3 id="combination-chooser-title" className="text-base font-semibold">{title}</h3>
            <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
        </div>
        {columns}
        <div className="flex flex-wrap items-center gap-3">{actions}{statusLine}</div>
    </section>;
}

/** Resumen bajo la tabla: lo que se ingresa lidera; después las variantes y el detalle por color. */
function GridSummaryView({ summary, sizes, rows, outside }: { summary: ReturnType<typeof gridSummary>; sizes: GridOption[]; rows: GridRow[]; outside: number }) {
    return <section aria-labelledby="variant-summary-title" className="space-y-3" data-variant-summary>
        <h3 id="variant-summary-title" className="text-base font-semibold">Resumen de variantes y combinaciones</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Pares a ingresar</p>
                <p className="text-4xl font-semibold tabular-nums">{summary.pairsToReceive}</p>
                <p className="text-xs text-muted-foreground">{summary.toCreate ? `Se crearán ${summary.toCreate === 1 ? '1 variante nueva' : `${summary.toCreate} variantes nuevas`}.` : 'Sin variantes nuevas.'}</p>
            </div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Variantes creadas</p><p className="text-2xl font-semibold tabular-nums">{summary.existing} <span className="text-sm font-normal text-muted-foreground">de {summary.combinations}</span></p></div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Combinaciones posibles</p><p className="text-2xl font-semibold tabular-nums">{summary.combinations}</p><p className="text-xs text-muted-foreground">{rows.length} {rows.length === 1 ? 'fila' : 'filas'} · {sizes.length} {sizes.length === 1 ? 'talla' : 'tallas'}, según los rangos de cada color</p></div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Pares en percha</p><p className="text-2xl font-semibold tabular-nums">{summary.pairsInStock}</p></div>
        </div>
        <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[480px] text-sm">
                <caption className="sr-only">Variantes y pares por color</caption>
                <thead className="bg-muted/40 text-left text-xs"><tr>
                    <th scope="col" className="px-3 py-2">Color</th><th scope="col" className="px-3 py-2 text-right">Variantes</th>
                    <th scope="col" className="px-3 py-2 text-right">En percha</th><th scope="col" className="px-3 py-2 text-right">A ingresar</th>
                </tr></thead>
                <tbody>{summary.byColor.map(item => <tr key={item.color} className="border-t">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal">{item.color}</th>
                    <td className="px-3 py-1.5 text-right tabular-nums">{item.existing} de {item.possible}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{item.pairsInStock}</td>
                    <td className="px-3 py-1.5 text-right font-medium tabular-nums">{item.pairsToReceive}</td>
                </tr>)}</tbody>
            </table>
        </div>
        {outside > 0 && <p className="text-xs text-muted-foreground">{outside === 1 ? '1 variante usa' : `${outside} variantes usan`} opciones que ya no están en la ficha; no aparecen en la tabla. Revísalas en el catálogo.</p>}
    </section>;
}
