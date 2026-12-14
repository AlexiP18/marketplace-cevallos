import {
    api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Popover, PopoverContent, PopoverTrigger, useQuery,
} from '@vendure/dashboard';
import { Link, useParams } from '@tanstack/react-router';
import { usePriceTax } from './price-tax';
import { useQueryClient } from '@tanstack/react-query';
import { Check, EyeOff, Layers, ListChecks, Loader2, LockKeyhole, MapPin, PackagePlus, Trash2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../../shared/dashboard/confirm-dialog';
import { similarReceiptsQuery, similarReceiptsText, type SimilarReceipt } from '../../../shared/similar-receipts';
import { useFootwearVariantOptions } from './create-footwear-variant';
import { ColorSwatches, usePageSize, usePinnedColumns, VariantGridFilterBar, VariantGridPager, VariantGridTable } from '../../../shared/dashboard/variant-grid-table';
import {
    combinationChoiceKey,
    createFootwearVariantDocument,
    deleteFootwearVariantsDocument,
    saveCombinationChoiceMutation,
    stockSplit,
    useCombinationChoice,
    useShelfLocations,
    useVariantGrid,
    type Color,
} from './variant-matrix-model';
import {
    activeFilters,
    allCombinations,
    cellKey,
    cellOptionIds,
    choiceFromSaved,
    chosenRows,
    filterGrid,
    gridRows,
    gridSummary,
    gridTotals,
    heldOptions,
    MAX_CELL_QUANTITY,
    NO_FILTERS,
    pageOf,
    parseQuantity,
    sameSavedChoice,
    savedFromChoice,
    sizeApplies,
    variantForCell,
    variantPrice,
    type CellApplies,
    type CombinationChoice,
    type GridFilters,
    type GridOption,
    type GridRow,
    type GridVariant,
    type SavedChoice,
} from './variant-grid';

// Solo para saber si el rol puede ingresar pares: la percha se elige al ubicar cada caja (ECOMM-216).
const shelvesListQuery = `query FootwearReceiptShelves { warehouseShelves { id } }`;
// ECOMM-205: desde las fases de Bodega (ECOMM-200) el ingreso usa WarehouseReceiveInput y devuelve el lote de etiquetas.
const receiveMutation = `mutation ReceiveFootwearStock($input: WarehouseReceiveInput!) { receiveWarehouseStock(input: $input) { variantId orderId } }`;
/** Clave de un ingreso para que un reintento no sume dos veces (Bodega la guarda con el ingreso). */
const newRequestKey = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * ECOMM-198: gestor de variantes del producto como tabla de combinaciones. Filas: color × capellada × suela; columnas:
 * tallas de la ficha. En cada celda se escribe cuántos pares ingresan; al guardar se crean las variantes que faltan y
 * cada cantidad entra a recepción con su asiento en el kardex de Bodega. ECOMM-216: sin percha de destino. ECOMM-218: sin elegir destino.
 */
export function EditableFootwearVariantMatrix() {
    const { id: productId } = useParams({ strict: false });
    const queryClient = useQueryClient();
    const setup = useFootwearVariantOptions();
    const shelfLocations = useShelfLocations();
    const shelvesQuery = useQuery({
        queryKey: ['footwear-receipt-shelves'],
        queryFn: async () => {
            try { return (await api.query(shelvesListQuery) as { warehouseShelves: Array<{ id: string }> }).warehouseShelves; } catch { return null; }
        },
    });
    const { data: variants, isLoading, error, refetch } = useVariantGrid(productId);
    const [quantities, setQuantities] = useState<Record<string, string>>({});
    const [similar, setSimilar] = useState<SimilarReceipt[] | null>(null);
    const [saving, setSaving] = useState(false);
    const [progress, setProgress] = useState('');
    const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [message, setMessage] = useState('');
    // ECOMM-220: lo que entró a recepción en el último guardado; sus etiquetas se imprimen en «Recepción y perchas».
    const [received, setReceived] = useState<{ pairs: number; variants: number; orderId: string } | null>(null);
    const requestKeys = useRef(new Map<string, string>());
    // ECOMM-221: cada guardado es una orden de ingreso; si se corta, lo que falta sigue en la misma.
    const orderKey = useRef('');
    const [failure, setFailure] = useState('');
    // ECOMM-199: antes de la tabla se elige qué combinaciones manejar. ECOMM-220: la elección se guarda con el producto.
    const savedChoice = useCombinationChoice(productId);
    const [savingChoice, setSavingChoice] = useState(false);
    // ECOMM-204: «Elegir combinaciones» abre un modal sobre la tabla.
    const [choosing, setChoosing] = useState(false);
    const [confirmCreateAll, setConfirmCreateAll] = useState(false);
    const [filters, setFilters] = useState<GridFilters>(NO_FILTERS);
    const [pinned, setPinned] = usePinnedColumns();
    const [pageSize, setPageSize] = usePageSize();
    const [page, setPage] = useState(0);
    const tableRegion = useRef<HTMLDivElement>(null);
    // ECOMM-208: el precio de la variante lleva el IVA del almacén cuando el canal guarda precios con IVA. Va antes de los
    // `return` de carga: React exige llamar siempre los mismos hooks.
    const { tax: priceTax } = usePriceTax();
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    // ECOMM-212: la lista conserva su identidad entre renders, así `variantForCell` reutiliza su índice al escribir.
    const gridVariants = useMemo<Array<GridVariant & { sku: string; split: ReturnType<typeof stockSplit> }>>(() => (variants ?? []).map(variant => {
        const split = stockSplit(variant.stockLevels, shelfLocations);
        return { id: variant.id, sku: variant.sku, optionIds: variant.optionIds, stock: split.sellable, incoming: split.unlocated, held: variant.stockLevels.some(level => level.stockOnHand > 0 || level.stockAllocated > 0), split };
    }), [variants, shelfLocations]);

    if (setup.status === 'loading' || isLoading || savedChoice.isLoading) return <p className="py-6 text-sm text-muted-foreground">Cargando variantes…</p>;
    if (setup.status === 'missing') return <p className="py-6 text-sm text-muted-foreground">Configura {setup.missing.join(', ')} en la ficha del producto para armar sus combinaciones.</p>;
    if (setup.status === 'syncing' || setup.status === 'error') return <div role="status" className="space-y-2 py-6 text-sm">
        <p>{setup.syncError || 'Preparando las opciones del producto…'}</p>
        {setup.syncError && <Button type="button" variant="outline" onClick={setup.retry}>Reintentar</Button>}
    </div>;
    if (error) return <p className="py-6 text-sm text-destructive">No se pudieron cargar las variantes: {error instanceof Error ? error.message : 'Error desconocido.'}</p>;
    // Sin la elección guardada, la tabla mostraría otras filas y guardarla de nuevo borraría la anterior.
    if (savedChoice.isError) return <div role="alert" className="space-y-2 py-6 text-sm"><p className="text-destructive">No se pudieron cargar las combinaciones guardadas.</p><Button type="button" variant="outline" onClick={() => void savedChoice.refetch()}>Reintentar</Button></div>;
    if (!setup.colors.length) return <p className="py-6 text-sm text-muted-foreground">Agrega al menos una combinación de color en la ficha del producto.</p>;

    const product = setup.product!;
    const sizes = setup.sizes;
    const allRows = gridRows(setup.colors, setup.uppers, setup.soles);
    const colorsOfRow = new Map(setup.colors.map(color => [color.id, color.colors]));
    const everything = allCombinations(setup.colors, setup.uppers, setup.soles, setup.ranges.map(range => range.id));
    const saved = savedChoice.data ?? null;
    const choice = saved && choiceFromSaved(saved, everything);
    const excluded = new Set(saved?.excluded ?? []);
    const rowVariants = (row: GridRow) => sizes.flatMap(size => { const variant = variantForCell(gridVariants, cellOptionIds(row, size)); return variant ? [variant] : []; });
    // ECOMM-204: una fila quitada de la tabla vuelve a verse si tiene variantes (su stock no desaparece).
    const rows = chosenRows(allRows, choice, sizes, gridVariants).filter(row => !excluded.has(row.key) || rowVariants(row).length > 0);
    // ECOMM-220: una fila con pares en el almacén o reservados no se quita; el servidor tampoco deja eliminar sus variantes.
    const rowHeld = (row: GridRow) => rowVariants(row).some(variant => variant.held);
    const held = heldOptions(allRows, sizes, gridVariants, setup.rangesOf);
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
    // Un rol sin acceso a Bodega solo puede crear variantes.
    const onlyCreate = shelves === null;
    const busy = saving || deleting || savingChoice;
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

    /** ECOMM-220: guarda la elección. La tabla la muestra al momento y vuelve a la anterior si el servidor la rechaza. */
    async function persistChoice(next: SavedChoice): Promise<boolean> {
        const key = combinationChoiceKey(productId);
        const previous = saved;
        setSavingChoice(true);
        queryClient.setQueryData(key, next);
        try {
            const result = await api.mutate(saveCombinationChoiceMutation, { input: { productId, ...next } }) as { saveFootwearCombinationChoice: SavedChoice };
            queryClient.setQueryData(key, result.saveFootwearCombinationChoice);
            return true;
        } catch (cause) {
            queryClient.setQueryData(key, previous);
            setFailure(`No se guardaron las combinaciones: ${cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.'}`);
            return false;
        } finally { setSavingChoice(false); }
    }
    const withoutRows = (keys: string[]): SavedChoice => savedFromChoice(choice!, everything, new Set([...excluded, ...keys]));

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
        setReceived(null);
        let created = 0;
        let entered = 0;
        let pairs = 0;
        let orderId = '';
        try {
            const variantIds = new Map(cells.flatMap(cell => cell.variant ? [[cellKey(cell.row, cell.size), cell.variant.id] as const] : []));
            if (toCreate.length) {
                setProgress(`Creando ${toCreate.length === 1 ? '1 variante' : `${toCreate.length} variantes`}…`);
                const ids = await createVariants(toCreate);
                ids.forEach((id, key) => variantIds.set(key, id));
                created = ids.size;
            }
            if (!onlyCreate) {
                orderKey.current ||= newRequestKey();
                for (const cell of cells) {
                    const key = cellKey(cell.row, cell.size);
                    const variantId = variantIds.get(key);
                    if (!variantId) continue;
                    setProgress(`Ingresando ${entered + 1} de ${cells.length}…`);
                    // Una clave por celda: si el envío falla y se reintenta, el servidor no suma dos veces.
                    if (!requestKeys.current.has(key)) requestKeys.current.set(key, newRequestKey());
                    const result = await api.mutate(receiveMutation, { input: { variantId, quantity: cell.quantity, reason: `Ingreso desde Variantes de ${product.name}`.slice(0, 500), requestKey: requestKeys.current.get(key), orderKey: orderKey.current } }) as { receiveWarehouseStock: { orderId: string | null } };
                    orderId = result.receiveWarehouseStock.orderId ?? orderId;
                    requestKeys.current.delete(key);
                    entered += 1;
                    pairs += cell.quantity;
                    setQuantities(current => { const next = { ...current }; delete next[key]; return next; });
                }
                orderKey.current = '';
            } else {
                setQuantities({});
            }
            const parts = [created ? `creaste ${created === 1 ? '1 variante' : `${created} variantes`}` : '', pairs ? `ingresaste ${pairs === 1 ? '1 par' : `${pairs} pares`} en recepción` : ''].filter(Boolean);
            setMessage(parts.length ? `Listo: ${parts.join(' e ')}.` : 'Sin cambios.');
        } catch (cause) {
            const detail = cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.';
            const done = [created ? `${created === 1 ? 'se creó 1 variante' : `se crearon ${created} variantes`}` : '', entered ? `${entered === 1 ? 'entró 1 celda' : `entraron ${entered} celdas`}` : ''].filter(Boolean).join(' y ');
            setFailure(`No se completó el ingreso${done ? ` (${done}; esas celdas ya no aparecen con cantidad)` : ''}: ${detail}`);
        } finally {
            // Lo que sí entró se puede etiquetar aunque el guardado se haya cortado.
            if (pairs) setReceived({ pairs, variants: entered, orderId });
            setSaving(false);
            setProgress('');
            await refreshAll();
        }
    }

    // ECOMM-204: cada fila tiene su casilla. Las filas sin variantes se quitan de la tabla; las que tienen variantes se
    // eliminan con confirmación y después también salen de la tabla.
    const selected = rows.filter(row => selectedRows.has(row.key) && !rowHeld(row));
    const selectedEmpty = selected.filter(row => !rowVariants(row).length);
    const selectedWithVariants = selected.filter(row => rowVariants(row).length > 0);
    const ids = selectedWithVariants.flatMap(row => rowVariants(row).map(variant => variant.id));
    const selectable = paged.items.filter(row => !rowHeld(row));
    const visibleSelected = selectable.filter(row => selectedRows.has(row.key)).length;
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
            setSelectedRows(current => { const next = new Set(current); keys.forEach(key => next.delete(key)); return next; });
            // Sin elección guardada, la tabla solo muestra filas con variantes: estas salen solas.
            if (choice) await persistChoice(withoutRows(keys));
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
    async function hideSelected() {
        const keys = selectedEmpty.map(row => row.key);
        if (!keys.length || !choice || !await persistChoice(withoutRows(keys))) return;
        setSelectedRows(current => { const next = new Set(current); keys.forEach(key => next.delete(key)); return next; });
        setQuantities(current => Object.fromEntries(Object.entries(current).filter(([cell]) => !keys.some(key => cell.startsWith(`${key}|`)))));
        setMessage(`Quitaste ${keys.length === 1 ? '1 fila' : `${keys.length} filas`} de la tabla. Vuelven con «Elegir combinaciones».`);
    }
    const toggleRow = (key: string, checked: boolean) => setSelectedRows(current => { const next = new Set(current); if (checked) next.add(key); else next.delete(key); return next; });
    const selectVisible = (checked: boolean) => setSelectedRows(current => { const next = new Set(current); selectable.forEach(row => { if (checked) next.add(row.key); else next.delete(row.key); }); return next; });
    const goToPage = (next: number) => { setPage(next); tableRegion.current?.scrollTo({ top: 0 }); };
    const setCell = (key: string, value: string) => setQuantities(current => ({ ...current, [key]: value }));

    // ECOMM-203: variantes posibles de una elección, contando solo las tallas de los rangos de cada combinación.
    const possibleCells = (next: CombinationChoice) => gridRows(setup.colors.filter(color => next.colors.includes(color.id)),
        setup.uppers.filter(upper => next.uppers.includes(upper.id)), setup.soles.filter(sole => next.soles.includes(sole.id)))
        .reduce((total, row) => total + sizes.filter(size => sizeApplies(size.name, rangesOfColor.get(row.color.id) ?? [], next.ranges, setup.rangesOf)).length, 0);
    const toSave = (next: CombinationChoice) => savedFromChoice(next, everything, []);
    const confirmChoice = async (next: CombinationChoice) => {
        const value = toSave(next);
        // Sin cambios no hay nada que guardar, por ejemplo cuando ya estaban todas y siguen todas.
        if (!sameSavedChoice(saved, value) && !await persistChoice(value)) return;
        setChoosing(false); setSelectedRows(new Set()); setFilters(NO_FILTERS); setPage(0);
    };
    const chooser = (dialog: boolean) => <CombinationChooser colors={setup.colors} uppers={setup.uppers} soles={setup.soles} ranges={setup.ranges} possibleCells={possibleCells} initial={choice} held={held} restored={excluded.size} saving={savingChoice} changed={next => !sameSavedChoice(saved, toSave(next))}
        dialog={dialog} onCancel={dialog ? () => setChoosing(false) : undefined} onConfirm={next => void confirmChoice(next)} />;
    // Sin filas todavía, la elección ocupa la sección; después se abre en un modal sobre la tabla.
    if (!rows.length) return chooser(false);
    const changeFilters = (next: GridFilters) => { setFilters(next); setPage(0); };
    const hiddenPairs = totals.total - viewTotals.total;
    const rangeOptions = setup.ranges.filter(range => !choice?.ranges.length || choice.ranges.includes(range.id)).map(range => ({ id: range.id, name: range.name, hint: range.sizes }));

    return <section className="space-y-5" data-variant-stock-grid>
        <div className="space-y-1">
            <h3 className="text-base font-semibold">Combinaciones y stock</h3>
            <p className="text-sm text-muted-foreground">Cada fila es una combinación de color, capellada y suela de la ficha; cada columna, una talla. Debajo de cada celda está el stock actual en percha.</p>
            {/* ECOMM-218: sin elegir destino. Los pares entran siempre a recepción; sin stock, con «Crear las que faltan». */}
            <p className="text-sm text-muted-foreground" data-receipt-note>
                {onlyCreate ? 'Tu rol no ingresa pares a Bodega: cada celda con un número crea su variante sin stock.' : <>
                    Escribe cuántos pares ingresan: al guardar se crean las variantes que faltan y los pares entran a recepción con su QR. Se venden cuando los ubicas en su percha.
                    {shelves && !shelves.length && <> Aún no tienes perchas. <Link to="/warehouse/receipts" className="underline">Crea una en Recepción y perchas</Link>.</>}
                </>}
            </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm" data-combination-bar>
            <p>Mostrando <strong>{view.rows.length}</strong> de {allRows.length} combinaciones de color, capellada y suela{filterCount ? ` (${filterCount === 1 ? '1 filtro' : `${filterCount} filtros`})` : ''}.
                {saved && <span className="ml-2 inline-flex items-center gap-1 text-muted-foreground" data-choice-saved>{savingChoice ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}{savingChoice ? 'Guardando la elección…' : 'Elección guardada'}</span>}</p>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setChoosing(true)} aria-haspopup="dialog"><ListChecks className="size-4" aria-hidden="true" />Elegir combinaciones</Button>
                <Button type="button" variant="outline" size="sm" disabled={busy || !missingCells.length} onClick={() => setConfirmCreateAll(true)}>
                    <Layers className="size-4" aria-hidden="true" />{missingCells.length === 1 ? 'Crear la variante que falta' : missingCells.length ? `Crear las ${missingCells.length} variantes que faltan` : 'No faltan variantes'}
                </Button>
            </div>
        </div>
        <VariantGridFilterBar ranges={rangeOptions} colors={setup.colors.filter(color => rows.some(row => row.color.id === color.id))} uppers={setup.uppers.filter(upper => rows.some(row => row.upper.id === upper.id))}
            soles={setup.soles.filter(sole => rows.some(row => row.sole.id === sole.id))} filters={filters} onFilters={changeFilters} pinned={pinned} onPinned={setPinned} hiddenPairs={hiddenPairs} />
        <div className="flex flex-wrap items-center gap-2 text-sm" data-selection-bar>
            <p className="mr-auto text-muted-foreground" aria-live="polite">{selected.length ? `${selected.length === 1 ? '1 fila seleccionada' : `${selected.length} filas seleccionadas`}` : 'Marca filas en la primera columna para quitarlas de la tabla. Las que tienen pares ingresados o en stock llevan un candado y no se quitan.'}</p>
            {selectable.length > 0 && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => selectVisible(visibleSelected < selectable.length)}>
                {visibleSelected < selectable.length ? (paged.pages > 1 ? 'Seleccionar las filas de esta página' : 'Seleccionar las filas visibles') : paged.pages > 1 ? 'Quitar la selección de esta página' : 'Quitar la selección'}
            </Button>}
            <Button type="button" variant="outline" size="sm" disabled={!selectedEmpty.length || busy} onClick={() => void hideSelected()}>
                <EyeOff className="size-4" aria-hidden="true" />Quitar de la tabla ({selectedEmpty.length})
            </Button>
            <Button type="button" variant="destructive" size="sm" disabled={!ids.length || busy} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden="true" />{deleting ? 'Eliminando…' : `Eliminar variantes de filas seleccionadas (${selectedWithVariants.length})`}
            </Button>
        </div>
        <VariantGridTable view={view} rows={paged.items} variants={gridVariants} quantities={quantities} onQuantity={setCell} totals={viewTotals} invalid={invalidCells} applies={applies}
            colorsOf={row => colorsOfRow.get(row.color.id) ?? []} pinned={pinned} busy={busy} missingText="No se fabrica en esta talla" onClearFilters={() => changeFilters(NO_FILTERS)} regionRef={tableRegion}
            selection={{ selected: selectedRows, onToggle: toggleRow, locked: row => rowHeld(row) ? 'Tiene pares ingresados o en stock: no se puede quitar' : undefined, describe: row => { const count = rowVariants(row).length; return count ? `tiene ${count === 1 ? '1 variante creada' : `${count} variantes creadas`}` : 'sin variantes creadas'; } }} />
        <VariantGridPager paged={paged} total={view.rows.length} pageSize={pageSize} onPageSize={setPageSize} onPage={goToPage} />
        <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void save()} disabled={deleting} aria-busy={saving || undefined}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PackagePlus className="size-4" aria-hidden="true" />}
                {saving ? progress || 'Guardando…' : onlyCreate ? 'Crear variantes' : `Guardar ingreso${totals.total ? ` (${totals.total} ${totals.total === 1 ? 'par' : 'pares'})` : ''}`}
            </Button>
            <Button type="button" variant="outline" disabled={busy || !Object.keys(quantities).length} onClick={() => setQuantities({})}>Limpiar cantidades</Button>
            <Link to="/warehouse/receipts" className="text-sm underline">Gestionar stock por percha</Link>
        </div>
        {received && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" data-receipt-next>
            <p className="min-w-0 flex-1 basis-64"><strong>{received.pairs === 1 ? '1 par entró' : `${received.pairs} pares entraron`} a recepción</strong>, en {received.variants === 1 ? '1 variante' : `${received.variants} variantes`}. Quedaron como una orden de ingreso en «Recepción y perchas»: ahí generas sus etiquetas y ubicas las cajas.</p>
            <div className="flex flex-wrap items-center gap-2">
                <Link to="/warehouse/receipts" search={(received.orderId ? { orden: received.orderId } : {}) as never} className="inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-3 font-medium text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><MapPin className="size-4" aria-hidden="true" />Ir a Recepción y perchas</Link>
                <Button type="button" size="sm" variant="ghost" onClick={() => setReceived(null)}>Cerrar aviso</Button>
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

const HELD_TEXT = 'Con pares ingresados o en stock: no se puede quitar.';

/**
 * ECOMM-199: paso previo a la tabla. El almacén decide qué colores, capelladas y suelas maneja. No crea nada: solo define
 * las filas de la tabla. ECOMM-204: cuatro columnas iguales (colores, capelladas, suelas y rangos de talla) con sus
 * opciones en lista; cada rango muestra sus tallas. Dentro del modal usa el título y la descripción del diálogo.
 */
function CombinationChooser({ colors, uppers, soles, ranges, possibleCells, initial, held, restored, saving, changed, onConfirm, onCancel, dialog = false }: {
    colors: Array<GridOption & { colors: Color[] }>;
    uppers: GridOption[];
    soles: GridOption[];
    /** ECOMM-203: rangos de talla del producto. ECOMM-204: con las tallas que incluyen. */
    ranges: Array<GridOption & { sizes?: string }>;
    possibleCells: (choice: CombinationChoice) => number;
    initial: CombinationChoice | null;
    /** ECOMM-220: opciones con pares ingresados o en stock; quedan marcadas. */
    held: ReturnType<typeof heldOptions>;
    /** Filas quitadas de la tabla, que vuelven al elegir otra vez. */
    restored: number;
    saving: boolean;
    changed: (choice: CombinationChoice) => boolean;
    onConfirm: (choice: CombinationChoice) => void;
    onCancel?: () => void;
    dialog?: boolean;
}) {
    const all = allCombinations(colors, uppers, soles, ranges.map(range => range.id));
    // Sin elección previa se parte de todo marcado; una elección sin rangos (todos) los marca todos.
    const [picked, setPicked] = useState<CombinationChoice>(() => {
        if (!initial) return all;
        const axis = (key: keyof CombinationChoice) => all[key].filter(id => initial[key].includes(id) || held[key].has(id));
        return { colors: axis('colors'), uppers: axis('uppers'), soles: axis('soles'), ranges: initial.ranges.length ? axis('ranges') : all.ranges };
    });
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
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={picked[key].every(id => held[key].has(id))} onClick={() => setGroup(key, options.map(option => option.id).filter(id => held[key].has(id)))}>Quitar todos<span className="sr-only"> en {title}</span></Button>
        </div>
        <ul className="max-h-72 flex-1 space-y-0.5 overflow-y-auto p-2">
            {options.map(option => { const locked = held[key].has(option.id); return <li key={option.id}>
                <label title={locked ? HELD_TEXT : undefined} className="flex min-h-9 cursor-pointer items-center has-disabled:cursor-not-allowed gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted has-[:checked]:bg-primary/5">
                    <input type="checkbox" className="size-4 shrink-0" checked={picked[key].includes(option.id)} disabled={locked} aria-describedby={locked ? 'combination-held-hint' : undefined} onChange={event => toggle(key, option.id, event.target.checked)} />
                    {option.colors && <ColorSwatches colors={option.colors} />}
                    <span className="min-w-0"><span className="block">{option.name}</span>{option.sizes && <span className="block text-xs text-muted-foreground">{option.sizes}</span>}</span>
                    {locked && <LockKeyhole className="ml-auto size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
                </label>
            </li>; })}
        </ul>
    </fieldset>;
    const anyHeld = held.colors.size > 0;
    const pending = rows > 0 && changed(picked);
    const title = '¿Qué combinaciones vas a manejar?';
    const description = 'Tu elección se guarda con el producto y la puedes cambiar después. Todavía no se crea ninguna variante: con ella se arma la tabla; ahí indicas los pares que ingresan o creas las variantes sin stock.';
    const status = rows ? `${rows} ${rows === 1 ? 'fila' : 'filas'}: ${cells === 1 ? '1 variante posible' : `${cells} variantes posibles`} con las tallas de los rangos de cada color.`
        : `Marca al menos un color, una capellada y una suela${ranges.length ? ', y un rango de talla' : ''}.`;
    const actions = <>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
        <Button type="button" disabled={!rows} aria-busy={saving || undefined} onClick={() => { if (!saving) onConfirm(picked); }}>{saving && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{saving ? 'Guardando…' : pending ? 'Guardar combinaciones' : 'Continuar con la tabla'}</Button>
    </>;
    const columns = <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4" data-choice-columns>
        {group('colors', 'Colores', colors)}
        {group('uppers', 'Capelladas', uppers)}
        {group('soles', 'Suelas', soles)}
        {group('ranges', 'Rangos de talla', ranges)}
    </div>;
    const statusLine = <div className="space-y-1 text-sm text-muted-foreground">
        <p aria-live="polite">{status}{restored > 0 && ` ${restored === 1 ? 'La fila que quitaste vuelve' : `Las ${restored} filas que quitaste vuelven`} a la tabla al guardar.`}</p>
        {anyHeld && <p id="combination-held-hint" className="flex items-center gap-1.5"><LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />{HELD_TEXT}</p>}
    </div>;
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
            <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {columns}
        <div className="flex flex-wrap items-center gap-3">{actions}{statusLine}</div>
    </section>;
}

/** Resumen bajo la tabla: lo que se ingresa lidera; después las variantes y el detalle por color. */
function GridSummaryView({ summary, sizes, rows, outside }: { summary: ReturnType<typeof gridSummary>; sizes: GridOption[]; rows: GridRow[]; outside: number }) {
    return <section aria-labelledby="variant-summary-title" className="space-y-3" data-variant-summary>
        <h3 id="variant-summary-title" className="text-base font-semibold">Resumen de variantes y combinaciones</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]">
            <div className="rounded-lg border border-primary/40 bg-primary/5 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Pares a ingresar</p>
                <p className="text-4xl font-semibold tabular-nums">{summary.pairsToReceive}</p>
                <p className="text-xs text-muted-foreground">{summary.toCreate ? `Se crearán ${summary.toCreate === 1 ? '1 variante nueva' : `${summary.toCreate} variantes nuevas`}.` : 'Sin variantes nuevas.'}</p>
            </div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Variantes creadas</p><p className="text-2xl font-semibold tabular-nums">{summary.existing} <span className="text-sm font-normal text-muted-foreground">de {summary.combinations}</span></p></div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Combinaciones posibles</p><p className="text-2xl font-semibold tabular-nums">{summary.combinations}</p><p className="text-xs text-muted-foreground">{rows.length} {rows.length === 1 ? 'fila' : 'filas'} · {sizes.length} {sizes.length === 1 ? 'talla' : 'tallas'}, según los rangos de cada color</p></div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Pares ingresados</p><p className="text-2xl font-semibold tabular-nums">{summary.pairsIncoming}</p><p className="text-xs text-muted-foreground">Faltan ubicar en una percha</p></div>
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Pares en percha</p><p className="text-2xl font-semibold tabular-nums">{summary.pairsInStock}</p></div>
        </div>
        <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[20rem] text-sm">
                <caption className="sr-only">Variantes y pares por color</caption>
                <thead className="bg-muted/40 text-left text-xs"><tr>
                    <th scope="col" className="px-2 sm:px-3 py-2">Color</th><th scope="col" className="px-2 sm:px-3 py-2 text-right">Variantes</th>
                    <th scope="col" className="px-2 sm:px-3 py-2 text-right">En percha</th><th scope="col" className="px-2 sm:px-3 py-2 text-right" title="Pares en recepción que faltan ubicar en una percha">Ingresado</th><th scope="col" className="px-2 sm:px-3 py-2 text-right">A ingresar</th>
                </tr></thead>
                <tbody>{summary.byColor.map(item => <tr key={item.color} className="border-t">
                    <th scope="row" className="px-2 sm:px-3 py-1.5 text-left font-normal">{item.color}</th>
                    <td className="px-2 sm:px-3 py-1.5 text-right tabular-nums">{item.existing} de {item.possible}</td>
                    <td className="px-2 sm:px-3 py-1.5 text-right tabular-nums">{item.pairsInStock}</td>
                    <td className="px-2 sm:px-3 py-1.5 text-right tabular-nums">{item.pairsIncoming}</td>
                    <td className="px-2 sm:px-3 py-1.5 text-right font-medium tabular-nums">{item.pairsToReceive}</td>
                </tr>)}</tbody>
            </table>
        </div>
        <p className="text-xs text-muted-foreground">«Ingresado» son los pares que ya entraron a recepción y faltan ubicar en una percha; «A ingresar», los que escribiste en la tabla y todavía no guardas.</p>
        {outside > 0 && <p className="text-xs text-muted-foreground">{outside === 1 ? '1 variante usa' : `${outside} variantes usan`} opciones que ya no están en la ficha; no aparecen en la tabla. Revísalas en el catálogo.</p>}
    </section>;
}
