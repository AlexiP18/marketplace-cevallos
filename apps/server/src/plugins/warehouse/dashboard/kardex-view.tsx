import { Button, Card, CardContent, CardHeader, CardTitle, Tabs, TabsList, TabsTrigger } from '@vendure/dashboard';
import { ArrowRight, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Columns3, Info, Pin } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { MultiSelect } from '../../shared/dashboard/variant-grid-table';
import { KARDEX_AREAS, KARDEX_KINDS, kardexKind, type KardexArea } from '../kardex-movements';
import { kardexReasonLabel } from '../adjustment-reasons';
import {
    displayColumns, KARDEX_COLUMNS, KARDEX_PAGE_SIZES, kardexPage, MAX_PINNED, normalizeColumns, normalizeKardexPageSize, normalizePinned, stickyOffsets,
    type KardexColumn,
} from './kardex-table';
import {
    actorsQuery,
    fieldClass,
    kardexQuery,
    lookupScan,
    messageOf,
    useWarehouseQuery,
    type KardexEntry,
} from './warehouse-queries';

/** ECOMM-202: motivo del movimiento, con el código de motivo de un ajuste delante. */
function kardexReason(row: { reason?: string; reasonCode?: string | null }) {
    return [kardexReasonLabel(row.reasonCode), row.reason].filter(Boolean).join(': ');
}

/** ECOMM-226: pestañas del kardex. «General» muestra también los movimientos internos (traslados y reservas). */
const TABS: Array<{ id: '' | KardexArea; label: string }> = [
    { id: '', label: 'General' },
    { id: 'ENTRADA', label: 'Entradas' },
    { id: 'SALIDA', label: 'Salidas' },
    { id: 'AJUSTE', label: 'Ajustes' },
];
const AREA_LABEL: Record<KardexArea, string> = { ENTRADA: 'Entrada', SALIDA: 'Salida', AJUSTE: 'Ajuste', INTERNO: 'Interno' };
/** El área va escrita: el color solo acompaña. */
const AREA_CLASS: Record<KardexArea, string> = {
    ENTRADA: 'border-emerald-600/40 text-emerald-800 dark:text-emerald-300',
    SALIDA: 'border-sky-600/40 text-sky-800 dark:text-sky-300',
    AJUSTE: 'border-amber-600/40 text-amber-800 dark:text-amber-300',
    INTERNO: 'border-border text-muted-foreground',
};

const STORAGE = { columns: 'warehouse-kardex-columns', pinned: 'warehouse-kardex-pinned', pageSize: 'warehouse-kardex-page-size' };
function useStored<T>(key: string, read: (raw: unknown) => T): [T, (next: T) => void] {
    const [value, setValue] = useState<T>(() => { try { const raw = window.localStorage.getItem(key); return read(raw == null ? undefined : JSON.parse(raw)); } catch { return read(undefined); } });
    return [value, next => { setValue(next); try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* sin almacenamiento: solo esta visita */ } }];
}

/** Ancho medido de las cabeceras fijas, para poner una columna fija junto a otra. */
function useHeaderWidths() {
    const [widths, setWidths] = useState<Partial<Record<KardexColumn, number>>>({});
    const cells = useRef(new Map<KardexColumn, HTMLElement>());
    useEffect(() => {
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setWidths(previous => {
            let next = previous;
            cells.current.forEach((element, key) => { if (next[key] !== element.offsetWidth) next = { ...next, [key]: element.offsetWidth }; });
            return next;
        }));
        cells.current.forEach(element => observer.observe(element));
        return () => observer.disconnect();
    });
    return [widths, (key: KardexColumn) => (element: HTMLElement | null) => { if (element) cells.current.set(key, element); else cells.current.delete(key); }] as const;
}

const dateText = (value: string) => new Date(value).toLocaleString('es-EC');
const pairs = (quantity: number) => `${quantity} ${Math.abs(quantity) === 1 ? 'par' : 'pares'}`;

function AreaBadge({ area }: { area: KardexArea }) {
    return <span className={`inline-flex min-h-6 items-center rounded-full border px-2 text-xs font-medium ${AREA_CLASS[area]}`}>{AREA_LABEL[area]}</span>;
}

/** Celda de cada columna. */
const CELLS: Record<KardexColumn, { align?: 'right'; nowrap?: boolean; render: (row: KardexEntry) => ReactNode }> = {
    sequence: { align: 'right', nowrap: true, render: row => <span className="font-mono tabular-nums">{row.sequence}</span> },
    date: { nowrap: true, render: row => dateText(row.createdAt) },
    kind: { render: row => kardexKind(row.kind).label },
    area: { render: row => <AreaBadge area={row.area as KardexArea} /> },
    // Modelo arriba y SKU abajo, sin partir: la tabla se desplaza a lo ancho en lugar de cortar el código.
    product: { render: row => <><span className="block whitespace-nowrap font-medium">{row.modelCode || '-'}</span><span className="block whitespace-nowrap text-xs text-muted-foreground">{row.sku}</span></> },
    origin: { render: row => <span className="block min-w-36">{row.origin}</span> },
    destination: { render: row => <span className="block min-w-36">{row.destination}</span> },
    quantity: { align: 'right', render: row => <span className={`font-medium tabular-nums ${row.quantity < 0 ? 'text-destructive' : ''}`}>{row.quantity > 0 ? '+' : ''}{row.quantity}</span> },
    onHand: { align: 'right', render: row => <span className="tabular-nums">{row.onHandAfter}</span> },
    allocated: { align: 'right', render: row => <span className="tabular-nums">{row.allocatedAfter}</span> },
    user: { render: row => row.actorName || 'Sistema' },
    reason: { render: row => <span className="block min-w-40 max-w-80 text-muted-foreground">{kardexReason(row) || '—'}</span> },
};

/**
 * ECOMM-226: el kardex por pestañas (General, Entradas, Salidas y Ajustes), con número de movimiento, tipo, área, origen
 * y destino. Se eligen las columnas visibles, hasta dos fijas y las filas por página.
 */
export function KardexView() {
    const [filter, setFilter] = useState({ sku: '', kind: '', area: '' as '' | KardexArea, from: '', to: '', userId: '', skip: 0 });
    const [pageSize, setPageSize] = useStored(STORAGE.pageSize, normalizeKardexPageSize);
    const [visible, setVisible] = useStored(STORAGE.columns, normalizeColumns);
    const [pinnedRaw, setPinned] = useStored<unknown>(STORAGE.pinned, raw => raw);
    const pinned = normalizePinned(pinnedRaw, visible);
    const columns = displayColumns(visible, pinned);
    const [widths, headerRef] = useHeaderWidths();
    const offsets = stickyOffsets(pinned, widths);
    const [scanError, setScanError] = useState('');
    // Señal de columnas ocultas a la derecha: un degradado con flecha mientras quede tabla por ver.
    const frameRef = useRef<HTMLDivElement>(null);
    const [moreRight, setMoreRight] = useState(false);
    const measureFrame = () => { const frame = frameRef.current; setMoreRight(Boolean(frame && frame.scrollLeft + frame.clientWidth < frame.scrollWidth - 2)); };
    useEffect(() => {
        const frame = frameRef.current;
        if (!frame || typeof ResizeObserver === 'undefined') return;
        measureFrame();
        const observer = new ResizeObserver(measureFrame);
        observer.observe(frame);
        if (frame.firstElementChild) observer.observe(frame.firstElementChild);
        return () => observer.disconnect();
    }, []);
    async function scanSku(code: string) {
        setScanError('');
        try { const found = await lookupScan(code); setFilter(current => ({ ...current, sku: found.sku, skip: 0 })); } catch (error) { setScanError(messageOf(error)); }
    }
    const variables = Object.fromEntries(Object.entries({ ...filter, take: pageSize }).filter(([key, value]) => value || key === 'skip' || key === 'take'));
    const { data, error, isFetching } = useWarehouseQuery<{ warehouseKardex: { totalItems: number; areaCounts: Array<{ area: KardexArea; count: number }>; items: KardexEntry[] } }>('warehouse-kardex', kardexQuery, { filter: variables });
    const { data: actors } = useWarehouseQuery<{ warehouseKardexActors: Array<{ id: string; name: string }> }>('warehouse-kardex-actors', actorsQuery);
    const totalItems = data?.warehouseKardex.totalItems || 0;
    const counts = Object.fromEntries((data?.warehouseKardex.areaCounts ?? []).map(item => [item.area, item.count])) as Partial<Record<KardexArea, number>>;
    const allCount = Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0);
    const paged = kardexPage(filter.skip, pageSize, totalItems);
    const goTo = (page: number) => setFilter({ ...filter, skip: Math.max(0, Math.min(paged.pages - 1, page)) * pageSize });
    // Un tipo de otra área no aparece en la pestaña: el filtro se quita al cambiar de pestaña.
    const kinds = KARDEX_KINDS.filter(kind => !filter.area || kind.area === filter.area);
    const columnOptions = KARDEX_COLUMNS.map(column => ({ id: column.key, name: column.label }));
    const pinOptions = KARDEX_COLUMNS.filter(column => column.pinnable && visible.includes(column.key)).map(column => ({ id: column.key, name: column.label }));
    const headClass = (key: KardexColumn) => `p-2 ${CELLS[key].align === 'right' ? 'text-right' : 'text-left'} whitespace-nowrap ${pinned.includes(key) ? 'sticky z-30 bg-muted' : ''} ${pinned[pinned.length - 1] === key ? 'border-r' : ''}`;
    const cellClass = (key: KardexColumn) => `p-2 align-top ${CELLS[key].align === 'right' ? 'text-right' : ''} ${CELLS[key].nowrap ? 'whitespace-nowrap' : ''} ${pinned.includes(key) ? 'sticky z-10 bg-background' : ''} ${pinned[pinned.length - 1] === key ? 'border-r' : ''}`;

    return <div className="mx-auto max-w-7xl space-y-5 p-6"><div><h1 className="text-2xl font-semibold">Kardex de existencias</h1><p className="text-sm text-muted-foreground">Movimientos cronológicos de Vendure, sin edición ni eliminación desde esta bitácora.</p></div>
        <Card><CardHeader><CardTitle>Filtros</CardTitle></CardHeader><CardContent className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm">SKU o código del modelo<input className={fieldClass} value={filter.sku} onChange={event => setFilter({ ...filter, sku: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Tipo de movimiento<select className={fieldClass} value={filter.kind} onChange={event => setFilter({ ...filter, kind: event.target.value, skip: 0 })}><option value="">Todos</option>{kinds.map(kind => <option key={kind.key} value={kind.key}>{kind.label}</option>)}</select></label>
            <label className="text-sm">Desde<input type="date" className={fieldClass} value={filter.from} onChange={event => setFilter({ ...filter, from: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Hasta<input type="date" className={fieldClass} value={filter.to} onChange={event => setFilter({ ...filter, to: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Usuario<select className={fieldClass} value={filter.userId} onChange={event => setFilter({ ...filter, userId: event.target.value, skip: 0 })}><option value="">Todos</option>{actors?.warehouseKardexActors.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}</select></label>
            <div className="min-w-0 sm:col-span-2 lg:col-span-5"><CodeScanner onCode={code => void scanSku(code)} label="Filtrar escaneando una etiqueta" />{scanError && <p role="alert" className="mt-1 text-sm text-destructive">{scanError}</p>}</div>
        </CardContent></Card>
        <KardexKindsGuide />
        {Boolean(error) && <p role="alert" className="text-destructive">No se pudo cargar el kardex. Revisa los filtros y el canal activo.</p>}
        <Card><CardHeader className="gap-3"><CardTitle>Movimientos ({totalItems})</CardTitle>
            <Tabs value={filter.area || 'GENERAL'} onValueChange={value => setFilter({ ...filter, area: value === 'GENERAL' ? '' : value as KardexArea, kind: '', skip: 0 })} data-kardex-tabs>
                <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 p-1 sm:w-auto">
                    {TABS.map(tab => <TabsTrigger key={tab.label} value={tab.id || 'GENERAL'} className="min-h-9 px-3" data-kardex-tab={tab.id || 'GENERAL'}>{tab.label} <span className="tabular-nums">({tab.id ? counts[tab.id] ?? 0 : allCount})</span></TabsTrigger>)}
                </TabsList>
            </Tabs>
            {filter.area && <p className="text-sm text-muted-foreground">{KARDEX_AREAS.find(item => item.area === filter.area)?.description}</p>}
        </CardHeader><CardContent className="space-y-4">
            <div className="grid items-start gap-3 sm:grid-cols-2 lg:max-w-2xl" role="group" aria-label="Columnas de la tabla" data-kardex-columns>
                <MultiSelect label="Columnas" icon={<Columns3 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />} emptyLabel="Todas" options={columnOptions} value={visible} onChange={next => setVisible(normalizeColumns(next.length ? next : undefined))} hint="Si quitas todas, vuelven a verse todas." />
                <MultiSelect label="Columnas fijas" icon={<Pin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />} emptyLabel="Ninguna" max={MAX_PINNED} options={pinOptions} value={pinned} onChange={next => setPinned(normalizePinned(next, visible))} />
            </div>
            {/* ECOMM-104: en el celular, una tarjeta por movimiento; la tabla no cabe. */}
            <ul className="space-y-2 md:hidden">{data?.warehouseKardex.items.map(row => <li key={row.id} className="rounded-md border p-3 text-sm" data-kardex-card>
                <div className="flex items-start justify-between gap-3"><p className="font-medium"><span className="mr-2 font-mono text-muted-foreground tabular-nums">N.º {row.sequence}</span>{kardexKind(row.kind).label}</p><p className={`shrink-0 text-base font-semibold ${row.quantity < 0 ? 'text-destructive' : ''}`}>{pairs(row.quantity)}</p></div>
                <div className="mt-1"><AreaBadge area={row.area as KardexArea} /></div>
                <p className="mt-1 [overflow-wrap:anywhere]">{row.modelCode || '-'} / {row.sku}</p>
                <p className="flex flex-wrap items-center gap-1 text-muted-foreground">{row.origin}<ArrowRight className="size-3.5" aria-label="hacia" />{row.destination}</p>
                <p className="text-muted-foreground">Físico {row.onHandAfter} · Reservado {row.allocatedAfter}</p>
                <p className="text-xs text-muted-foreground">{dateText(row.createdAt)} · {row.actorName || 'Sistema'}{kardexReason(row) ? ` · ${kardexReason(row)}` : ''}</p>
            </li>)}</ul>
            {/* ECOMM-226: la tabla se desplaza a lo ancho dentro de su marco, con la barra a la vista; las columnas fijas no se mueven. */}
            <div className="relative hidden md:block">
            <div ref={frameRef} onScroll={measureFrame} className="max-h-[70vh] overflow-auto rounded-md border [scrollbar-width:auto]" tabIndex={0} role="region" aria-label="Movimientos del kardex; desplaza a lo ancho para ver más columnas" aria-busy={isFetching} data-kardex-table>
                <table className="w-full min-w-[1100px] text-sm">
                    <thead className="sticky top-0 z-20 bg-muted"><tr>{columns.map(key => <th key={key} scope="col" ref={pinned.includes(key) ? headerRef(key) : undefined} className={headClass(key)} style={pinned.includes(key) ? { left: offsets[key] } : undefined}>{KARDEX_COLUMNS.find(column => column.key === key)?.label}</th>)}</tr></thead>
                    <tbody>{data?.warehouseKardex.items.map(row => <tr key={row.id} className="border-t">{columns.map(key => <td key={key} className={cellClass(key)} style={pinned.includes(key) ? { left: offsets[key] } : undefined}>{CELLS[key].render(row)}</td>)}</tr>)}
                        {data && !data.warehouseKardex.items.length && <tr><td colSpan={columns.length} className="p-4 text-muted-foreground">Ningún movimiento coincide con esta pestaña y los filtros.</td></tr>}</tbody>
                </table>
            </div>
            {moreRight && <div aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px z-40 flex w-10 items-center justify-end rounded-r-md bg-gradient-to-l from-background to-transparent pr-1" data-kardex-more><ChevronRight className="size-4 text-muted-foreground" /></div>}
            </div>
            <nav aria-label="Páginas del kardex" className="flex flex-wrap items-center justify-between gap-3 text-sm" data-kardex-pages>
                <label className="flex items-center gap-2">Filas por página
                    <select className="h-9 rounded-md border bg-background px-2" value={pageSize} onChange={event => {
                        // Se queda en la página que contiene la primera fila que se estaba viendo.
                        const next = normalizeKardexPageSize(event.target.value);
                        setPageSize(next);
                        setFilter({ ...filter, skip: Math.floor(filter.skip / next) * next });
                    }}>{KARDEX_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select>
                </label>
                <p className="text-muted-foreground tabular-nums" aria-live="polite">{totalItems ? `Filas ${paged.from} a ${paged.to} de ${totalItems}` : 'Sin filas'}</p>
                <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => goTo(0)} aria-label="Primera página"><ChevronsLeft className="size-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page === 0} onClick={() => goTo(paged.page - 1)}><ChevronLeft className="size-4" aria-hidden="true" />Anterior</Button>
                    <span className="tabular-nums">Página {paged.page + 1} de {paged.pages}</span>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => goTo(paged.page + 1)}>Siguiente<ChevronRight className="size-4" aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="sm" disabled={paged.page >= paged.pages - 1} onClick={() => goTo(paged.pages - 1)} aria-label="Última página"><ChevronsRight className="size-4" aria-hidden="true" /></Button>
                </div>
            </nav>
        </CardContent></Card>
    </div>;
}

/** ECOMM-226: guía de los tipos de movimiento y el área de cada uno. */
function KardexKindsGuide() {
    return <details className="group rounded-md border bg-card" data-kardex-kinds>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Info className="size-4 text-muted-foreground" aria-hidden="true" />Tipos de movimiento y su área
            <ChevronRight className="ml-auto size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
            {KARDEX_AREAS.map(area => <section key={area.area} aria-labelledby={`kardex-area-${area.area}`} className="space-y-2">
                <h3 id={`kardex-area-${area.area}`} className="flex items-center gap-2 text-sm font-semibold"><AreaBadge area={area.area} />{area.label}</h3>
                <p className="text-xs text-muted-foreground">{area.description}</p>
                <dl className="space-y-1.5 text-sm">{KARDEX_KINDS.filter(kind => kind.area === area.area).map(kind => <div key={kind.key}><dt className="font-medium">{kind.label}</dt><dd className="text-xs text-muted-foreground">{kind.description}</dd></div>)}</dl>
            </section>)}
        </div>
    </details>;
}
