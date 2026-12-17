import { Button, Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@vendure/dashboard';
import { Footprints, Layers, Palette, Ruler, X } from 'lucide-react';
import { useId } from 'react';
import type { SizeRange } from '../../footwear-catalog/catalog-vocabulary';
import { MultiSelect } from '../../shared/dashboard/variant-grid-table';
import { ShoeThumb } from './product-info';
import { activeShelfFilters, choiceLabel, NO_SHELF_FILTERS, productChoiceMatches, shelfFilterOptions, shelfProductChoices, withProduct, type ShelfProductChoice, type ShelfProductFilters } from './shelf-product-filters';
import { boxesText } from './placement-queue';
import { fieldClass, type ShelfProduct } from './warehouse-queries';

const icon = 'size-3.5 shrink-0 text-muted-foreground';

/**
 * ECOMM-214: filtros de los productos de la percha. ECOMM-224: el producto se elige de una lista con los que hay en el
 * lugar, y número, color, capellada y suela ofrecen solo lo que tiene ese producto. Un filtro con un solo valor no
 * aparece: no separa nada.
 */
export function ShelfProductFilterBar({ rows, filters, onChange, showLevel, ranges }: { rows: ShelfProduct[]; filters: ShelfProductFilters; onChange: (next: ShelfProductFilters) => void; showLevel: boolean; ranges: readonly SizeRange[] }) {
    const products = shelfProductChoices(rows);
    const options = shelfFilterOptions(rows, filters.productId, ranges);
    const set = <K extends keyof ShelfProductFilters>(key: K, value: ShelfProductFilters[K]) => onChange({ ...filters, [key]: value });
    const shows = (values: unknown[], chosen: string[]) => values.length > 1 || chosen.length > 0;
    const status: Array<[string, string]> = [...(options.picked ? [['picked', 'En alistamiento'] as [string, string]] : []), ...(options.relocation ? [['relocation', 'Por reubicar'] as [string, string]] : [])];
    return <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:grid-cols-2 xl:grid-cols-3" role="group" aria-label="Filtrar los productos de la percha" data-shelf-product-filters>
        <ShelfProductPicker products={products} value={filters.productId} onChange={productId => onChange(withProduct(filters, productId))} />
        {shows(options.sizes, filters.sizes) && <MultiSelect label={options.byRange ? 'Rango de número' : 'Número'} icon={<Ruler className={icon} aria-hidden="true" />} emptyLabel="Todos" options={options.sizes} value={filters.sizes} onChange={value => set('sizes', value)} />}
        {shows(options.colors, filters.colors) && <MultiSelect label="Color" icon={<Palette className={icon} aria-hidden="true" />} emptyLabel="Todos" options={options.colors} value={filters.colors} onChange={value => set('colors', value)} />}
        {shows(options.uppers, filters.uppers) && <MultiSelect label="Capellada" icon={<Layers className={icon} aria-hidden="true" />} emptyLabel="Todas" options={options.uppers} value={filters.uppers} onChange={value => set('uppers', value)} />}
        {shows(options.soles, filters.soles) && <MultiSelect label="Suela" icon={<Footprints className={icon} aria-hidden="true" />} emptyLabel="Todas" options={options.soles} value={filters.soles} onChange={value => set('soles', value)} />}
        {showLevel && (options.levels.length > 1 || filters.level) && <label className="block min-w-0 text-sm">Nivel<select className={`${fieldClass} mt-1`} value={filters.level} onChange={event => set('level', event.target.value)}>
            <option value="">Todos</option>{options.levels.map(level => <option key={level} value={String(level)}>Nivel {level}</option>)}</select></label>}
        {(status.length > 0 || filters.status) && <label className="block min-w-0 text-sm">Estado<select className={`${fieldClass} mt-1`} value={filters.status} onChange={event => set('status', event.target.value as ShelfProductFilters['status'])}>
            <option value="">Todos</option>{status.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>}
        {activeShelfFilters(filters) > 0 && <Button type="button" variant="ghost" className="self-end justify-self-start" onClick={() => onChange(NO_SHELF_FILTERS)}><X className="size-4" aria-hidden="true" />Limpiar filtros</Button>}
    </div>;
}

/** ECOMM-224: buscador con los productos que hay en el lugar, con su foto, su código y cuántas cajas tiene. */
function ShelfProductPicker({ products, value, onChange }: { products: ShelfProductChoice[]; value: string; onChange: (productId: string) => void }) {
    const id = useId();
    const chosen = products.find(product => product.id === value) ?? null;
    return <div className="min-w-0 sm:col-span-2 xl:col-span-1" data-shelf-product-picker>
        <label className="flex items-center gap-1 text-sm" htmlFor={id}>Producto</label>
        <Combobox<ShelfProductChoice> items={products} value={chosen} onValueChange={(next: ShelfProductChoice | null) => onChange(next?.id ?? '')}
            filter={productChoiceMatches}
            itemToStringLabel={choiceLabel} isItemEqualToValue={(item: ShelfProductChoice, other: ShelfProductChoice) => item.id === other.id} autoHighlight>
            <ComboboxInput id={id} className="mt-1 h-9 w-full" placeholder={products.length ? `Todos (${products.length === 1 ? '1 producto' : `${products.length} productos`})` : 'Sin productos'} showTrigger={false}>
                {/* El botón del SDK para limpiar no tiene nombre para el lector de pantalla ni se alcanza con el teclado. */}
                {chosen && <button type="button" aria-label="Ver todos los productos" onClick={() => onChange('')}
                    className="mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X className="size-4" aria-hidden /></button>}
            </ComboboxInput>
            <ComboboxContent>
                <ComboboxEmpty>Ningún producto de este lugar coincide con ese nombre o código.</ComboboxEmpty>
                <ComboboxList>{(item: ShelfProductChoice) => <ComboboxItem key={item.id} value={item}>
                    <span className="flex min-w-0 flex-1 items-center gap-3"><ShoeThumb src={item.preview} alt="" size="sm" />
                        <span className="min-w-0"><span className="block truncate font-medium">{item.name}</span><span className="block truncate text-xs text-muted-foreground">{item.code || 'Sin código'} · {boxesText(item.boxes)}</span></span></span>
                </ComboboxItem>}</ComboboxList>
            </ComboboxContent>
        </Combobox>
    </div>;
}
