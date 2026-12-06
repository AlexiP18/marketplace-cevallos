import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';
import { activeFilterCount, EMPTY_FILTERS, hasFilters, type DatePreset, type OrderFilters } from './order-filters';

const control = 'mt-1 block h-9 w-full rounded-md border bg-background px-2 text-sm';
const DATE_OPTIONS: Array<[DatePreset, string]> = [['all', 'Todas'], ['today', 'Hoy'], ['week', 'Últimos 7 días'], ['month', 'Últimos 30 días'], ['range', 'Elegir fechas']];

/**
 * ECOMM-192: buscador (cliente, código, producto o fecha) siempre a la vista y, a un clic en «Filtros», fecha, cliente y
 * un tercer valor propio de la pestaña (estado del comprobante, del alistamiento o transportista).
 */
export function OrderFiltersBar({ filters, onChange, customers, statuses, statusLabel, dateLabel, shown, total }: {
    filters: OrderFilters; onChange: (filters: OrderFilters) => void;
    customers: Array<{ value: string; label: string }>; statuses: string[]; statusLabel: string; dateLabel: string;
    shown: number; total: number;
}) {
    const id = useId();
    const [open, setOpen] = useState(activeFilterCount(filters) > 0);
    const active = activeFilterCount(filters);
    const set = (patch: Partial<OrderFilters>) => onChange({ ...filters, ...patch });
    return <div className="space-y-2" data-order-filters>
        <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
                <span className="sr-only">Buscar pedidos</span>
                <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input type="search" value={filters.query} onChange={event => set({ query: event.target.value })} placeholder="Cliente, código o fecha"
                    className="h-9 w-full rounded-md border bg-background pl-8 pr-2 text-sm" data-order-search />
            </label>
            <button type="button" aria-expanded={open} aria-controls={`${id}-filters`} onClick={() => setOpen(value => !value)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-sm font-medium hover:bg-muted ${active ? 'border-primary text-primary' : ''}`}>
                <SlidersHorizontal className="size-4" aria-hidden="true" />Filtros
                {active > 0 && <span className="rounded-full bg-primary px-1.5 text-xs tabular-nums text-primary-foreground" aria-label={`${active} activos`}>{active}</span>}
            </button>
        </div>
        <div id={`${id}-filters`} hidden={!open} className="grid grid-cols-2 gap-2 rounded-md border bg-muted/30 p-2 text-xs">
            <label className="font-medium">{dateLabel}
                <select className={control} value={filters.date} onChange={event => set({ date: event.target.value as DatePreset })}>
                    {DATE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </label>
            <label className="font-medium">Cliente
                <select className={control} value={filters.customer} onChange={event => set({ customer: event.target.value })}>
                    <option value="">Todos</option>
                    {customers.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
            </label>
            {filters.date === 'range' && <>
                <label className="font-medium">Desde<input type="date" className={control} value={filters.from} max={filters.to || undefined} onChange={event => set({ from: event.target.value })} /></label>
                <label className="font-medium">Hasta<input type="date" className={control} value={filters.to} min={filters.from || undefined} onChange={event => set({ to: event.target.value })} /></label>
            </>}
            {statuses.length > 0 && <label className="col-span-2 font-medium">{statusLabel}
                <select className={control} value={filters.status} onChange={event => set({ status: event.target.value })}>
                    <option value="">Todos</option>
                    {statuses.map(status => <option key={status} value={status}>{status}</option>)}
                </select>
            </label>}
        </div>
        {hasFilters(filters) && <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground" aria-live="polite" data-order-filter-summary>
            <span>Mostrando {shown} de {total}</span>
            <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="inline-flex min-h-6 items-center gap-1 rounded px-1 font-medium text-foreground hover:bg-muted">
                <X className="size-3.5" aria-hidden="true" />Limpiar filtros
            </button>
        </p>}
    </div>;
}
