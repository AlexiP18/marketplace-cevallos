import { api, Button, useQuery } from '@vendure/dashboard';
import { Link, useParams } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Layers, ListChecks, Loader2, PackagePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useActionToast } from '../../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../../shared/dashboard/confirm-dialog';
import { useFootwearVariantOptions } from './create-footwear-variant';
import { StockCell } from './variant-matrix-table';
import {
    createFootwearVariantDocument,
    deleteFootwearVariantsDocument,
    fetchVariants,
    stockSplit,
    stockTitle,
    useShelfLocations,
    type Color,
} from './variant-matrix-model';
import {
    allCombinations,
    cellKey,
    cellOptionIds,
    chosenRows,
    gridRows,
    gridSummary,
    gridTotals,
    MAX_CELL_QUANTITY,
    parseQuantity,
    variantForCell,
    variantPrice,
    type CombinationChoice,
    type GridOption,
    type GridRow,
    type GridVariant,
} from './variant-grid';

const shelvesListQuery = `query FootwearReceiptShelves { warehouseShelves { id code description active } }`;
const receiveMutation = `mutation ReceiveFootwearStock($input: WarehouseStockInput!) { receiveWarehouseStock(input: $input) { variantId onHand } }`;
type Shelf = { id: string; code: string; description: string; active: boolean };
/** Valor del selector de percha para crear variantes sin ingresar pares. */
const ONLY_CREATE = 'only-create';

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
    const { data: variants, isLoading, error, refetch } = useQuery({
        queryKey: ['footwear-variant-matrix', productId],
        queryFn: () => fetchVariants(productId),
    });
    const [quantities, setQuantities] = useState<Record<string, string>>({});
    const [shelfId, setShelfId] = useState('');
    const [saving, setSaving] = useState(false);
    const [progress, setProgress] = useState('');
    const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    // ECOMM-199: antes de la tabla se elige qué combinaciones manejar; `null` mientras no se haya elegido.
    const [choice, setChoice] = useState<CombinationChoice | null>(null);
    const [choosing, setChoosing] = useState(false);
    const [confirmCreateAll, setConfirmCreateAll] = useState(false);
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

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
    const gridVariants: Array<GridVariant & { sku: string; split: ReturnType<typeof stockSplit> }> = (variants ?? []).map(variant => {
        const split = stockSplit(variant.stockLevels, shelfLocations);
        return { id: variant.id, sku: variant.sku, optionIds: variant.options.map(option => option.id), stock: split.sellable, split };
    });
    const rows = chosenRows(allRows, choice, sizes, gridVariants);
    const totals = gridTotals(rows, sizes, quantities);
    const summary = gridSummary(rows, sizes, gridVariants, quantities);
    const inGrid = new Set(allRows.flatMap(row => sizes.map(size => variantForCell(gridVariants, cellOptionIds(row, size))?.id)).filter(Boolean));
    const outside = gridVariants.filter(variant => !inGrid.has(variant.id)).length;
    const shelves = shelvesQuery.data;
    const onlyCreate = shelfId === ONLY_CREATE;
    const shelf = shelves?.find(item => item.id === shelfId);
    const busy = saving || deleting;
    const label = (row: GridRow) => `${row.color.name}, ${row.upper.name}, ${row.sole.name}`;
    const rowVariants = (row: GridRow) => sizes.flatMap(size => { const variant = variantForCell(gridVariants, cellOptionIds(row, size)); return variant ? [variant] : []; });
    const missingCells = rows.flatMap(row => sizes.flatMap(size => variantForCell(gridVariants, cellOptionIds(row, size)) ? [] : [{ row, size }]));
    type Cell = { row: GridRow; size: GridOption };
    const priceOf = (cell: Cell) => variantPrice(product.customFields ?? {}, { range: setup.rangeOf(cell.size.name), upper: cell.row.upper.name, sole: cell.row.sole.name });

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
        await queryClient.invalidateQueries({ queryKey: ['footwear-color-options', productId] });
        await queryClient.invalidateQueries({ queryKey: ['DetailPage', 'product', productId] });
        await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
    }

    /** ECOMM-199: todas las variantes que faltan en las combinaciones elegidas, sin stock. */
    async function createAllMissing() {
        setConfirmCreateAll(false);
        setMessage('');
        setFailure('');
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

    async function save() {
        setMessage('');
        setFailure('');
        if (totals.invalid.length) { setFailure(`Hay ${totals.invalid.length === 1 ? '1 celda' : `${totals.invalid.length} celdas`} con un valor no válido. Usa números enteros de 0 a ${MAX_CELL_QUANTITY}.`); return; }
        const cells = rows.flatMap(row => sizes.flatMap(size => {
            const quantity = parseQuantity(quantities[cellKey(row, size)] ?? '') ?? 0;
            return quantity > 0 ? [{ row, size, quantity, variant: variantForCell(gridVariants, cellOptionIds(row, size)) }] : [];
        }));
        if (!cells.length) { setFailure('Escribe cuántos pares ingresan en al menos una celda.'); return; }
        if (!shelfId) { setFailure('Elige la percha donde ingresan los pares, o «Solo crear variantes».'); return; }
        const toCreate = cells.filter(cell => !cell.variant);
        if (toCreate.some(cell => priceOf(cell) < 0)) { setFailure('Las reglas de precio generan un valor negativo. Corrige los ajustes en la ficha del producto.'); return; }
        setSaving(true);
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
                    await api.mutate(receiveMutation, { input: { variantId, shelfId, quantity: cell.quantity, reason: `Ingreso desde Variantes de ${product.name}`.slice(0, 500) } });
                    received += 1;
                    pairs += cell.quantity;
                    setQuantities(current => { const next = { ...current }; delete next[key]; return next; });
                }
            } else {
                setQuantities({});
            }
            const parts = [created ? `creaste ${created === 1 ? '1 variante' : `${created} variantes`}` : '', pairs ? `ingresaste ${pairs === 1 ? '1 par' : `${pairs} pares`} en ${shelf?.code ?? 'la percha'}` : ''].filter(Boolean);
            setMessage(parts.length ? `Listo: ${parts.join(' y ')}.` : 'Sin cambios.');
        } catch (cause) {
            const detail = cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.';
            const done = [created ? `${created === 1 ? 'se creó 1 variante' : `se crearon ${created} variantes`}` : '', received ? `${received === 1 ? 'entró 1 celda' : `entraron ${received} celdas`}` : ''].filter(Boolean).join(' y ');
            setFailure(`No se completó el ingreso${done ? ` (${done}; esas celdas ya no aparecen con cantidad)` : ''}: ${detail}`);
        } finally {
            setSaving(false);
            setProgress('');
            await refreshAll();
        }
    }

    const ids = rows.filter(row => selectedRows.has(row.key)).flatMap(row => rowVariants(row).map(variant => variant.id));
    async function removeSelected() {
        if (!ids.length) return;
        setDeleting(true);
        setMessage('');
        setFailure('');
        try {
            const response = await api.mutate(deleteFootwearVariantsDocument, { ids });
            const failed = response.deleteProductVariants.filter(result => result.result !== 'DELETED');
            if (failed.length) throw new Error(failed.map(result => result.message).filter(Boolean).join(' ') || 'No se pudieron eliminar las variantes seleccionadas.');
            setConfirmDelete(false);
            setSelectedRows(new Set());
            await refetch();
            await queryClient.invalidateQueries({ queryKey: ['footwear-inventory-matrix'] });
            setMessage('Variantes eliminadas.');
        } catch (deleteError) {
            setFailure(deleteError instanceof Error ? deleteError.message : 'No se pudieron eliminar las variantes.');
        } finally {
            setDeleting(false);
        }
    }
    const toggleRow = (key: string, checked: boolean) => setSelectedRows(current => { const next = new Set(current); if (checked) next.add(key); else next.delete(key); return next; });
    const setCell = (key: string, value: string) => setQuantities(current => ({ ...current, [key]: value }));

    if (choosing || !rows.length) return <CombinationChooser colors={setup.colors} uppers={setup.uppers} soles={setup.soles} sizes={sizes} initial={choice}
        onCancel={rows.length ? () => setChoosing(false) : undefined}
        onConfirm={next => { setChoice(next); setChoosing(false); setSelectedRows(new Set()); }} />;

    return <section className="space-y-5" data-variant-stock-grid>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-end">
            <div className="space-y-1">
                <h3 className="text-base font-semibold">Combinaciones y stock</h3>
                <p className="max-w-prose text-sm text-muted-foreground">Cada fila es una combinación de color, capellada y suela de la ficha; cada columna, una talla. Escribe cuántos pares ingresan: al guardar se crean las variantes que faltan y los pares entran a la percha elegida. Debajo de cada celda está el stock actual en percha.</p>
            </div>
            <label className="block text-sm font-medium">Percha de ingreso
                <select value={shelfId} onChange={event => setShelfId(event.target.value)} disabled={busy} className="mt-1 h-9 w-full rounded-md border bg-background px-3" data-receipt-shelf>
                    <option value="">Elegir percha…</option>
                    {(shelves ?? []).map(item => <option key={item.id} value={item.id}>{item.code}{item.description ? ` · ${item.description}` : ''}</option>)}
                    <option value={ONLY_CREATE}>Solo crear variantes (sin ingresar pares)</option>
                </select>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {shelves === null ? 'Tu rol no consulta perchas: solo puedes crear variantes.'
                        : shelves && !shelves.length ? <>Aún no tienes perchas. <Link to="/warehouse/receipts" className="underline">Crea una en Recepción y perchas</Link>.</>
                        : onlyCreate ? 'Cada celda con un número crea su variante sin stock.' : 'Cada ingreso queda en el kardex como recepción.'}
                </span>
            </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm" data-combination-bar>
            <p>Mostrando <strong>{rows.length}</strong> de {allRows.length} combinaciones de color, capellada y suela.</p>
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setChoosing(true)}><ListChecks className="size-4" aria-hidden="true" />Elegir combinaciones</Button>
                <Button type="button" variant="outline" size="sm" disabled={busy || !missingCells.length} onClick={() => setConfirmCreateAll(true)}>
                    <Layers className="size-4" aria-hidden="true" />{missingCells.length ? `Crear las ${missingCells.length} variantes que faltan` : 'No faltan variantes'}
                </Button>
            </div>
        </div>
        {/* La tabla se desplaza a lo ancho dentro de su marco; la barra de desplazamiento queda visible. */}
        <div role="region" aria-label="Combinaciones por talla" tabIndex={0} className="overflow-x-auto rounded-md border [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-ring">
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <caption className="sr-only">Pares a ingresar por combinación y talla, con subtotales por fila y por talla</caption>
                <thead className="bg-muted/40">
                    <tr className="border-b text-left">
                        <th scope="col" className="w-12 px-2 py-2 text-center font-medium"><span className="sr-only">Seleccionar para eliminar</span><Trash2 className="mx-auto size-4 text-muted-foreground" aria-hidden="true" /></th>
                        <th scope="col" className="min-w-44 px-3 py-2 font-medium">Color</th>
                        <th scope="col" className="min-w-28 px-3 py-2 font-medium">Capellada</th>
                        <th scope="col" className="min-w-24 px-3 py-2 font-medium">Suela</th>
                        {sizes.map(size => <th scope="col" key={size.id} className="min-w-16 px-1 py-2 text-center font-medium tabular-nums">{size.name}</th>)}
                        <th scope="col" className="min-w-20 border-l bg-muted/60 px-3 py-2 text-right font-semibold">Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => {
                        const existingInRow = rowVariants(row).length;
                        return <tr key={row.key} className="border-b last:border-b-0" data-grid-row={row.key}>
                            <td className="px-2 py-2 text-center">{existingInRow > 0 && <input type="checkbox" className="size-4" checked={selectedRows.has(row.key)} onChange={event => toggleRow(row.key, event.target.checked)} disabled={busy} aria-label={`Seleccionar ${label(row)} para eliminar sus variantes`} />}</td>
                            <th scope="row" className="px-3 py-2 text-left font-normal"><span className="flex items-center gap-2"><ColorSwatches colors={colorsOfRow.get(row.color.id) ?? []} />{row.color.name}</span></th>
                            <td className="px-3 py-2">{row.upper.name}</td>
                            <td className="px-3 py-2">{row.sole.name}</td>
                            {sizes.map(size => {
                                const key = cellKey(row, size);
                                const variant = gridVariants.find(item => item.id === variantForCell(gridVariants, cellOptionIds(row, size))?.id);
                                const invalid = totals.invalid.includes(key);
                                return <td key={size.id} className="px-1 py-1.5 text-center align-top">
                                    <input inputMode="numeric" pattern="[0-9]*" value={quantities[key] ?? ''} placeholder="0" disabled={busy}
                                        onChange={event => setCell(key, event.target.value)} aria-invalid={invalid || undefined}
                                        aria-label={`Pares a ingresar: ${label(row)}, talla ${size.name}${variant ? `; hay ${variant.split.sellable} en percha` : '; variante nueva'}`}
                                        className={`h-8 w-14 rounded-md border bg-background px-1 text-center tabular-nums ${invalid ? 'border-destructive' : ''}`} />
                                    <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground" aria-hidden="true" title={variant ? stockTitle(variant.sku, variant.split) : undefined}>
                                        {variant ? <StockCell split={variant.split} /> : 'nueva'}
                                    </span>
                                </td>;
                            })}
                            <td className="border-l bg-muted/30 px-3 py-2 text-right font-semibold tabular-nums">{totals.rows[row.key] || <span className="font-normal text-muted-foreground">0</span>}</td>
                        </tr>;
                    })}
                </tbody>
                <tfoot className="border-t-2 bg-muted/40">
                    <tr>
                        <th scope="row" colSpan={4} className="px-3 py-2 text-left font-semibold">Subtotal por talla</th>
                        {sizes.map(size => <td key={size.id} className="px-1 py-2 text-center font-semibold tabular-nums">{totals.columns[size.id] || <span className="font-normal text-muted-foreground">0</span>}</td>)}
                        <td className="border-l bg-muted/60 px-3 py-2 text-right text-base font-bold tabular-nums" data-grid-total>{totals.total}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
        <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void save()} disabled={deleting} aria-busy={saving || undefined}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PackagePlus className="size-4" aria-hidden="true" />}
                {saving ? progress || 'Guardando…' : onlyCreate ? 'Crear variantes' : `Guardar ingreso${totals.total ? ` (${totals.total} ${totals.total === 1 ? 'par' : 'pares'})` : ''}`}
            </Button>
            <Button type="button" variant="outline" disabled={busy || !Object.keys(quantities).length} onClick={() => setQuantities({})}>Limpiar cantidades</Button>
            <Link to="/warehouse/receipts" className="text-sm underline">Gestionar stock por percha</Link>
            <Button type="button" variant="destructive" className="ml-auto" disabled={!ids.length || busy} onClick={() => setConfirmDelete(true)}>{deleting ? 'Eliminando…' : `Eliminar variantes de filas seleccionadas (${selectedRows.size})`}</Button>
        </div>
        <GridSummaryView summary={summary} sizes={sizes} rows={rows} outside={outside} />
        <ConfirmDialog
            open={confirmCreateAll}
            onOpenChange={setConfirmCreateAll}
            title={missingCells.length === 1 ? 'Crear 1 variante' : `Crear ${missingCells.length} variantes`}
            description={`Se crearán sin stock todas las tallas que faltan en las ${rows.length} combinaciones que muestra la tabla.`}
            confirmLabel="Crear variantes"
            onConfirm={createAllMissing}
        />
        <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            title={ids.length === 1 ? 'Eliminar 1 variante' : `Eliminar ${ids.length} variantes`}
            description={`Eliminarás ${ids.length === 1 ? '1 variante' : `${ids.length} variantes`} de ${selectedRows.size === 1 ? '1 fila' : `${selectedRows.size} filas`}, con todas sus tallas. Esta acción no se puede deshacer.`}
            confirmLabel={deleting ? 'Eliminando…' : 'Eliminar'}
            variant="destructive"
            busy={deleting}
            onConfirm={removeSelected}
        />
    </section>;
}

/**
 * ECOMM-199: paso previo a la tabla. El almacén decide si maneja todas las combinaciones de la ficha o solo algunos
 * colores, capelladas y suelas. No crea nada: solo define las filas de la tabla.
 */
function CombinationChooser({ colors, uppers, soles, sizes, initial, onConfirm, onCancel }: {
    colors: Array<GridOption & { colors: Color[] }>;
    uppers: GridOption[];
    soles: GridOption[];
    sizes: GridOption[];
    initial: CombinationChoice | null;
    onConfirm: (choice: CombinationChoice) => void;
    onCancel?: () => void;
}) {
    const [mode, setMode] = useState<'all' | 'custom' | ''>(initial ? 'custom' : '');
    const [picked, setPicked] = useState<CombinationChoice>(initial ?? { colors: [], uppers: [], soles: [] });
    const choice = mode === 'all' ? allCombinations(colors, uppers, soles) : picked;
    const rows = mode ? choice.colors.length * choice.uppers.length * choice.soles.length : 0;
    const toggle = (key: keyof CombinationChoice, id: string, on: boolean) =>
        setPicked(current => ({ ...current, [key]: on ? [...current[key], id] : current[key].filter(item => item !== id) }));
    const group = (key: keyof CombinationChoice, title: string, options: Array<GridOption & { colors?: Color[] }>) => <fieldset className="space-y-2" data-choice-group={key}>
        <legend className="text-sm font-medium">{title} <span className="font-normal text-muted-foreground">({picked[key].length} de {options.length})</span></legend>
        <div className="flex flex-wrap gap-2">
            {options.map(option => <label key={option.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input type="checkbox" className="size-4" checked={picked[key].includes(option.id)} onChange={event => toggle(key, option.id, event.target.checked)} />
                {option.colors && <ColorSwatches colors={option.colors} />}{option.name}
            </label>)}
        </div>
    </fieldset>;
    const modes = [
        ['all', 'Todas las combinaciones', `${colors.length * uppers.length * soles.length} filas: cada color con cada capellada y cada suela.`],
        ['custom', 'Elegir cuáles', 'Marca los colores, capelladas y suelas que fabricas.'],
    ] as const;
    return <section className="space-y-5" aria-labelledby="combination-chooser-title" data-combination-chooser>
        <div className="space-y-1">
            <h3 id="combination-chooser-title" className="text-base font-semibold">¿Qué combinaciones vas a manejar?</h3>
            <p className="max-w-prose text-sm text-muted-foreground">Todavía no se crea nada. Con tu elección se arma la tabla; ahí indicas los pares que ingresan o creas las variantes sin stock.</p>
        </div>
        <div role="radiogroup" aria-labelledby="combination-chooser-title" className="grid gap-3 sm:grid-cols-2">
            {modes.map(([value, title, hint]) => <label key={value} className="flex cursor-pointer gap-3 rounded-lg border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input type="radio" name="combination-mode" className="mt-0.5 size-4" checked={mode === value} onChange={() => setMode(value)} />
                <span><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
            </label>)}
        </div>
        {mode === 'custom' && <div className="space-y-4">
            {group('colors', 'Colores', colors)}
            {group('uppers', 'Capelladas', uppers)}
            {group('soles', 'Suelas', soles)}
        </div>}
        <div className="flex flex-wrap items-center gap-3">
            <Button type="button" disabled={!rows} onClick={() => onConfirm(choice)}>Continuar con la tabla</Button>
            {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
            <p className="text-sm text-muted-foreground" aria-live="polite">
                {rows ? `${rows} ${rows === 1 ? 'fila' : 'filas'} × ${sizes.length} ${sizes.length === 1 ? 'talla' : 'tallas'} = ${rows * sizes.length} variantes posibles.`
                    : mode === 'custom' ? 'Marca al menos un color, una capellada y una suela.' : 'Elige una opción para continuar.'}
            </p>
        </div>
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
            <div className="rounded-lg border p-4"><p className="text-xs text-muted-foreground">Combinaciones posibles</p><p className="text-2xl font-semibold tabular-nums">{summary.combinations}</p><p className="text-xs text-muted-foreground">{rows.length} {rows.length === 1 ? 'fila' : 'filas'} × {sizes.length} {sizes.length === 1 ? 'talla' : 'tallas'}</p></div>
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
