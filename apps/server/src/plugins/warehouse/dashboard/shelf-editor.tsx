import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@vendure/dashboard';
import { type FormEvent, useState } from 'react';
import { isSimpleShelf, layoutSummary, levelColumns, MAX_LEVEL_COLUMNS, MAX_SHELF_LEVELS, normalizeShelfLayout, parseColumnsText } from '../shelf-layout';
import { fieldClass, messageOf, updateShelfMutation, type Shelf } from './warehouse-queries';

/**
 * ECOMM-205: campos de niveles y columnas de una percha. Las columnas se escriben por nivel, de abajo hacia arriba
 * («4, 4, 2»); vacío si ningún nivel tiene columnas. Devuelve el texto de error o la forma válida.
 */
export function readShelfLayout(levelsText: string, columnsText: string) {
    try {
        return { layout: normalizeShelfLayout(levelsText.trim() ? Number(levelsText) : 1, parseColumnsText(columnsText)), error: '' };
    } catch (error) {
        return { layout: null, error: (error as Error).message };
    }
}

export function ShelfLayoutFields({ levels, columns, onLevels, onColumns, idPrefix }: { levels: string; columns: string; onLevels: (value: string) => void; onColumns: (value: string) => void; idPrefix: string }) {
    const { layout, error } = readShelfLayout(levels, columns);
    return <div className="grid gap-2 sm:grid-cols-[8rem_1fr] sm:items-start">
        <label className="text-sm" htmlFor={`${idPrefix}-levels`}>Niveles<input id={`${idPrefix}-levels`} type="number" min={1} max={MAX_SHELF_LEVELS} step={1} className={fieldClass} value={levels} onChange={event => onLevels(event.target.value)} /></label>
        <label className="text-sm" htmlFor={`${idPrefix}-columns`}>Columnas por nivel (opcional)<input id={`${idPrefix}-columns`} className={fieldClass} value={columns} onChange={event => onColumns(event.target.value)} placeholder="4, 4, 2" inputMode="numeric" aria-describedby={`${idPrefix}-layout`} /></label>
        <p id={`${idPrefix}-layout`} className={`text-xs sm:col-span-2 ${error ? 'text-destructive' : 'text-muted-foreground'}`} aria-live="polite">
            {error || `${layout ? layoutSummary(layout) : ''}. El nivel 1 es el de abajo. Escribe una cifra por nivel, de abajo hacia arriba, hasta ${MAX_LEVEL_COLUMNS}; 0 si ese nivel no tiene columnas.`}
        </p>
    </div>;
}

/** ECOMM-205: cambiar niveles, columnas y descripción de una percha (solo el Administrador). */
export function ShelfEditorDialog({ shelf, onClose, onSaved }: { shelf: Shelf; onClose: () => void; onSaved: (message: string) => void }) {
    const [description, setDescription] = useState(shelf.description);
    const [levels, setLevels] = useState(String(shelf.levels));
    const [columns, setColumns] = useState(shelf.columnsPerLevel.join(', '));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const { layout } = readShelfLayout(levels, columns);

    async function save(event: FormEvent) {
        event.preventDefault();
        if (!layout || busy) return;
        setBusy(true); setError('');
        try {
            await api.mutate(updateShelfMutation, { input: { id: shelf.id, description, levels: layout.levels, columnsPerLevel: layout.columnsPerLevel } });
            onSaved(`Percha ${shelf.code} actualizada: ${layoutSummary(layout)}.`);
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(false); }
    }

    return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent className="sm:max-w-lg">
            <form onSubmit={event => void save(event)} className="space-y-4">
                <DialogHeader><DialogTitle>Editar percha {shelf.code}</DialogTitle>
                    <DialogDescription>El QR de la percha no cambia. No se puede quitar un nivel o una columna que tiene cajas: muévelas antes.</DialogDescription></DialogHeader>
                <label className="block text-sm">Descripción<input className={fieldClass} value={description} onChange={event => setDescription(event.target.value)} maxLength={255} /></label>
                <ShelfLayoutFields idPrefix="edit-shelf" levels={levels} columns={columns} onLevels={setLevels} onColumns={setColumns} />
                {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
                <DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={!layout} aria-busy={busy}>{busy ? 'Guardando…' : 'Guardar percha'}</Button></DialogFooter>
            </form>
        </DialogContent>
    </Dialog>;
}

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
