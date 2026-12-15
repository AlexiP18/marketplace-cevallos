import { Button, Popover, PopoverContent, PopoverTrigger } from '@vendure/dashboard';
import { ChevronDown, ChevronLeft, ChevronRight, Filter, Footprints, Layers, LockKeyhole, PackageX, Palette, Pin, Ruler, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import {
    activeFilters, cellKey, cellOptionIds, MAX_PINNED, NO_FILTERS, normalizePageSize, normalizePinned, PAGE_SIZES, PINNABLE_COLUMNS, pinnedOffsets, stockTitle, variantForCell,
    type CellApplies, type filterGrid, type GridFilters, type GridOption, type GridRow, type GridTotals, type GridVariant, type pageOf, type PinnedColumn, type StockSplit,
} from '../variant-grid';

/**
 * ECOMM-216: tabla de combinaciones por talla con sus filtros y sus páginas. La comparten «Gestionar variantes» (Catálogo),
 * que además crea y elimina variantes, e «Ingreso del taller» (Bodega), que solo muestra las que existen. Quien la usa
 * guarda las cantidades y decide qué hacer con ellas.
 */
export type GridColor = { nombre: string; codigo: string };
export type StockedVariant = GridVariant & { sku: string; split: StockSplit };

export function StockCell({ split }: { split: StockSplit }) {
    return (
        <span className="inline-flex flex-col items-center leading-tight">
            <span>{split.sellable}</span>
            {split.unlocated > 0 && <span className="whitespace-nowrap text-[10px] font-medium text-amber-700 dark:text-amber-400">+{split.unlocated} sin ubicar</span>}
        </span>
    );
}

/**
 * ECOMM-203: columnas que quedan fijas al desplazar la tabla a lo ancho; se recuerdan en este navegador. ECOMM-204: hasta
 * dos, con «Color» por defecto; «Subtotal» queda siempre fija a la derecha.
 */
const PINNED_KEY = 'footwear-variant-grid-pinned';
const PINNED_LABELS: Record<PinnedColumn, string> = { color: 'Color', upper: 'Capellada', sole: 'Suela' };
export function usePinnedColumns() {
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
export function usePageSize() {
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
/** En un teléfono solo queda fija la primera columna elegida: con el subtotal y otra más no quedaba espacio para escribir. */
const freeOnPhone = 'max-sm:right-auto';
const headCell = 'sticky top-0 bg-muted shadow-[inset_0_-1px_0_var(--border)]';
const footCell = 'sticky bottom-0 bg-muted shadow-[inset_0_2px_0_var(--border)]';
const triggerClass = 'mt-1 flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/** ECOMM-206: `colors` muestra la muestra del color junto a su nombre. */
export type SelectOption = { id: string; name: string; hint?: string; colors?: GridColor[] };

/**
 * ECOMM-204: lista desplegable de opción múltiple para los filtros y las columnas fijas. Sin nada marcado muestra
 * `emptyLabel`. Con `max`, las opciones sin marcar se desactivan al llegar al límite.
 */
export function MultiSelect({ label, icon, options, value, onChange, emptyLabel, max, hint }: {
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

export function ColorSwatches({ colors }: { colors: GridColor[] }) {
    if (!colors.length) return null;
    return <span className="inline-flex shrink-0 overflow-hidden rounded-full border" aria-hidden="true">
        {colors.map((color, index) => <span key={index} className="size-3.5" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(color.codigo) ? color.codigo : 'transparent' }} />)}
    </span>;
}

/** ECOMM-220: cada filtro lleva el icono de su característica, los mismos de la ficha en la tienda. */
const filterIcon = 'size-3.5 shrink-0 text-muted-foreground';

/** Filtros de la tabla y columnas fijas. `hiddenPairs`: pares escritos en celdas que los filtros ocultan. */
export function VariantGridFilterBar({ ranges, colors, uppers, soles, filters, onFilters, pinned, onPinned, hiddenPairs }: {
    ranges: SelectOption[];
    colors: Array<GridOption & { colors: GridColor[] }>;
    uppers: GridOption[];
    soles: GridOption[];
    filters: GridFilters;
    onFilters: (next: GridFilters) => void;
    pinned: PinnedColumn[];
    onPinned: (next: string[]) => void;
    hiddenPairs: number;
}) {
    const filterCount = activeFilters(filters);
    const setFilter = <K extends keyof GridFilters>(key: K, value: GridFilters[K]) => onFilters({ ...filters, [key]: value });
    return <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto_minmax(0,12rem)] lg:items-end" data-grid-filters>
            <p className="flex items-center gap-2 text-sm font-medium sm:col-span-2 lg:col-span-6"><Filter className="size-4 text-muted-foreground" aria-hidden="true" />Filtrar la tabla</p>
            {ranges.length > 1 && <MultiSelect label="Rango de talla" icon={<Ruler className={filterIcon} aria-hidden="true" />} emptyLabel="Todos" value={filters.ranges} onChange={value => setFilter('ranges', value)} options={ranges} />}
            <MultiSelect label="Color" icon={<Palette className={filterIcon} aria-hidden="true" />} emptyLabel="Todos" value={filters.colors} onChange={value => setFilter('colors', value)}
                options={colors.map(color => ({ id: color.id, name: color.name, colors: color.colors }))} />
            <MultiSelect label="Capellada" icon={<Layers className={filterIcon} aria-hidden="true" />} emptyLabel="Todas" value={filters.uppers} onChange={value => setFilter('uppers', value)}
                options={uppers} />
            <MultiSelect label="Suela" icon={<Footprints className={filterIcon} aria-hidden="true" />} emptyLabel="Todas" value={filters.soles} onChange={value => setFilter('soles', value)}
                options={soles} />
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5" title="Muestra solo las tallas con 0 pares en percha">
                <input type="checkbox" className="size-4" checked={filters.withoutStock} onChange={event => setFilter('withoutStock', event.target.checked)} aria-describedby="without-stock-hint" />
                <PackageX className={filterIcon} aria-hidden="true" />
                Sin existencias
                <span id="without-stock-hint" className="sr-only">Deja las filas y las tallas con 0 pares en percha.</span>
            </label>
            <MultiSelect label="Columna fija" icon={<Pin className={filterIcon} aria-hidden="true" />} emptyLabel="Ninguna" max={MAX_PINNED}
                value={pinned} onChange={onPinned} options={PINNABLE_COLUMNS.map(column => ({ id: column, name: PINNED_LABELS[column] }))}
                hint={`Hasta ${MAX_PINNED} columnas quedan visibles al desplazar la tabla a lo ancho. «Subtotal» siempre queda fija.`} />
            {filterCount > 0 && <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
                <Button type="button" variant="ghost" size="sm" onClick={() => onFilters(NO_FILTERS)}><X className="size-4" aria-hidden="true" />Quitar filtros</Button>
                {hiddenPairs > 0 && <p className="text-xs text-muted-foreground">{hiddenPairs === 1 ? 'Hay 1 par escrito' : `Hay ${hiddenPairs} pares escritos`} en celdas que los filtros ocultan; también se guardan.</p>}
            </div>}
        </div>;
}

export function VariantGridTable({ view, rows, variants, quantities, onQuantity, totals, invalid, applies, colorsOf, pinned, busy, missingText, onClearFilters, regionRef, selection }: {
    view: ReturnType<typeof filterGrid>;
    /** Filas de la página. */
    rows: GridRow[];
    variants: readonly StockedVariant[];
    quantities: Record<string, string>;
    onQuantity: (key: string, value: string) => void;
    /** Subtotales de lo que dejan ver los filtros. */
    totals: GridTotals;
    invalid: ReadonlySet<string>;
    applies: CellApplies;
    colorsOf: (row: GridRow) => GridColor[];
    pinned: PinnedColumn[];
    busy: boolean;
    /** Por qué una celda no admite pares. */
    missingText: string;
    onClearFilters: () => void;
    regionRef?: Ref<HTMLDivElement>;
    /** Casillas para quitar filas o eliminar sus variantes; sin ellas, la tabla solo recibe cantidades. */
    selection?: { selected: ReadonlySet<string>; onToggle: (key: string, checked: boolean) => void; describe: (row: GridRow) => string;
        /** ECOMM-220: por qué una fila no se puede quitar; su casilla pasa a ser un candado. */ locked?: (row: GridRow) => string | undefined };
}) {
    const [widths, headerRef] = useColumnWidths();
    const offsets = pinnedOffsets(pinned, widths);
    const pinClass = (column: PinnedColumn, header = false) => pinned.includes(column) ? `${pinnedCell(header)} ${pinned.indexOf(column) > 0 ? 'max-sm:left-auto!' : ''}` : '';
    const pinStyle = (column: PinnedColumn) => pinned.includes(column) ? { left: offsets[column] ?? 0 } : undefined;
    // El rótulo del pie va en la primera columna fija, para que siga a la vista al desplazar la tabla.
    const footerLabelColumn = PINNABLE_COLUMNS.find(column => pinned.includes(column)) ?? 'color';
    const label = (row: GridRow) => [row.color.name, row.upper.name, row.sole.name].filter(name => name && name !== '—').join(', ');
    return <>
        {/* La tabla se desplaza a lo ancho y, desde ECOMM-206, también a lo alto dentro de su marco, con el encabezado y
            el subtotal fijos; las barras de desplazamiento quedan visibles. */}
        <div role="region" aria-label="Combinaciones por talla" tabIndex={0} className="max-h-[min(70vh,44rem)] overflow-auto rounded-md border [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-ring" data-grid-scroll ref={regionRef}>
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <caption className="sr-only">Pares a ingresar por combinación y talla, con subtotales por fila y por talla</caption>
                <thead>
                    <tr className="text-left">
                        {selection && <th scope="col" className={`z-20 w-12 px-2 py-2 text-center font-medium ${headCell}`}><span className="sr-only">Seleccionar filas para quitar o eliminar</span><Trash2 className="mx-auto size-4 text-muted-foreground" aria-hidden="true" /></th>}
                        <th scope="col" ref={headerRef('color')} style={pinStyle('color')} className={`min-w-32 px-3 sm:min-w-44 py-2 font-medium ${headCell} ${pinned.includes('color') ? '' : 'z-20'} ${pinClass('color', true)}`}>Color</th>
                        <th scope="col" ref={headerRef('upper')} style={pinStyle('upper')} className={`min-w-28 px-3 py-2 font-medium ${headCell} ${pinned.includes('upper') ? '' : 'z-20'} ${pinClass('upper', true)}`}>Capellada</th>
                        <th scope="col" ref={headerRef('sole')} style={pinStyle('sole')} className={`min-w-24 px-3 py-2 font-medium ${headCell} ${pinned.includes('sole') ? '' : 'z-20'} ${pinClass('sole', true)}`}>Suela</th>
                        {view.sizes.map(size => <th scope="col" key={size.id} className={`z-20 min-w-16 px-1 py-2 text-center font-medium tabular-nums ${headCell}`}>{size.name}</th>)}
                        <th scope="col" className={`min-w-20 px-3 py-2 text-right font-semibold ${headCell} ${subtotalCell(true)} ${freeOnPhone}`}>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    {!view.rows.length && <tr><td colSpan={(selection ? 5 : 4) + view.sizes.length} className="px-3 py-8 text-center text-sm text-muted-foreground">
                        Ninguna combinación coincide con los filtros. <Button type="button" variant="link" className="h-auto p-0" onClick={onClearFilters}>Quitar filtros</Button>
                    </td></tr>}
                    {rows.map(row => <tr key={row.key} className="border-b last:border-b-0" data-grid-row={row.key}>
                            {selection && <td className="px-2 py-1 text-center">
                                {selection.locked?.(row) ? <span className="inline-flex size-6 items-center justify-center text-muted-foreground" title={selection.locked(row)} data-row-locked>
                                    <LockKeyhole className="size-4" aria-hidden="true" /><span className="sr-only">{label(row)}: {selection.locked(row)}</span>
                                </span> : <label className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md hover:bg-muted">
                                    <input type="checkbox" className="size-4" checked={selection.selected.has(row.key)} onChange={event => selection.onToggle(row.key, event.target.checked)} disabled={busy}
                                        aria-label={`Seleccionar ${label(row)}: ${selection.describe(row)}`} />
                                </label>}
                            </td>}
                            <th scope="row" style={pinStyle('color')} className={`px-3 py-2 text-left font-normal ${pinClass('color')}`}><span className="flex items-center gap-2"><ColorSwatches colors={colorsOf(row)} />{row.color.name}</span></th>
                            <td style={pinStyle('upper')} className={`px-3 py-2 ${pinClass('upper')}`}>{row.upper.name}</td>
                            <td style={pinStyle('sole')} className={`px-3 py-2 ${pinClass('sole')}`}>{row.sole.name}</td>
                            {view.sizes.map(size => {
                                const key = cellKey(row, size);
                                if (!applies(row, size)) return <td key={size.id} className="px-1 py-1.5 text-center align-middle text-muted-foreground" title={missingText}>
                                    <span aria-hidden="true">—</span><span className="sr-only">{label(row)}, talla {size.name}: {missingText.toLocaleLowerCase('es')}</span>
                                </td>;
                                const variant = variantForCell(variants, cellOptionIds(row, size));
                                // ECOMM-204: con «Sin existencias», la talla con pares en percha queda vacía en esta fila.
                                if (view.withStock(row, size)) return <td key={size.id} className="px-1 py-1.5 text-center align-middle text-muted-foreground" title="Tiene pares en percha; quita «Sin existencias» para verla">
                                    <span aria-hidden="true">·</span><span className="sr-only">{label(row)}, talla {size.name}: tiene {variant?.split.sellable ?? 0} en percha</span>
                                </td>;
                                const wrong = invalid.has(key);
                                return <td key={size.id} className="px-1 py-1.5 text-center align-top">
                                    <input inputMode="numeric" pattern="[0-9]*" value={quantities[key] ?? ''} placeholder="0" disabled={busy}
                                        onChange={event => onQuantity(key, event.target.value)} data-grid-cell={variant?.id} aria-invalid={wrong || undefined}
                                        aria-label={`Pares a ingresar: ${label(row)}, talla ${size.name}${variant ? `; hay ${variant.split.sellable} en percha` : '; variante nueva'}`}
                                        className={`h-8 w-14 rounded-md border bg-background px-1 text-center tabular-nums ${wrong ? 'border-destructive' : ''}`} />
                                    {/* ECOMM-206: una talla sin variante no lleva texto debajo, para que la fila sea más baja. */}
                                    {variant && <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground" aria-hidden="true" title={stockTitle(variant.sku, variant.split)}>
                                        <StockCell split={variant.split} />
                                    </span>}
                                </td>;
                            })}
                            <td className={`px-3 py-2 text-right font-semibold tabular-nums ${subtotalCell()} ${freeOnPhone}`}>{totals.rows[row.key] || <span className="font-normal text-muted-foreground">0</span>}</td>
                        </tr>)}
                </tbody>
                <tfoot>
                    <tr data-grid-subtotals>
                        {selection && <td className={`z-20 px-2 py-2 ${footCell}`} />}
                        {PINNABLE_COLUMNS.map(column => column === footerLabelColumn
                            ? <th scope="row" key={column} style={pinStyle(column)} className={`px-3 py-2 text-left font-semibold ${footCell} ${pinned.includes(column) ? '' : 'z-20'} ${pinClass(column, true)}`}>Subtotal por talla</th>
                            : <td key={column} style={pinStyle(column)} className={`px-3 py-2 ${footCell} ${pinned.includes(column) ? '' : 'z-20'} ${pinClass(column, true)}`} />)}
                        {view.sizes.map(size => <td key={size.id} className={`z-20 px-1 py-2 text-center font-semibold tabular-nums ${footCell}`}>{totals.columns[size.id] || <span className="font-normal text-muted-foreground">0</span>}</td>)}
                        <td className={`px-3 py-2 text-right text-base font-bold tabular-nums ${footCell} ${subtotalCell(true)} ${freeOnPhone}`} data-grid-total>{totals.total}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </>;
}

export function VariantGridPager({ paged, total, pageSize, onPageSize, onPage }: { paged: ReturnType<typeof pageOf>; total: number; pageSize: number; onPageSize: (size: number) => void; onPage: (page: number) => void }) {
    return <nav aria-label="Páginas de la tabla de combinaciones" className="flex flex-wrap items-center justify-between gap-3 text-sm" data-grid-pages>
            <label className="flex items-center gap-2">Filas por página
                <select className="h-9 rounded-md border bg-background px-2" value={pageSize} onChange={event => {
                    // Se queda en la página que contiene la primera fila que se estaba viendo.
                    const next = Number(event.target.value);
                    onPage(next ? Math.floor(Math.max(0, paged.from - 1) / next) : 0);
                    onPageSize(next);
                }}>{PAGE_SIZES.map(size => <option key={size} value={size}>{size || 'Todas'}</option>)}</select>
            </label>
            <p className="text-muted-foreground tabular-nums" aria-live="polite">{total ? `Filas ${paged.from} a ${paged.to} de ${total}${paged.pages > 1 ? '. El subtotal suma todas las páginas.' : ''}` : 'Sin filas'}</p>
            {paged.pages > 1 && <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => onPage(paged.page - 1)}><ChevronLeft className="size-4" aria-hidden="true" />Anterior</Button>
                <span className="tabular-nums">Página {paged.page + 1} de {paged.pages}</span>
                <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => onPage(paged.page + 1)}>Siguiente<ChevronRight className="size-4" aria-hidden="true" /></Button>
            </div>}
        </nav>;
}
