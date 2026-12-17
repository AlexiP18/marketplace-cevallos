import { api, Button } from '@vendure/dashboard';
import { Minus, Plus } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { NumberStepper } from '../../shared/dashboard/number-stepper';
import {
    designColumns, layoutFromDesign, layoutSummary, MAX_LEVEL_COLUMNS, MAX_SHELF_LEVELS, MAX_SHELF_NUMBER, nextShelfNumber, resizeLevels, SHELF_ROWS, shelfCode, suggestShelfCode,
    type ShelfCellCount,
} from '../shelf-layout';
import { ShelfDiagram } from './shelf-diagram';
import { createShelfMutation, fieldClass, messageOf, updateShelfMutation, type Shelf } from './warehouse-queries';

const whole = (text: string, min: number, max: number) => /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max ? Number(text) : null;

/**
 * ECOMM-209: diseñador de una percha. A la izquierda, sus datos (código con la convención P-A01, descripción, niveles y
 * máximo de columnas por nivel); a la derecha, el diagrama que cambia con ellos, donde cada nivel puede tener menos columnas.
 * Con `shelf` edita una percha: el código no cambia. Las reglas las valida también el servidor.
 */
export function ShelfDesigner({ shelf, cells = [], codes = [], sources = [], initialColumns = [1, 1, 1], pinned = false, onSaved, onCancel }: {
    shelf?: Shelf;
    /** Cajas de la percha en edición, para ver qué posiciones no se pueden quitar. */
    cells?: readonly ShelfCellCount[];
    /** Códigos que ya usa el almacén. */
    codes?: readonly string[];
    /** Ubicaciones anteriores con stock que la percha nueva puede tomar. */
    sources?: ReadonlyArray<{ id: string; name: string }>;
    /** Columnas por nivel con las que empieza una percha nueva: las de la última guardada. */
    initialColumns?: number[];
    /** ECOMM-217: dentro de un modal de alto fijo, los botones van en su pie y solo se desplaza el contenido. */
    pinned?: boolean;
    onSaved: (code: string, linked: boolean, columns: number[]) => void;
    onCancel?: () => void;
}) {
    const id = useId();
    const [suggested] = useState(() => suggestShelfCode(codes));
    const [row, setRow] = useState(suggested.row);
    const [number, setNumber] = useState(String(suggested.number));
    const [description, setDescription] = useState(shelf?.description ?? '');
    const [columns, setColumns] = useState<number[]>(() => shelf ? designColumns(shelf) : initialColumns);
    const [levelsText, setLevelsText] = useState(String(columns.length));
    const [maximumText, setMaximumText] = useState(String(Math.max(...columns)));
    const [sourceLocationId, setSourceLocationId] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const maximum = whole(maximumText, 1, MAX_LEVEL_COLUMNS);
    const levels = whole(levelsText, 1, MAX_SHELF_LEVELS);
    const codeNumber = whole(number, 1, MAX_SHELF_NUMBER);
    const code = shelf ? shelf.code : codeNumber ? shelfCode(row, codeNumber) : '';
    const taken = !shelf && codes.includes(code);
    const layout = layoutFromDesign(columns, shelf);
    const ready = Boolean(code) && !taken && levels !== null && maximum !== null;

    function changeRow(next: string) { setRow(next); setNumber(String(nextShelfNumber(codes, next) ?? 1)); }
    function changeLevels(text: string) {
        setLevelsText(text);
        const next = whole(text, 1, MAX_SHELF_LEVELS);
        if (next) setColumns(current => resizeLevels(current, next, maximum ?? Math.max(...current)));
    }
    function changeMaximum(text: string) {
        setMaximumText(text);
        const next = whole(text, 1, MAX_LEVEL_COLUMNS);
        // El máximo se aplica a todos los niveles; después cada uno se ajusta en el diagrama.
        if (next) setColumns(current => current.map(() => next));
    }
    const changeLevel = (level: number, delta: number) => setColumns(current => current.map((value, index) => index === level - 1 ? Math.min(maximum ?? MAX_LEVEL_COLUMNS, Math.max(1, value + delta)) : value));

    async function save(event: FormEvent) {
        event.preventDefault();
        if (!ready || busy) return;
        setBusy(true); setError('');
        try {
            if (shelf) await api.mutate(updateShelfMutation, { input: { id: shelf.id, description, levels: layout.levels, columnsPerLevel: layout.columnsPerLevel } });
            else await api.mutate(createShelfMutation, { input: { code, description, sourceLocationId: sourceLocationId || undefined, levels: layout.levels, columnsPerLevel: layout.columnsPerLevel } });
            onSaved(code, Boolean(sourceLocationId), columns);
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(false); }
    }

    return <form onSubmit={event => void save(event)} className={pinned ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'min-w-0 space-y-4'} data-shelf-designer={shelf ? 'edit' : 'new'}>
        <div className={pinned ? 'min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6' : 'space-y-4'}>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
            <div className="space-y-4">
                {shelf ? <p className="text-sm">Código<strong className="block text-2xl font-semibold">{shelf.code}</strong><span className="text-xs text-muted-foreground">El código y el QR de la percha no cambian.</span></p>
                    : <fieldset aria-describedby={`${id}-code`}>
                        <legend className="text-sm">Código</legend>
                        <div className="mt-1 grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-2">
                            <label><span className="sr-only">Fila o pasillo</span><select className={fieldClass} value={row} onChange={event => changeRow(event.target.value)} data-shelf-row>{SHELF_ROWS.map(letter => <option key={letter} value={letter}>{letter}</option>)}</select></label>
                            <NumberStepper value={number} onChange={setNumber} step={1} min={1} max={MAX_SHELF_NUMBER} ariaLabel="Número de la percha en la fila" invalid={taken || !codeNumber} />
                        </div>
                        <p id={`${id}-code`} className={`mt-1 text-xs ${taken ? 'text-destructive' : 'text-muted-foreground'}`} aria-live="polite">
                            {taken ? `Ya existe la percha ${code}. Elige otro número o fila.` : 'P de percha, la letra de la fila o pasillo y su número en la fila.'}
                        </p>
                    </fieldset>}
                <label className="block text-sm">Descripción<input className={`mt-1 ${fieldClass}`} value={description} onChange={event => setDescription(event.target.value)} placeholder="Pasillo A, junto a la puerta" maxLength={255} /></label>
                <div className="grid grid-cols-2 items-start gap-3">
                    <div className="text-sm"><span id={`${id}-levels`}>Niveles</span><NumberStepper className="mt-1" value={levelsText} onChange={changeLevels} step={1} min={1} max={MAX_SHELF_LEVELS} ariaLabelledBy={`${id}-levels`} invalid={levels === null} /></div>
                    <div className="text-sm"><span id={`${id}-columns`}>Máx. de columnas</span><NumberStepper className="mt-1" value={maximumText} onChange={changeMaximum} step={1} min={1} max={MAX_LEVEL_COLUMNS} ariaLabelledBy={`${id}-columns`} ariaDescribedBy={`${id}-columns-hint`} invalid={maximum === null} /></div>
                </div>
                <p id={`${id}-columns-hint`} className="text-xs text-muted-foreground">Hasta {MAX_SHELF_LEVELS} niveles y {MAX_LEVEL_COLUMNS} columnas. El máximo vale para todos los niveles; si alguno tiene menos, réstale columnas en el diagrama.</p>
                {!shelf && sources.length > 0 && <label className="block text-sm">Ubicación anterior (opcional)<select className={`mt-1 ${fieldClass}`} value={sourceLocationId} onChange={event => setSourceLocationId(event.target.value)}><option value="">Crear una ubicación nueva</option>{sources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}</select><span className="mt-1 block text-xs text-muted-foreground">La percha toma esa ubicación con sus pares y reservas, sin mover stock.</span></label>}
            </div>
            <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><p className="text-2xl font-semibold" data-design-code>{code || 'Sin código'}</p><p className="text-sm text-muted-foreground" aria-live="polite">{layoutSummary(layout)}</p></div>
                <ShelfDiagram layout={layout} cells={cells} counts={Boolean(shelf)} levelControl={(maximum ?? 1) > 1 ? level => <span className="sticky right-0 flex shrink-0 items-center gap-0.5 bg-card pl-1">
                    <Button type="button" size="icon" variant="ghost" className="size-7" disabled={columns[level - 1] <= 1} onClick={() => changeLevel(level, -1)} aria-label={`Quitar una columna al nivel ${level}`}><Minus className="size-3.5" aria-hidden="true" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="size-7" disabled={columns[level - 1] >= (maximum ?? 1)} onClick={() => changeLevel(level, 1)} aria-label={`Agregar una columna al nivel ${level}`}><Plus className="size-3.5" aria-hidden="true" /></Button>
                </span> : undefined} />
                <p className="text-xs text-muted-foreground">El nivel 1 es el de abajo. Cada cuadro es un lugar donde se ubican cajas.</p>
            </div>
        </div>
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        </div>
        <div className={`flex flex-wrap justify-end gap-2 ${pinned ? 'shrink-0 border-t px-4 py-4 sm:px-6' : ''}`}>
            {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
            <Button type="submit" disabled={!ready} aria-busy={busy || undefined}>{busy ? 'Guardando…' : 'Guardar percha'}</Button>
        </div>
    </form>;
}
