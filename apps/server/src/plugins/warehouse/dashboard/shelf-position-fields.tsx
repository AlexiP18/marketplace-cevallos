import { isSimpleShelf, levelColumns } from '../shelf-layout';
import { fieldClass, type Shelf } from './warehouse-queries';

/**
 * ECOMM-205: nivel y columna para una percha leída o tecleada. No muestra nada si la percha no se reconoce o no se
 * divide (un nivel sin columnas). `level` y `column` van como texto ('' = sin elegir).
 */
export function ShelfPositionFields({ shelf, level, column, onLevel, onColumn, idPrefix }: { shelf: Shelf | undefined; level: string; column: string; onLevel: (value: string) => void; onColumn: (value: string) => void; idPrefix: string }) {
    if (!shelf || isSimpleShelf(shelf)) return null;
    const columns = level ? levelColumns(shelf, Number(level)) : 0;
    return <div className="grid gap-2 sm:grid-cols-2" data-shelf-position>
        <label className="text-sm" htmlFor={`${idPrefix}-level`}>Nivel en {shelf.code}<select id={`${idPrefix}-level`} className={fieldClass} value={level} onChange={event => { onLevel(event.target.value); onColumn(''); }}>
            <option value="">Elige el nivel</option>
            {Array.from({ length: shelf.levels }, (_, index) => shelf.levels - index).map(value => <option key={value} value={value}>Nivel {value}{value === 1 ? ' (abajo)' : ''}</option>)}
        </select></label>
        {columns > 0 && <label className="text-sm" htmlFor={`${idPrefix}-column`}>Columna<select id={`${idPrefix}-column`} className={fieldClass} value={column} onChange={event => onColumn(event.target.value)}>
            <option value="">Elige la columna</option>
            {Array.from({ length: columns }, (_, index) => index + 1).map(value => <option key={value} value={value}>Columna {value}</option>)}
        </select></label>}
    </div>;
}

/** Nivel y columna listos para la API: números o `null`. */
export function positionInput(level: string, column: string) {
    return { level: level ? Number(level) : null, column: column ? Number(column) : null };
}
