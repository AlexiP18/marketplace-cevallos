import { Button } from '@vendure/dashboard';
import { activeShelfFilters, ATTRIBUTE_FILTERS, NO_SHELF_FILTERS, shelfFilterOptions, type ShelfProductFilters } from './shelf-product-filters';
import { fieldClass, type ShelfProduct } from './warehouse-queries';

/** ECOMM-214: búsqueda y filtros de los productos de la percha. Un filtro con un solo valor no aparece: no separa nada. */
export function ShelfProductFilterBar({ rows, filters, onChange, showLevel }: { rows: ShelfProduct[]; filters: ShelfProductFilters; onChange: (next: ShelfProductFilters) => void; showLevel: boolean }) {
    const options = shelfFilterOptions(rows);
    const set = (key: keyof ShelfProductFilters, value: string) => onChange({ ...filters, [key]: value });
    const selects: Array<{ key: keyof ShelfProductFilters; label: string; all: string; values: Array<[string, string]> }> = [
        ...ATTRIBUTE_FILTERS.map(([key, label]) => ({ key, label, all: key === 'capellada' || key === 'suela' ? 'Todas' : 'Todos', values: options[key].map(value => [value, value] as [string, string]) })),
        ...(showLevel ? [{ key: 'level' as const, label: 'Nivel', all: 'Todos', values: options.levels.map(level => [String(level), `Nivel ${level}`] as [string, string]) }] : []),
    ].filter(select => select.values.length > 1 || filters[select.key]);
    const status: Array<[string, string]> = [...(options.picked ? [['picked', 'En alistamiento'] as [string, string]] : []), ...(options.relocation ? [['relocation', 'Por reubicar'] as [string, string]] : [])];
    return <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]" role="group" aria-label="Filtrar los productos de la percha" data-shelf-product-filters>
        <label className="col-span-2 min-w-0 text-xs text-muted-foreground">Buscar<input type="search" className={`${fieldClass} mt-1 text-foreground`} value={filters.search} onChange={event => set('search', event.target.value)} placeholder="Producto, código o SKU" /></label>
        {selects.map(select => <label key={select.key} className="min-w-0 text-xs text-muted-foreground">{select.label}<select className={`${fieldClass} mt-1 text-foreground`} value={filters[select.key]} onChange={event => set(select.key, event.target.value)}>
            <option value="">{select.all}</option>{select.values.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>)}
        {status.length > 0 && <label className="min-w-0 text-xs text-muted-foreground">Estado<select className={`${fieldClass} mt-1 text-foreground`} value={filters.status} onChange={event => set('status', event.target.value)}>
            <option value="">Todos</option>{status.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>}
        {activeShelfFilters(filters) > 0 && <Button type="button" variant="ghost" className="justify-self-start" onClick={() => onChange(NO_SHELF_FILTERS)}>Limpiar filtros</Button>}
    </div>;
}
