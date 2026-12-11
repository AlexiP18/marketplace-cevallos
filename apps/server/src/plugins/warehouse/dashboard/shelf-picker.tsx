import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@vendure/dashboard';
import { layoutSummary } from '../shelf-layout';
import type { Shelf } from './warehouse-queries';

/** Nombre de la percha en la lista: código y, si tiene, su descripción. */
export const shelfLabel = (shelf: Shelf) => `${shelf.code}${shelf.description ? ` · ${shelf.description}` : ''}`;

/**
 * ECOMM-206: elegir la percha de una lista desplegable con buscador (por código o descripción). Es la tercera forma,
 * junto a leer el QR de su etiqueta y escribir su código; las tres llevan a la misma percha.
 */
export function ShelfPicker({ id, shelves, value, onChoose, label, note, placeholder = 'Buscar por código o descripción…' }: {
    id: string;
    shelves: Shelf[];
    value: Shelf | null | undefined;
    onChoose: (shelf: Shelf | null) => void;
    /** Nombre accesible si el campo no tiene un `<label>` visible. */
    label?: string;
    /** Dato extra de cada percha en la lista (por ejemplo, «conteo abierto»). */
    note?: (shelf: Shelf) => string;
    placeholder?: string;
}) {
    return <Combobox<Shelf>
        items={shelves}
        value={value ?? null}
        onValueChange={(shelf: Shelf | null) => onChoose(shelf)}
        itemToStringLabel={(shelf: Shelf) => shelfLabel(shelf)}
        isItemEqualToValue={(shelf: Shelf, other: Shelf) => shelf.id === other.id}
        autoHighlight
    >
        <ComboboxInput id={id} className="mt-1 h-9 w-full" placeholder={placeholder} aria-label={label} data-shelf-picker />
        <ComboboxContent>
            <ComboboxEmpty>Ninguna percha coincide. Revisa el código o crea la percha en Recepción y perchas.</ComboboxEmpty>
            <ComboboxList>
                {(shelf: Shelf) => <ComboboxItem key={shelf.id} value={shelf}>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{shelfLabel(shelf)}</span>
                        <span className="block text-xs text-muted-foreground">{layoutSummary(shelf)} · {shelf.pairs === 1 ? '1 par' : `${shelf.pairs} pares`}{note?.(shelf) ? ` · ${note(shelf)}` : ''}</span>
                    </span>
                </ComboboxItem>}
            </ComboboxList>
        </ComboboxContent>
    </Combobox>;
}
