import { Button, Card, CardContent, CardHeader, CardTitle, useChannel } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { RotateCcw } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { layoutSummary, levelColumns, positionText } from '../shelf-layout';
import { STATE_TEXT, stateTone } from './control-queries';
import { fieldClass, pairsQuery, shelfMapQuery, useWarehouseQuery, type PairListItem, type Shelf, type ShelfCell } from './warehouse-queries';

type Filters = { shelfId: string; level: string; column: string; state: string; search: string };
const NO_FILTERS: Filters = { shelfId: '', level: '', column: '', state: '', search: '' };
const PAGE = 50;
const STATES = ['EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'CUARENTENA', 'DANADO', 'IMPAR', 'DESPACHADO', 'PERDIDO', 'ANULADO'];

/**
 * ECOMM-205: mapa de perchas y tabla de cajas. El mapa dibuja cada percha con sus niveles (el de arriba primero) y
 * columnas, y cuántas cajas con QR hay en cada posición. Pulsar una posición filtra la tabla de abajo.
 */
export function ShelfMapPage() {
    const { activeChannel } = useChannel();
    const { data, error } = useWarehouseQuery<{ warehouseShelfMap: { shelves: Shelf[]; cells: ShelfCell[] } }>('warehouse-shelf-map', shelfMapQuery);
    const shelves = data?.warehouseShelfMap.shelves ?? [];
    const cells = data?.warehouseShelfMap.cells ?? [];
    const [filters, setFilters] = useState<Filters>(NO_FILTERS);
    const [page, setPage] = useState(0);
    const table = useRef<HTMLElement>(null);
    const totalPairs = cells.reduce((sum, cell) => sum + cell.pairs, 0);
    const relocation = cells.reduce((sum, cell) => sum + cell.relocation, 0);

    function update(next: Partial<Filters>) { setFilters(current => ({ ...current, ...next })); setPage(0); }
    function pick(shelf: Shelf, level: number | null, column: number | null) {
        update({ shelfId: shelf.id, level: level == null ? '0' : String(level), column: column == null ? '' : String(column), state: '', search: '' });
        window.setTimeout(() => table.current?.scrollIntoView({ block: 'start' }), 0);
    }
    const selected = (shelf: Shelf, level: number | null, column: number | null) => filters.shelfId === shelf.id && filters.level === (level == null ? '0' : String(level)) && filters.column === (column == null ? '' : String(column));

    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div className="space-y-1"><h1 className="text-3xl font-semibold">Mapa de perchas</h1>
            <p className="max-w-[65ch] text-sm text-muted-foreground">Canal: {activeChannel?.code || 'Selecciona tu almacén'}. Cada casilla es un nivel o una columna de una percha y muestra cuántas cajas con QR hay ahí (en percha o alistadas). Pulsa una casilla para ver sus cajas.</p></div>
        {error && <p role="alert" className="text-destructive">No se pudo cargar el mapa. Selecciona el canal de tu almacén.</p>}
        {data && !shelves.length && <Card><CardContent className="space-y-2 py-10 text-center">
            <p className="text-lg font-medium">Este almacén aún no tiene perchas.</p>
            <p className="mx-auto max-w-[55ch] text-sm text-muted-foreground">Crea la primera en «Recepción y perchas» con sus niveles y columnas. Después ubica cada caja escaneando la percha y su QR, y aquí verás dónde está cada una.</p>
            <Link to="/warehouse/receipts" className="inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-medium underline-offset-4 hover:underline">Ir a Recepción y perchas</Link>
        </CardContent></Card>}
        {!!shelves.length && <p className="text-sm" data-map-summary><strong>{totalPairs === 1 ? '1 caja' : `${totalPairs} cajas`}</strong> con QR en {shelves.length === 1 ? '1 percha' : `${shelves.length} perchas`}{relocation ? ` · ${relocation === 1 ? '1 por reubicar' : `${relocation} por reubicar`}` : ''}.</p>}
        <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3" data-shelf-map>
            {shelves.map(shelf => <ShelfDiagram key={shelf.id} shelf={shelf} cells={cells.filter(cell => cell.shelfId === shelf.id)} onPick={pick} selected={selected} />)}
        </div>
        {!!shelves.length && <PairTable anchor={table} shelves={shelves} filters={filters} page={page} onFilters={update} onPage={setPage} />}
    </div>;
}

function ShelfDiagram({ shelf, cells, onPick, selected }: { shelf: Shelf; cells: ShelfCell[]; onPick: (shelf: Shelf, level: number | null, column: number | null) => void; selected: (shelf: Shelf, level: number | null, column: number | null) => boolean }) {
    const count = (level: number | null, column: number | null) => cells.filter(cell => cell.level === level && (column == null || cell.column === column)).reduce((sum, cell) => sum + cell.pairs, 0);
    const pending = (level: number | null, column: number | null) => cells.filter(cell => cell.level === level && (column == null || cell.column === column)).reduce((sum, cell) => sum + cell.relocation, 0);
    const unplaced = count(null, null);
    const levels = Array.from({ length: shelf.levels }, (_, index) => shelf.levels - index);
    const total = cells.reduce((sum, cell) => sum + cell.pairs, 0);
    const wide = Math.max(0, ...shelf.columnsPerLevel) > 8;
    const cell = (level: number | null, column: number | null, label: string) => {
        const pairs = count(level, column);
        const relocation = pending(level, column);
        const where = level == null ? 'sin posición' : positionText({ level, column });
        return <button type="button" key={`${level}-${column}`} aria-pressed={selected(shelf, level, column)} onClick={() => onPick(shelf, level, column)}
            aria-label={`${shelf.code}, ${where}: ${pairs === 1 ? '1 caja' : `${pairs} cajas`}${relocation ? `, ${relocation} por reubicar` : ''}`}
            className={`flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1 text-sm tabular-nums transition-colors duration-150 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none aria-pressed:border-primary aria-pressed:bg-primary/10 ${pairs ? 'bg-muted/60 font-semibold' : 'text-muted-foreground'}`}>
            <span className="text-[10px] font-normal leading-none text-muted-foreground">{label}</span>
            <span className="leading-none">{pairs}</span>
            {relocation > 0 && <RotateCcw className="size-3 text-amber-700 dark:text-amber-400" aria-hidden="true" />}
        </button>;
    };
    return <Card className="flex flex-col" data-shelf-card={shelf.code}><CardHeader className="pb-2"><CardTitle className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-xl">{shelf.code}</span><span className="text-sm font-normal text-muted-foreground">{total === 1 ? '1 caja' : `${total} cajas`}{shelf.active ? '' : ' · inactiva'}</span></CardTitle>
        <p className="text-xs text-muted-foreground">{shelf.description ? `${shelf.description} · ` : ''}{layoutSummary(shelf)}</p></CardHeader>
        <CardContent className="flex flex-1 flex-col gap-2">
            <div className={`space-y-1.5 ${wide ? 'overflow-x-auto pb-2 [scrollbar-width:thin]' : ''}`} role="group" aria-label={`Posiciones de ${shelf.code}`}>
                {levels.map(level => {
                    const columns = levelColumns(shelf, level);
                    return <div key={level} className="flex items-stretch gap-1.5">
                        <span className="flex w-8 shrink-0 items-center text-xs font-medium text-muted-foreground">N{level}</span>
                        {columns ? Array.from({ length: columns }, (_, index) => cell(level, index + 1, `C${index + 1}`)) : cell(level, null, 'Nivel')}
                    </div>;
                })}
            </div>
            {wide && <p className="text-xs text-muted-foreground">Desliza a los lados para ver todas las columnas.</p>}
            {unplaced > 0 && <Button type="button" size="sm" variant="outline" className="mt-auto self-start" aria-pressed={selected(shelf, null, null)} onClick={() => onPick(shelf, null, null)}>Sin posición: {unplaced}</Button>}
        </CardContent></Card>;
}

const PairTable = ({ anchor, shelves, filters, page, onFilters, onPage }: { anchor: RefObject<HTMLElement | null>; shelves: Shelf[]; filters: Filters; page: number; onFilters: (next: Partial<Filters>) => void; onPage: (page: number) => void }) => {
    const variables = {
        filter: {
            shelfId: filters.shelfId || null, level: filters.level === '' ? null : Number(filters.level), column: filters.column ? Number(filters.column) : null,
            state: filters.state || null, search: filters.search.trim() || null, skip: page * PAGE, take: PAGE,
        },
    };
    const { data, error, isFetching } = useWarehouseQuery<{ warehousePairs: { totalItems: number; items: PairListItem[] } }>('warehouse-pairs', pairsQuery, variables);
    const shelf = shelves.find(item => item.id === filters.shelfId);
    const levelValue = Number(filters.level);
    const columns = shelf && levelValue > 0 ? levelColumns(shelf, levelValue) : 0;
    const total = data?.warehousePairs.totalItems ?? 0;
    const items = data?.warehousePairs.items ?? [];
    const active = Object.values(filters).some(Boolean);
    return <section ref={anchor} aria-labelledby="pair-table-title" className="scroll-mt-4 space-y-3" data-pair-table>
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="pair-table-title" className="text-xl font-semibold">Cajas con QR</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">{isFetching ? 'Cargando…' : total ? `${page * PAGE + 1}–${page * PAGE + items.length} de ${total}` : 'Sin cajas con estos filtros'}</p></div>
        <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.5fr)_auto]">
            <label className="text-sm">Percha<select className={fieldClass} value={filters.shelfId} onChange={event => onFilters({ shelfId: event.target.value, level: filters.level === '0' ? '0' : '', column: '' })}><option value="">Todas</option>{shelves.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
            <label className="text-sm">Nivel<select className={fieldClass} value={filters.level} onChange={event => onFilters({ level: event.target.value, column: '' })}><option value="">Todos</option><option value="0">Sin posición</option>{shelf && Array.from({ length: shelf.levels }, (_, index) => index + 1).map(value => <option key={value} value={value}>Nivel {value}</option>)}</select></label>
            <label className="text-sm">Columna<select className={fieldClass} value={filters.column} onChange={event => onFilters({ column: event.target.value })} disabled={!columns}><option value="">Todas</option>{Array.from({ length: columns }, (_, index) => index + 1).map(value => <option key={value} value={value}>Columna {value}</option>)}</select></label>
            <label className="text-sm">Estado<select className={fieldClass} value={filters.state} onChange={event => onFilters({ state: event.target.value })}><option value="">Dentro del almacén</option>{STATES.map(state => <option key={state} value={state}>{STATE_TEXT[state]}</option>)}</select></label>
            <label className="text-sm">Buscar<input className={fieldClass} value={filters.search} onChange={event => onFilters({ search: event.target.value })} placeholder="SKU, QR o nombre" maxLength={100} /></label>
            <Button type="button" variant="outline" className="self-end" disabled={!active} onClick={() => onFilters(NO_FILTERS)}>Quitar filtros</Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las cajas.</p>}
        <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[720px] text-sm">
            <thead className="bg-muted/50 text-left"><tr><th className="p-2">Caja</th><th className="p-2">Estado</th><th className="p-2">Ubicación</th><th className="p-2">Actualizada</th></tr></thead>
            <tbody>{items.map(item => <tr key={item.code} className="border-t">
                <td className="p-2"><span className="font-medium [overflow-wrap:anywhere]">{item.sku}</span><span className="block text-xs text-muted-foreground">{item.variantName}</span><span className="font-mono text-xs">…{item.code.slice(-8)}</span></td>
                <td className="p-2"><span className={`inline-flex min-h-6 items-center rounded-full border px-2 text-xs font-medium ${stateTone(item.state)}`}>{STATE_TEXT[item.state] ?? item.state}</span>
                    {item.relocationPending && <span className="mt-1 flex items-center gap-1 text-xs font-medium"><RotateCcw className="size-3" aria-hidden="true" />Por reubicar</span>}</td>
                <td className="p-2">{item.location ?? '-'}{item.position ? ` ${item.position}` : ''}</td>
                <td className="p-2 whitespace-nowrap">{new Date(item.updatedAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</td>
            </tr>)}</tbody></table>
            {!isFetching && !items.length && <p className="p-4 text-sm text-muted-foreground">{active ? 'Ninguna caja coincide. Cambia o quita los filtros.' : 'Todavía no hay cajas con QR en este almacén. Registra un ingreso para crearlas.'}</p>}
        </div>
        {total > PAGE && <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>Anteriores</Button>
            <Button type="button" variant="outline" size="sm" disabled={(page + 1) * PAGE >= total} onClick={() => onPage(page + 1)}>Siguientes</Button>
        </div>}
        <p className="border-t pt-3 text-xs text-muted-foreground">Las cajas sin QR (stock anterior) no aparecen aquí: dales QR en «Recepción y perchas».</p>
    </section>;
};
