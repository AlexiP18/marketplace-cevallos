import { api, Button, Card, CardContent, CardHeader, CardTitle } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Printer, QrCode, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LabelSheetsDialog } from './label-sheets-dialog';
import type { LabelSheet } from './pending-reception';
import { useRefreshPairs } from './use-refresh-pairs';
import {
    canSerialize, EMPTY_SERIALIZATION_FILTER, matchesSerialization, normalizeSerializationPageSize, pruneSelection, SERIALIZATION_PAGE_SIZES, serializationKey,
    serializationPage, serializationShelves, serializedSheets, serializeQuantity, toggleKeys, type SerializationFilter, type SerializationStatus, type SerializedOrder,
} from './serialization-table';
import { fieldClass, messageOf, newRequestKey, serializationQuery, serializeMutation, useWarehouseQuery, type ReceiptResult, type SerializationRow } from './warehouse-queries';

const PAGE_SIZE_KEY = 'warehouse-serialization-page-size';
const pairsText = (count: number) => count === 1 ? '1 par' : `${count} pares`;
const rowsText = (count: number) => count === 1 ? '1 fila' : `${count} filas`;
const ordersText = (count: number) => count === 1 ? '1 orden' : `${count} órdenes`;
const chosenText = (count: number) => count === 1 ? '1 fila elegida' : `${count} filas elegidas`;
const sumPairs = (rows: readonly SerializationRow[]) => rows.reduce((sum, row) => sum + serializeQuantity(row), 0);

function readPageSize() {
    try { const raw = window.localStorage.getItem(PAGE_SIZE_KEY); return normalizeSerializationPageSize(raw == null ? undefined : JSON.parse(raw)); } catch { return normalizeSerializationPageSize(undefined); }
}

/** Casilla con estado intermedio para varias filas. */
function RowsCheckbox({ keys, selected, onToggle, label }: { keys: string[]; selected: ReadonlySet<string>; onToggle: (keys: string[], on: boolean) => void; label: string }) {
    const count = keys.filter(key => selected.has(key)).length;
    const all = keys.length > 0 && count === keys.length;
    return <label className="inline-flex size-6 cursor-pointer items-center justify-center">
        <input type="checkbox" className="size-4 accent-primary" checked={all} disabled={!keys.length} ref={element => { if (element) element.indeterminate = count > 0 && !all; }} onChange={() => onToggle(keys, !all)} />
        <span className="sr-only">{label}</span>
    </label>;
}

/** Abre Etiquetas: directo si es un solo PDF; con varios productos, la lista de hojas. */
function PrintButton({ sheets, onChoose }: { sheets: LabelSheet[]; onChoose: (sheets: LabelSheet[]) => void }) {
    const content = <><Printer className="size-4" aria-hidden="true" />{sheets.length > 1 ? `Imprimir etiquetas (${sheets.length} PDF)` : 'Imprimir etiquetas'}</>;
    return sheets.length === 1
        ? <Button size="sm" render={<Link to="/etiquetas" search={sheets[0].search as never} />}>{content}</Button>
        : <Button type="button" size="sm" aria-haspopup="dialog" onClick={() => onChoose(sheets)}>{content}</Button>;
}

/**
 * ECOMM-200: existencias de perchas sin QR por par (stock anterior a la serialización). «Dar QR» crea los pares sin
 * mover stock; después se imprimen sus etiquetas y se pegan en las cajas de esa percha.
 * ECOMM-243: se eligen varias filas (o todas las del filtro) para darles QR juntas y se imprimen juntas las etiquetas de
 * las órdenes creadas. La tabla tiene filtros, filas por página y páginas.
 */
export function SerializationCard() {
    const refresh = useRefreshPairs();
    const { data } = useWarehouseQuery<{ warehouseSerializationPending: SerializationRow[] }>('warehouse-serialization', serializationQuery);
    const rows = useMemo(() => data?.warehouseSerializationPending ?? [], [data]);
    // Una clave por fila que se conserva si la solicitud falla, para que el reintento no cree pares dos veces.
    const keys = useRef(new Map<string, string>());
    const [filter, setFilter] = useState<SerializationFilter>(EMPTY_SERIALIZATION_FILTER);
    const [page, setPage] = useState(0);
    const [pageSize, setPageSizeState] = useState(readPageSize);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [progress, setProgress] = useState<{ done: number; total: number; key: string } | null>(null);
    const [error, setError] = useState('');
    const [created, setCreated] = useState<SerializedOrder[]>([]);
    const [choosing, setChoosing] = useState<LabelSheet[] | null>(null);
    // La tabla se desplaza a lo ancho en pantallas angostas: un degradado con flecha avisa que hay más columnas.
    const frame = useRef<HTMLDivElement>(null);
    const [moreRight, setMoreRight] = useState(false);
    const measureFrame = () => { const element = frame.current; setMoreRight(Boolean(element) && element!.scrollLeft + element!.clientWidth < element!.scrollWidth - 2); };
    useEffect(() => {
        const element = frame.current;
        measureFrame();
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measureFrame);
        observer.observe(element);
        return () => observer.disconnect();
    });

    // Las filas que ya recibieron QR (o que desaparecen) salen de la selección.
    useEffect(() => { setSelected(current => { const next = pruneSelection(current, rows); return next.size === current.size ? current : next; }); }, [rows]);

    if (!rows.length && !created.length) return null;
    const filtered = rows.filter(row => matchesSerialization(row, filter));
    const paged = serializationPage(filtered, page, pageSize);
    const shelves = serializationShelves(rows);
    const pageKeys = paged.rows.filter(canSerialize).map(serializationKey);
    const filteredKeys = filtered.filter(canSerialize).map(serializationKey);
    const chosen = rows.filter(row => selected.has(serializationKey(row)));
    const hiddenChosen = chosen.filter(row => !matchesSerialization(row, filter)).length;
    const pendingPairs = rows.reduce((sum, row) => sum + Math.max(0, row.pending), 0);
    const filtering = filter.search.trim() !== '' || filter.shelf !== '' || filter.status !== '';
    const sheets = serializedSheets(created);
    const createdPairs = created.reduce((sum, order) => sum + order.pairs, 0);

    function changeFilter(next: Partial<SerializationFilter>) { setFilter(current => ({ ...current, ...next })); setPage(0); }
    function setPageSize(value: string) {
        const next = normalizeSerializationPageSize(value);
        // Se queda en la página que contiene la primera fila que se estaba viendo.
        setPage(Math.floor(paged.page * pageSize / next));
        setPageSizeState(next);
        try { window.localStorage.setItem(PAGE_SIZE_KEY, JSON.stringify(next)); } catch { /* sin almacenamiento: solo esta visita */ }
    }
    const toggle = (list: string[], on: boolean) => setSelected(current => toggleKeys(current, list, on));

    /** Da QR fila por fila. Las que fallan siguen elegidas con su clave, para reintentarlas sin duplicar. */
    async function serialize(list: SerializationRow[]) {
        if (progress || !list.length) return;
        setError(''); setCreated([]);
        const made: SerializedOrder[] = [];
        const failed: string[] = [];
        for (const [index, row] of list.entries()) {
            const key = serializationKey(row);
            setProgress({ done: index, total: list.length, key });
            if (!keys.current.has(key)) keys.current.set(key, newRequestKey());
            try {
                const result = (await api.mutate(serializeMutation, { input: { shelfId: row.shelfId, variantId: row.variantId, quantity: serializeQuantity(row), requestKey: keys.current.get(key) } }) as { serializeWarehouseStock: ReceiptResult }).serializeWarehouseStock;
                keys.current.delete(key);
                if (result.labelBatchId && result.pairs) made.push({ row, labelBatchId: result.labelBatchId, variantId: String(result.variantId), pairs: result.pairs });
            } catch (cause) { failed.push(`${row.shelfCode} · ${row.sku}: ${messageOf(cause)}`); }
        }
        setProgress(null);
        setCreated(made);
        setSelected(current => toggleKeys(current, made.map(order => serializationKey(order.row)), false));
        if (failed.length) setError(`${failed.length === 1 ? 'Una fila no recibió QR' : `${failed.length} filas no recibieron QR`} y siguen elegidas para reintentar. ${failed.join(' ')}`);
        await refresh();
    }

    const linkButton = 'inline-flex min-h-6 items-center font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
    return <Card data-serialization-card><CardHeader><CardTitle>Pares sin QR</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="max-w-[75ch] text-sm text-muted-foreground">{pendingPairs > 0 ? `${pendingPairs} pares en perchas todavía no tienen QR propio. Cuenta la percha, dales QR, imprime sus etiquetas y pégalas en las cajas.` : 'Todos los pares ubicados tienen QR.'} Elige varias filas para darles QR juntas e imprimir sus etiquetas en conjunto. Dar QR no mueve stock.</p>
        {created.length > 0 && <div role="status" className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" data-serialized-notice>
            <p><strong>{createdPairs === 1 ? '1 par con QR registrado' : `${createdPairs} pares con QR registrados`} en {ordersText(created.length)}.</strong> Siguen en sus perchas. Imprime sus etiquetas y pégalas en las cajas{sheets.length > 1 ? `: Etiquetas imprime un producto por PDF, así que salen ${sheets.length} PDF con las órdenes de cada producto` : ''}. También quedan en «Ingresos con QR».</p>
            <div className="flex flex-wrap items-center gap-2"><PrintButton sheets={sheets} onChoose={setChoosing} /><Button type="button" size="sm" variant="ghost" onClick={() => setCreated([])}>Cerrar aviso</Button></div>
        </div>}
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm [overflow-wrap:anywhere]">{error}</p>}
        {rows.length > 0 && <>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" role="search" aria-label="Filtrar pares sin QR" data-serialization-filters>
                <div className="grid min-w-0 gap-1"><label htmlFor="serialization-search" className="text-sm font-medium">Buscar</label>
                    <input id="serialization-search" type="search" className={`${fieldClass} min-w-0`} value={filter.search} placeholder="SKU, producto, color o percha" onChange={event => changeFilter({ search: event.target.value })} />
                </div>
                <div className="grid min-w-0 gap-1"><label htmlFor="serialization-shelf" className="text-sm font-medium">Percha</label>
                    <select id="serialization-shelf" className={`${fieldClass} min-w-0`} value={filter.shelf} onChange={event => changeFilter({ shelf: event.target.value })}>
                        <option value="">Todas las perchas</option>{shelves.map(shelf => <option key={shelf.id} value={shelf.id}>{shelf.code}</option>)}
                    </select>
                </div>
                <div className="grid min-w-0 gap-1"><label htmlFor="serialization-status" className="text-sm font-medium">Estado</label>
                    <select id="serialization-status" className={`${fieldClass} min-w-0`} value={filter.status} onChange={event => changeFilter({ status: event.target.value as SerializationStatus })}>
                        <option value="">Todos</option><option value="sin-qr">Con pares sin QR</option><option value="sobran">Con QR de más</option>
                    </select>
                </div>
                {filtering && <Button type="button" variant="ghost" className="h-9" onClick={() => changeFilter(EMPTY_SERIALIZATION_FILTER)}><X className="size-4" aria-hidden="true" />Limpiar filtros</Button>}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-muted/30 px-3 py-2 text-sm" data-serialization-selection>
                <p className="min-w-0 flex-1 basis-64" aria-live="polite">{chosen.length
                    ? <><strong className="tabular-nums">{chosenText(chosen.length)}</strong>, {pairsText(sumPairs(chosen))}{hiddenChosen > 0 ? ` (${hiddenChosen} fuera del filtro)` : ''}.</>
                    : filteredKeys.length ? 'Elige las filas a las que quieres dar QR.' : 'Ninguna fila del filtro tiene pares sin QR.'}</p>
                {filteredKeys.length > pageKeys.length && filteredKeys.some(key => !selected.has(key)) && <button type="button" className={linkButton} onClick={() => toggle(filteredKeys, true)}>Elegir las {rowsText(filteredKeys.length)} del filtro</button>}
                {chosen.length > 0 && <button type="button" className={linkButton} onClick={() => setSelected(new Set())}>Quitar selección</button>}
                <Button type="button" size="sm" disabled={!chosen.length && !progress} aria-busy={progress && progress.total > 1 ? true : undefined} onClick={() => void serialize(chosen)} data-serialize-selected>
                    <QrCode className="size-4" aria-hidden="true" />{progress && progress.total > 1 ? `Dando QR ${progress.done + 1} de ${progress.total}…` : chosen.length ? `Dar QR a ${rowsText(chosen.length)}` : 'Dar QR a las elegidas'}
                </Button>
            </div>
            <div className="relative">
            <div ref={frame} onScroll={measureFrame} className="overflow-x-auto rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" role="region" aria-label="Pares sin QR por percha; desplaza a lo ancho si no ves todas las columnas" tabIndex={0}>
                <table className="w-full min-w-[720px] text-sm" data-serialization-table>
                    <thead className="bg-muted/50 text-left"><tr>
                        <th scope="col" className="w-10 p-2"><RowsCheckbox keys={pageKeys} selected={selected} onToggle={toggle} label="Elegir todas las filas con Dar QR de esta página" /></th>
                        <th scope="col" className="p-2">Percha</th><th scope="col" className="p-2">Variante</th><th scope="col" className="p-2 text-right">Existencias</th><th scope="col" className="p-2 text-right">Con QR</th><th scope="col" className="p-2 text-right">Sin QR</th><th scope="col" className="p-2">Acción</th>
                    </tr></thead>
                    <tbody>{paged.rows.map(row => {
                        const key = serializationKey(row);
                        const busy = progress?.key === key;
                        const product = row.product?.productName ? `${row.product.productName}${row.product.productCode ? ` (${row.product.productCode})` : ''}` : '';
                        return <tr key={key} className={`border-t ${selected.has(key) ? 'bg-primary/5' : ''}`} data-serialization-row={key}>
                            <td className="p-2 align-top">{canSerialize(row)
                                ? <label className="inline-flex size-6 cursor-pointer items-center justify-center"><input type="checkbox" className="size-4 accent-primary" checked={selected.has(key)} onChange={event => toggle([key], event.target.checked)} /><span className="sr-only">Elegir {row.shelfCode}, {row.sku}</span></label>
                                : <span className="sr-only">Sin Dar QR</span>}</td>
                            <td className="p-2 align-top font-medium">{row.shelfCode}</td>
                            <td className="p-2 align-top"><span className="font-medium [overflow-wrap:anywhere]">{row.sku}</span>{product && <span className="block [overflow-wrap:anywhere]">{product}</span>}<span className="block text-muted-foreground [overflow-wrap:anywhere]">{row.variantName}</span></td>
                            <td className="p-2 text-right align-top tabular-nums">{row.onHand}</td><td className="p-2 text-right align-top tabular-nums">{row.serialized}</td>
                            <td className="p-2 text-right align-top tabular-nums">{row.pending >= 0 ? row.pending : `Sobran ${-row.pending} QR`}</td>
                            <td className="p-2 align-top">{canSerialize(row)
                                ? <Button type="button" size="sm" variant="outline" aria-busy={busy || undefined} onClick={() => void serialize([row])}>{busy ? 'Creando…' : `Dar QR a ${serializeQuantity(row)}`}</Button>
                                : <span className="text-xs text-muted-foreground">Revisa el conteo de la percha.</span>}</td>
                        </tr>;
                    })}
                        {!paged.rows.length && <tr><td colSpan={7} className="p-4 text-muted-foreground">Ninguna fila coincide con los filtros. <button type="button" className={linkButton} onClick={() => changeFilter(EMPTY_SERIALIZATION_FILTER)}>Limpiar filtros</button></td></tr>}</tbody>
                </table>
            </div>
            {moreRight && <div aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px flex w-10 items-center justify-end rounded-r-md bg-gradient-to-l from-background to-transparent pr-1" data-serialization-more><ChevronRight className="size-4 text-muted-foreground" /></div>}
            </div>
            <nav aria-label="Páginas de pares sin QR" className="flex flex-wrap items-center justify-between gap-3 text-sm" data-serialization-pages>
                <div className="flex items-center gap-2"><label htmlFor="serialization-page-size">Filas por página</label>
                    <select id="serialization-page-size" className="h-9 rounded-md border bg-background px-2" value={pageSize} onChange={event => setPageSize(event.target.value)}>{SERIALIZATION_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select>
                </div>
                <p className="text-muted-foreground tabular-nums" aria-live="polite">{filtered.length ? `Filas ${paged.from} a ${paged.to} de ${filtered.length}` : 'Sin filas'}</p>
                <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => setPage(0)} aria-label="Primera página"><ChevronsLeft className="size-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => setPage(paged.page - 1)}><ChevronLeft className="size-4" aria-hidden="true" />Anterior</Button>
                    <span className="tabular-nums">Página {paged.page + 1} de {paged.pages}</span>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => setPage(paged.page + 1)}>Siguiente<ChevronRight className="size-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => setPage(paged.pages - 1)} aria-label="Última página"><ChevronsRight className="size-4" aria-hidden="true" /></Button>
                </div>
            </nav>
        </>}
        {choosing && <LabelSheetsDialog sheets={choosing} onClose={() => setChoosing(null)} />}
    </CardContent></Card>;
}
