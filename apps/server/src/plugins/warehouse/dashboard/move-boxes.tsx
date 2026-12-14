import { api, Button, Card, CardContent, CardHeader, CardTitle } from '@vendure/dashboard';
import { ArrowRight } from 'lucide-react';
import { type FormEvent, type ReactNode, useMemo, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { NumberStepper } from '../../shared/dashboard/number-stepper';
import { MAX_MOVE_BOXES, MAX_OTHER_REASON, MIN_OTHER_REASON, MOVE_REASON_LABEL, MOVE_REASONS, type MoveReason } from '../move-reasons';
import { layoutSummary, levelColumns, parsePositionCode, positionCode, positionText, shelfDiagram, type ShelfPendingCount } from '../shelf-layout';
import { moveLines, movePending, moveSelection, placeOf, rowsAt, samePlace, type MovableRow, type Place } from './move-plan';
import { boxesText } from './placement-queue';
import { ProductSummary } from './product-info';
import { ShelfDiagram } from './shelf-diagram';
import { ShelfPicker } from './shelf-picker';
import { useRefreshPairs } from './use-refresh-pairs';
import { fieldClass, lookupScan, messageOf, movableStockQuery, moveBoxesMutation, shelfMapQuery, useWarehouseQuery, type Shelf, type ShelfCell } from './warehouse-queries';

type Spot = { shelf: Shelf; place: Place | null };
/** Con un solo cuadro no hay nada que elegir. */
const onlyPlace = (shelf: Shelf): Place | null => shelf.levels === 1 && levelColumns(shelf, 1) <= 1 ? { level: 1, column: levelColumns(shelf, 1) || null } : null;
const spotText = ({ shelf, place }: Spot) => `${shelf.code} ${place ? positionCode(place) || 'sin posición' : ''}`.trim();

/**
 * ECOMM-216: «Trasladar entre perchas». El origen y el destino se eligen en el dibujo de sus perchas; debajo, cuántas cajas
 * de cada producto del origen se llevan, hasta las que se pueden mover. Los dos dibujos muestran cómo quedarían. Leer una
 * etiqueta abre el lugar de esa caja y la suma.
 */
export function MoveBoxes({ active, onMessage, onFailure }: { /** La cámara solo existe en la pestaña visible. */ active: boolean; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const refresh = useRefreshPairs();
    const { data: mapData, error, isLoading } = useWarehouseQuery<{ warehouseShelfMap: { shelves: Shelf[]; cells: ShelfCell[] } }>('warehouse-shelf-map', shelfMapQuery);
    const shelves = mapData?.warehouseShelfMap.shelves ?? [];
    const cells = mapData?.warehouseShelfMap.cells ?? [];
    const [chosenFrom, setFrom] = useState<Spot | null>(null);
    const [chosenTo, setTo] = useState<Spot | null>(null);
    // Tras un traslado, la percha elegida sigue puesta con sus datos nuevos.
    const current = (spot: Spot | null) => spot && { ...spot, shelf: shelves.find(shelf => shelf.id === spot.shelf.id) ?? spot.shelf };
    const from = useMemo(() => current(chosenFrom), [chosenFrom, mapData]);
    const to = useMemo(() => current(chosenTo), [chosenTo, mapData]);
    const [quantities, setQuantities] = useState<Record<string, string>>({});
    const [scanned, setScanned] = useState<ReadonlySet<string>>(new Set());
    const [reason, setReason] = useState<MoveReason | ''>('');
    const [otherReason, setOtherReason] = useState('');
    const [busy, setBusy] = useState(false);
    const stock = useWarehouseQuery<{ warehouseMovableStock: MovableRow[] }>('warehouse-movable', movableStockQuery, { shelfId: from?.shelf.id }, Boolean(from));
    const origin = useMemo(() => from?.place ? rowsAt(from.shelf, stock.data?.warehouseMovableStock ?? [], from.place) : [], [from, stock.data]);
    const otherShelf = Boolean(from && to && from.shelf.id !== to.shelf.id);
    const lines = useMemo(() => moveLines(origin, otherShelf), [origin, otherShelf]);
    const selection = moveSelection(lines, quantities, scanned);
    const pending = movePending(origin, selection.codes, to?.place ?? null);
    const same = Boolean(from && to && from.shelf.id === to.shelf.id && samePlace(from.place, to.place));
    const pendingOf = (shelf: Shelf) => [...(shelf.id === from?.shelf.id ? pending.leaving : []), ...(shelf.id === to?.shelf.id && !same ? pending.adding : [])];
    const withBoxes = shelves.filter(shelf => cells.some(cell => cell.shelfId === shelf.id && cell.pairs - cell.picked > 0));
    const withoutQr = from ? from.shelf.pairs - cells.filter(cell => cell.shelfId === from.shelf.id).reduce((sum, cell) => sum + cell.pairs, 0) : 0;

    const clear = () => { setQuantities({}); setScanned(new Set()); };
    const pickFrom = (next: Spot | null) => { setFrom(next); clear(); };
    const ready = Boolean(from?.place && to?.place) && !same;
    const missing = !from?.place ? 'Elige en el dibujo de dónde salen las cajas.' : !to?.place ? 'Elige en el dibujo a dónde van.' : same ? 'El origen y el destino son el mismo lugar.'
        : selection.invalid.length ? 'Corrige las cantidades que pasan del límite.' : !selection.codes.length ? 'Indica cuántas cajas trasladas de al menos un producto.'
        : selection.codes.length > MAX_MOVE_BOXES ? `Traslada hasta ${MAX_MOVE_BOXES} cajas por vez.` : '';

    /** Una caja leída abre su lugar como origen, si todavía no hay uno, y se suma a su producto. */
    async function scan(code: string) {
        try {
            const found = await lookupScan(code);
            const shelf = shelves.find(item => item.code === found.pairShelfCode);
            if (!found.pairCode || found.pairState !== 'EN_PERCHA' || !shelf) throw new Error(found.placementError || `${found.sku} no está en una percha: solo se trasladan cajas ya ubicadas.`);
            const pairCode = found.pairCode;
            const place = placeOf(shelf, parsePositionCode(found.pairPosition ?? ''));
            const inside = from?.shelf.id === shelf.id && samePlace(from.place, place);
            if (!inside && selection.codes.length) throw new Error(`Esa caja está en ${spotText({ shelf, place })}, no en el origen. Traslada primero las que ya elegiste.`);
            if (scanned.has(pairCode) && inside) { onMessage(`Esa caja ya está en la lista: ${found.sku}.`); return true; }
            const written = inside ? Number(quantities[found.variantId] || 0) || 0 : 0;
            const already = inside ? [...scanned].filter(item => lines.find(line => line.variantId === String(found.variantId))?.codes.includes(item)).length : 0;
            if (!inside) setFrom({ shelf, place });
            setScanned(new Set([...(inside ? scanned : []), pairCode]));
            setQuantities({ ...(inside ? quantities : {}), [found.variantId]: String(Math.max(written, already + 1)) });
            onMessage(`Caja leída en ${spotText({ shelf, place })}: ${found.sku}.`);
            return true;
        } catch (cause) { onFailure(messageOf(cause)); return false; }
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        if (missing) { onFailure(missing); return; }
        setBusy(true);
        try {
            const { moveWarehouseBoxes: moved } = await api.mutate(moveBoxesMutation, { input: { fromShelfId: from!.shelf.id, toShelfId: to!.shelf.id, level: to!.place!.level, column: to!.place!.column, codes: selection.codes, reasonCode: reason, otherReason: reason === 'OTRO' ? otherReason.trim() : null } }) as { moveWarehouseBoxes: { boxes: number; shelfCode: string; position: string } };
            clear(); setReason(''); setOtherReason('');
            onMessage(`Trasladaste ${boxesText(moved.boxes)} a ${moved.shelfCode} ${moved.position}.`);
        } catch (cause) { onFailure(messageOf(cause)); } finally {
            // Si una caja ya se movió, la lista de nuevo dice cuáles quedan.
            await refresh();
            setBusy(false);
        }
    }

    const body: ReactNode = error ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar las perchas. Recarga la página para intentarlo de nuevo.</p>
        : isLoading ? <p className="text-sm text-muted-foreground" aria-busy="true">Cargando perchas…</p>
        : !withBoxes.length && !from ? <p className="rounded-md border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">No hay cajas con QR en las perchas. Ubica primero las cajas en «Perchas y ubicaciones».</p>
        : <form onSubmit={event => void submit(event)} className="space-y-6">
            {active && <CodeScanner onCode={scan} continuous label="Leer las cajas que tomas (opcional)" hint="Apunta a la etiqueta de cada caja que vas a trasladar" />}
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <SpotPicker id="move-from" title="1. De dónde salen" shelves={withBoxes} cells={cells} spot={from} pendingOf={pendingOf} onChange={pickFrom} loose />
                <ArrowRight className="hidden size-6 self-center text-muted-foreground lg:block" aria-hidden="true" />
                <SpotPicker id="move-to" title="2. A dónde van" shelves={shelves.filter(shelf => shelf.active)} cells={cells} spot={to} pendingOf={pendingOf} onChange={setTo} warning={same ? 'Es el mismo lugar del origen: elige otro cuadro u otra percha.' : ''} />
            </div>
            <fieldset className="min-w-0 space-y-2" data-move-products><legend className="mb-1 text-base font-semibold">3. Cuántas cajas{from?.place ? ` de ${spotText(from)}` : ''}</legend>
                {!from?.place ? <p className="text-sm text-muted-foreground">Al elegir el origen aparecen aquí sus productos, con lo que puedes trasladar de cada uno.</p>
                    : stock.error ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar las cajas de ese lugar. Elígelo de nuevo.</p>
                    : stock.isLoading ? <p className="text-sm text-muted-foreground" aria-busy="true">Cargando las cajas…</p>
                    : !lines.length ? <p className="text-sm">No hay cajas para trasladar en este lugar. Las que están en alistamiento no se mueven.</p>
                    : <>
                        <ul className="divide-y rounded-md border">{lines.map(line => {
                            const wrong = selection.invalid.includes(line.variantId);
                            const reserved = line.codes.length - line.limit;
                            const set = (value: string) => setQuantities(current => ({ ...current, [line.variantId]: value }));
                            return <li key={line.variantId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-3" data-move-line={line.sku}>
                                <span className="min-w-0 flex-1 basis-64"><ProductSummary product={line.product} sku={line.sku} /></span>
                                <span className="flex flex-wrap items-center gap-2">
                                    <NumberStepper value={quantities[line.variantId] ?? ''} onChange={set} step={1} min={0} max={line.limit} invalid={wrong} disabled={busy || !line.limit} className="w-32" ariaLabel={`Cajas de ${line.sku} a trasladar`} ariaDescribedBy={`move-limit-${line.variantId}`} />
                                    <span id={`move-limit-${line.variantId}`} className={`text-sm tabular-nums ${wrong ? 'text-destructive' : 'text-muted-foreground'}`}>de {line.limit}{reserved > 0 ? ` · ${reserved === 1 ? '1 reservada' : `${reserved} reservadas`} para pedidos` : ''}</span>
                                    <Button type="button" size="sm" variant="ghost" disabled={busy || !line.limit} onClick={() => set(String(line.limit))} aria-label={`Trasladar todas las cajas de ${line.sku}`}>Todas</Button>
                                </span>
                            </li>;
                        })}</ul>
                        {selection.unscanned > 0 && <p className="max-w-[75ch] text-sm" data-unscanned>{selection.unscanned === 1 ? '1 caja no está escaneada' : `${selection.unscanned} cajas no están escaneadas`}: se {selection.unscanned === 1 ? 'registrará la que lleva' : 'registrarán las que llevan'} más tiempo en ese lugar. Como solo te llevas una parte, lee las cajas que tomas para que cada una quede registrada donde está.</p>}
                    </>}
                {withoutQr > 0 && <p className="text-sm text-muted-foreground">{from!.shelf.code} tiene además {withoutQr === 1 ? '1 par sin QR' : `${withoutQr} pares sin QR`}. Dáselo en «Ingresos con QR» para trasladarlo.</p>}
            </fieldset>
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:max-w-3xl">
                <label className="text-sm">Motivo<select className={`${fieldClass} mt-1`} value={reason} onChange={event => setReason(event.target.value as MoveReason | '')} required disabled={busy} data-move-reason>
                    <option value="">Elige el motivo</option>{MOVE_REASONS.map(code => <option key={code} value={code}>{MOVE_REASON_LABEL[code]}</option>)}
                </select></label>
                {reason === 'OTRO' && <label className="text-sm">Cuál es el motivo<input className={`${fieldClass} mt-1`} value={otherReason} onChange={event => setOtherReason(event.target.value)} required minLength={MIN_OTHER_REASON} maxLength={MAX_OTHER_REASON} disabled={busy} autoFocus /></label>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border bg-muted/30 p-4" data-move-summary>
                <p aria-live="polite" className="min-w-0 flex-1 basis-56 text-sm">{ready && selection.codes.length && !missing ? <><strong className="text-2xl font-semibold tabular-nums">{boxesText(selection.codes.length)}</strong> de {spotText(from!)} a {spotText(to!)}</> : missing}</p>
                <Button type="submit" aria-busy={busy || undefined}>{busy ? 'Trasladando…' : 'Trasladar'}</Button>
            </div>
        </form>;
    return <Card data-move-boxes><CardHeader><CardTitle>Trasladar entre perchas</CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="max-w-[75ch] text-sm text-muted-foreground">Mueve cajas de un lugar a otro, en la misma percha o en otra. Cada caja conserva su QR y el total de existencias no cambia.</p>
        {body}
    </CardContent></Card>;
}

/** Percha (en miniatura o por el buscador) y, dentro de ella, el cuadro del nivel y la columna. */
function SpotPicker({ id, title, shelves, cells, spot, pendingOf, onChange, loose = false, warning }: {
    id: string; title: string; shelves: Shelf[]; cells: ShelfCell[]; spot: Spot | null;
    pendingOf: (shelf: Shelf) => ShelfPendingCount[];
    onChange: (spot: Spot | null) => void;
    /** Ofrece las cajas que están en la percha sin posición elegida. */
    loose?: boolean;
    warning?: string;
}) {
    const choose = (shelf: Shelf | null) => onChange(shelf && { shelf, place: onlyPlace(shelf) });
    const own = (shelf: Shelf) => cells.filter(cell => cell.shelfId === shelf.id);
    const withoutPlace = spot ? shelfDiagram(spot.shelf, own(spot.shelf)).loose : 0;
    const pick = (place: Place) => spot && onChange({ shelf: spot.shelf, place: samePlace(spot.place, place) ? null : place });
    return <section aria-labelledby={`${id}-title`} className={`flex min-w-0 flex-col gap-3 rounded-lg border p-4 ${spot?.place ? 'border-primary/50' : ''}`} data-move-spot={id}>
        <h3 id={`${id}-title`} className="text-base font-semibold">{title}{spot?.place && <span className="font-normal text-muted-foreground"> · {spot.shelf.code}{positionText(spot.place) ? `, ${positionText(spot.place)}` : ', sin posición'}</span>}</h3>
        {spot ? <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>Percha <strong>{spot.shelf.code}</strong> · {layoutSummary(spot.shelf)}</span>
                <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Cambiar de percha</Button></div>
            <ShelfDiagram layout={spot.shelf} cells={own(spot.shelf)} pending={pendingOf(spot.shelf)} onPick={pick} picked={spot.place} />
            {loose && withoutPlace > 0 && <Button type="button" size="sm" variant="outline" className="self-start" aria-pressed={spot.place?.level === null} onClick={() => pick({ level: null, column: null })}>Sin posición: {boxesText(withoutPlace)}</Button>}
            {warning ? <p role="alert" className="text-sm text-destructive">{warning}</p> : !spot.place && <p className="text-sm text-muted-foreground">Pulsa el cuadro del nivel y la columna. El nivel 1 es el de abajo.</p>}
        </> : <>
            <div className="min-w-0"><label className="block text-sm" htmlFor={id}>Buscar la percha</label><ShelfPicker id={id} shelves={shelves} value={null} onChoose={choose} /></div>
            <ul className="grid max-h-[28rem] grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3 overflow-y-auto p-1 [scrollbar-width:thin]" aria-label={`${title}: perchas`}>{shelves.map(shelf => {
                const count = own(shelf).reduce((sum, cell) => sum + cell.pairs, 0);
                return <li key={shelf.id} className="flex"><button type="button" onClick={() => choose(shelf)} aria-label={`Percha ${shelf.code}: ${layoutSummary(shelf)}, ${boxesText(count)}`} data-move-shelf={shelf.code}
                    className="flex w-full flex-col gap-2 rounded-md border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none">
                    <span className="flex w-full items-baseline justify-between gap-2"><span className="font-semibold">{shelf.code}</span><span className="text-xs text-muted-foreground">{boxesText(count)}</span></span>
                    <span className="mt-auto block w-full"><ShelfDiagram layout={shelf} cells={own(shelf)} compact /></span>
                </button></li>;
            })}</ul>
        </>}
    </section>;
}
