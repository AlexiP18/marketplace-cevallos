import { api, Button, Card, CardContent, CardHeader, CardTitle, usePermissions } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { scanOk, scanRejected } from '../../shared/dashboard/scan-feedback';
import { LabelSheetsDialog } from './label-sheets-dialog';
import { labelSheets, orderKeyOf, orderName, type LabelSheet } from './pending-reception';
import { pendingAt, targetKey, type PlacementTarget } from './placement-queue';
import type { PlacementQueue } from './placement-save';
import { ProductSummary } from './product-info';
import { useRefreshPairs } from './use-refresh-pairs';
import {
    fieldClass, messageOf, newRequestKey, receiptsQuery, relocationTasksQuery, reprintSearch, serializationQuery, serializeMutation, shelfFromInput, shelfMapQuery, shelvesQuery, useWarehouseQuery,
    type ReceiptRecord, type ReceiptResult, type ReceptionStock, type RelocationTask, type SerializationRow, type Shelf, type ShelfCell,
} from './warehouse-queries';
import { isSimpleShelf, layoutSummary, levelColumns, positionText, type ShelfPosition } from '../shelf-layout';
import { ShelfDiagram } from './shelf-diagram';
import { ShelfPicker } from './shelf-picker';

/** Enlace a Etiquetas que imprime los QR ya emitidos de un ingreso. ECOMM-223: `reprint` incluye los ya impresos (administrador). */
export function ReprintLink({ receipt, children, reprint = false }: { receipt: { labelBatchId: string; variantId: string; pairs: number }; children: string; reprint?: boolean }) {
    return <Link to="/etiquetas" search={reprintSearch(receipt, reprint) as never} className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline underline-offset-2">{children}</Link>;
}

/** Aviso tras una serialización, con el enlace para imprimir sus etiquetas. */
export function ReceiptNotice({ result, onClose }: { result: ReceiptResult; onClose: () => void }) {
    if (!result.labelBatchId || !result.pairs) return null;
    const receipt = { labelBatchId: result.labelBatchId, variantId: result.variantId, pairs: result.pairs };
    const count = result.pairs === 1 ? '1 par con QR registrado' : `${result.pairs} pares con QR registrados`;
    return <div role="status" className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
        <p><strong>{result.repeated ? 'Este ingreso ya estaba registrado; no se volvió a sumar.' : `${count}.`}</strong> Están en {result.shelfCode}.</p>
        <div className="flex flex-wrap items-center gap-3"><ReprintLink receipt={receipt}>Imprimir etiquetas de este ingreso</ReprintLink><Button type="button" size="sm" variant="ghost" onClick={onClose}>Cerrar aviso</Button></div>
    </div>;
}

/**
 * ECOMM-214: pasos que faltan para vender los pares de un ingreso. ECOMM-216: un ingreso puede traer varias variantes;
 * `sheets` son sus hojas de etiquetas. ECOMM-221: ubicar se hace desde su orden, cuando ya tiene etiquetas.
 */
export function ReceiptSteps({ pairs, sheets, onClose, onOpenOrder }: { pairs: number; sheets: LabelSheet[]; onClose: () => void; onOpenOrder: () => void }) {
    const [choosing, setChoosing] = useState(false);
    const one = pairs === 1;
    const steps = [
        { title: 'Genera las etiquetas y pégalas en las cajas.', action: sheets.length === 1
            ? <Button size="sm" render={<Link to="/etiquetas" search={sheets[0].search as never} />}>Generar etiquetas</Button>
            : <Button type="button" size="sm" onClick={() => setChoosing(true)}>Generar etiquetas</Button> },
        { title: 'Ubica las cajas desde su orden de ingreso.', action: <Button type="button" size="sm" variant="outline" onClick={onOpenOrder}>Ver la orden</Button> },
    ];
    return <div role="status" className="space-y-3 rounded-md border border-primary/40 bg-primary/5 p-4 text-sm" data-receipt-steps>
        <p><strong>{one ? '1 par con QR registrado.' : `${pairs} pares con QR registrados.`}</strong> {one ? 'Está en recepción y no se vende' : 'Están en recepción y no se venden'} hasta completar estos pasos:</p>
        <ol className="space-y-2">{steps.map((step, index) => <li key={step.title} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-2"><span className="min-w-0 flex-1 basis-56"><span className="font-semibold tabular-nums">{index + 1}.</span> {step.title}</span>{step.action}</li>)}</ol>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>Cerrar aviso</Button>
        {choosing && <LabelSheetsDialog sheets={sheets} onClose={() => setChoosing(false)} />}
    </div>;
}

/**
 * ECOMM-200 y ECOMM-205: ubicar cajas escaneando. Primero la percha (su QR, su código o, desde ECOMM-206, la lista con
 * buscador), luego el nivel y la columna si la percha los tiene, y después el QR de cada caja: todas van a esa posición
 * hasta cambiarla. Funciona con la cámara, con un lector USB o Bluetooth (que teclea el código y Enter) o tecleando.
 * ECOMM-214: las cajas leídas esperan en `queue` hasta guardar. ECOMM-216: el nivel y la columna se eligen en el dibujo de
 * la percha, que suma cada caja al leerla.
 */
export function PairPlacementCard({ queue, presetCode, onPresetUsed, active = true }: { queue: PlacementQueue; presetCode?: string; onPresetUsed?: () => void; active?: boolean }) {
    const { data: shelvesData } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const shelves = (shelvesData?.warehouseShelves ?? []).filter(shelf => shelf.active);
    const { data: mapData } = useWarehouseQuery<{ warehouseShelfMap: { shelves: Shelf[]; cells: ShelfCell[] } }>('warehouse-shelf-map', shelfMapQuery);
    const pairInput = useRef<HTMLInputElement>(null);
    const shelfInput = useRef<HTMLInputElement>(null);
    const positionStep = useRef<HTMLFieldSetElement>(null);
    const [shelfText, setShelfText] = useState('');
    const [shelf, setShelf] = useState<Shelf | null>(null);
    const [level, setLevel] = useState('');
    const [column, setColumn] = useState('');
    const [pair, setPair] = useState('');
    const [error, setError] = useState('');
    const columns = shelf && level ? levelColumns(shelf, Number(level)) : 0;
    const simple = shelf ? isSimpleShelf(shelf) : false;
    const positionReady = Boolean(shelf) && (simple || shelf!.levels === 1 && !columns || (Boolean(level) && (!columns || Boolean(column))));

    useEffect(() => {
        if (!presetCode) return;
        setPair(presetCode);
        onPresetUsed?.();
        (shelf ? pairInput : shelfInput).current?.focus();
    }, [presetCode]);

    function chooseShelf(value = shelfText) {
        const found = shelfFromInput(shelves, value);
        setError('');
        if (!found) { setError('No hay una percha activa con ese código en este almacén. Lee el QR de la etiqueta de la percha o búscala en la lista.'); return; }
        pickShelf(found);
    }
    function pickShelf(found: Shelf) {
        setError('');
        setShelf(found); setShelfText(found.code); setColumn('');
        setLevel(found.levels === 1 ? '1' : '');
        // Con niveles, se elige la posición en el dibujo; si no, se pasa directo a las cajas. El foco va al grupo y no a un
        // cuadro: el Enter con que termina una pistola elegiría ese lugar.
        window.setTimeout(() => (found.levels > 1 || levelColumns(found, 1) ? positionStep : pairInput).current?.focus(), 50);
    }
    function pickPosition(position: ShelfPosition) {
        setLevel(String(position.level ?? '')); setColumn(position.column ? String(position.column) : '');
        window.setTimeout(() => pairInput.current?.focus({ preventScroll: true }), 0);
    }
    function changeShelf() {
        setShelf(null); setShelfText(''); setLevel(''); setColumn(''); setError('');
        window.setTimeout(() => shelfInput.current?.focus(), 0);
    }

    const onShelfKey = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter') { event.preventDefault(); chooseShelf(); } };
    const target = shelf && positionReady ? { shelf: shelf.scanCode, shelfCode: shelf.code, level: level ? Number(level) : null, column: column ? Number(column) : null } : null;
    const cells = (mapData?.warehouseShelfMap.cells ?? []).filter(cell => cell.shelfId === shelf?.id);
    const pending = shelf ? pendingAt(queue.boxes, shelf.code) : [];
    const where = shelf && positionReady ? `${shelf.code}${level ? ` · ${positionText({ level: Number(level), column: column ? Number(column) : null })}` : ''}` : '';

    return <div data-pair-placement className="space-y-3">
            {!shelf ? <fieldset className="space-y-2" data-shelf-step><legend className="text-sm font-medium">1. Percha</legend>
                <p className="text-xs text-muted-foreground">Lee su etiqueta (QR o código de barras), escribe su código o búscala en la lista.</p>
                <div className="grid items-start gap-3 lg:grid-cols-2">
                    <div className="min-w-0 space-y-1"><label className="block text-sm" htmlFor="pair-shelf">QR, código de barras o código</label>
                        <div className="flex flex-wrap items-start gap-2"><input id="pair-shelf" ref={shelfInput} className={`${fieldClass} min-w-0 flex-1 basis-40`} value={shelfText} onChange={event => setShelfText(event.target.value)} onKeyDown={onShelfKey} placeholder="QR, código de barras o P-A01" autoComplete="off" />
                            <Button type="button" variant="outline" onClick={() => chooseShelf()}>Usar esta percha</Button></div>
                        {active && <CodeScanner manual={false} label="Leer la percha con la cámara" onCode={code => { setShelfText(code); chooseShelf(code); return true; }} closeOnSuccess />}</div>
                    <div className="min-w-0"><label className="block text-sm" htmlFor="pair-shelf-list">Lista de perchas</label>
                        <ShelfPicker id="pair-shelf-list" shelves={shelves} value={null} onChoose={found => { if (found) pickShelf(found); }} /></div>
                </div></fieldset>
            : <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2 text-sm" data-chosen-shelf>
                <span>Percha <strong>{shelf.code}</strong>{shelf.description ? ` · ${shelf.description}` : ''} · {layoutSummary(shelf)}</span>
                <Button type="button" size="sm" variant="ghost" onClick={changeShelf}>Cambiar de percha</Button></div>}
            {shelf && !simple && <fieldset ref={positionStep} tabIndex={-1} className="min-w-0 space-y-2 outline-none" data-shelf-position><legend className="mb-1 text-sm font-medium">2. Posición en {shelf.code}</legend>
                <p className="text-xs text-muted-foreground">{where ? 'Pulsa otro cuadro para cambiar de lugar. Cada caja que lees se suma en su cuadro.' : 'Pulsa el cuadro del nivel y la columna donde dejas las cajas. El nivel 1 es el de abajo.'}</p>
                <ShelfDiagram layout={shelf} cells={cells} pending={pending} onPick={pickPosition} picked={positionReady ? { level: Number(level), column: column ? Number(column) : null } : null} />
            </fieldset>}
            {shelf && simple && <ShelfDiagram layout={shelf} cells={cells} pending={pending} />}
            {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
            <div hidden={!shelf}><PairScanner id="pair-code" queue={queue} label={`${simple ? '2' : '3'}. Etiqueta de cada caja${positionReady ? ` · van a ${where}` : ''}`} target={target} waiting="Elige primero el lugar en el dibujo de la percha."
                value={pair} onChange={setPair} inputRef={pairInput} active={active} /></div>
    </div>;
}

const TYPING = 'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="listbox"]';
/**
 * ECOMM-216: una pistola teclea el código donde esté el foco. Si no está en un campo (tras pulsar un cuadro o «Guardar»),
 * la primera tecla lo lleva al campo de lectura y el código entra completo. No toca los atajos ni lo que se escribe en
 * otro campo o en otro diálogo.
 */
function useScannerKeys(inputRef: RefObject<HTMLInputElement | null>, enabled: boolean) {
    useEffect(() => {
        if (!enabled) return;
        const onKey = (event: globalThis.KeyboardEvent) => {
            const input = inputRef.current;
            if (!input || input.disabled || event.defaultPrevented || event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.altKey || event.metaKey) return;
            const from = event.target;
            if (!(from instanceof HTMLElement) || from.closest(TYPING)) return;
            if (from !== document.body && !input.closest('[role="dialog"]')?.contains(from)) return;
            input.focus({ preventScroll: true });
        };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, [enabled, inputRef]);
}

/**
 * ECOMM-211: lectura de cajas para una posición ya elegida; la usan el modal «Ubicar cajas escaneando» y el detalle de
 * la percha. El campo se vacía al leer. La cámara sigue abierta entre cajas y marca en rojo la que no corresponde. Al
 * cambiar de destino se cierra: si siguiera apuntando a la última caja, la pasaría sola al lugar nuevo.
 * ECOMM-214: leer agrega la caja a `queue`; debajo queda solo la última lectura, que se quita sola.
 */
export function PairScanner({ id, label, queue, target, waiting, value, onChange, inputRef, active = true }: {
    id: string; label: string;
    queue: PlacementQueue;
    /** Destino de las cajas; `null` mientras falta elegir la posición. */
    target: PlacementTarget | null;
    waiting?: string;
    value: string; onChange: (value: string) => void;
    inputRef: RefObject<HTMLInputElement | null>;
    active?: boolean;
}) {
    const lastByCamera = useRef('');
    const { last } = queue;
    useScannerKeys(inputRef, active && Boolean(target));
    function place(raw: string): Promise<boolean> {
        const code = raw.trim();
        if (!target || !code) { inputRef.current?.focus(); return Promise.resolve(false); }
        return queue.stage(code, target);
    }
    /** Mientras la caja recién leída sigue frente a la cámara, no se vuelve a leer. */
    async function placeByCamera(code: string) {
        const read = `${target ? targetKey(target) : ''}|${code}`;
        if (lastByCamera.current === read) return undefined;
        const placed = await place(code);
        if (placed) lastByCamera.current = read;
        return placed;
    }
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!target || !value.trim()) { inputRef.current?.focus(); return; }
        void place(value).then(ok => ok ? scanOk() : scanRejected());
        onChange('');
        inputRef.current?.focus();
    };

    return <div className="space-y-3" data-pair-scanner>
        <form onSubmit={submit} className="space-y-1"><label className="block text-sm font-medium" htmlFor={id}>{label}</label>
            <p className="text-xs text-muted-foreground" id={`${id}-hint`}>Lee el QR o el código de barras de la etiqueta de la caja, con cámara, pistola o teclado. Las cajas leídas esperan en la lista hasta que pulses «Guardar».</p>
            <div className="flex flex-wrap items-start gap-2"><input id={id} ref={inputRef} className={`${fieldClass} min-w-0 flex-1 basis-48`} value={value} onChange={event => onChange(event.target.value)} placeholder="QR o código de barras de la caja" autoComplete="off" disabled={!target} aria-describedby={`${id}-hint`} />
                <Button type="submit" variant="outline" aria-busy={queue.reading || undefined} disabled={!target}>{queue.reading ? 'Leyendo…' : 'Agregar caja'}</Button></div>
            {!target && waiting && <p className="text-xs text-muted-foreground">{waiting}</p>}
        </form>
        {active && target && <CodeScanner key={targetKey(target)} manual={false} continuous label="Leer cajas con la cámara" hint="Apunta a la etiqueta de cada caja, una tras otra" rejectedText={last?.error} onCode={placeByCamera} />}
        <div aria-live="polite">{last && (last.error
            ? <p key={last.id} className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm" data-last-reading="error"><span className="font-medium">{last.text}:</span> {last.error}</p>
            : <div key={last.id} className="space-y-2 rounded-md border bg-background p-2 text-sm" data-last-reading="ok"><p className="font-medium">{last.text}</p>{last.box && <ProductSummary product={last.box.product} sku={last.box.sku} />}</div>)}</div>
    </div>;
}

/**
 * ECOMM-205: cajas que volvieron a la percha al cancelarse su pedido. Se siguen vendiendo en su percha, pero alguien
 * debe dejarlas en su lugar: «Ubicar» pone su QR en la tarjeta de ubicación.
 */
export function RelocationTasksCard({ onPlace }: { onPlace: (code: string) => void }) {
    const { data, error } = useWarehouseQuery<{ warehouseRelocationTasks: RelocationTask[] }>('warehouse-relocation', relocationTasksQuery);
    const tasks = data?.warehouseRelocationTasks ?? [];
    if (error) return <p role="alert" className="text-sm text-destructive">No se pudieron cargar las cajas por reubicar.</p>;
    if (!tasks.length) return null;
    return <Card data-relocation-tasks><CardHeader><CardTitle>Por reubicar ({tasks.length})</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="max-w-[65ch] text-sm text-muted-foreground">Estas cajas se liberaron de pedidos cancelados. Siguen a la venta en su percha, pero pueden estar en la zona de despacho: déjalas en su lugar y escanéalas. Alistamiento avisa si un pedido pide una de ellas.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Caja</th><th className="p-2">Registrada en</th><th className="p-2">Pedido cancelado</th><th className="p-2">Desde</th><th className="p-2">Acción</th></tr></thead>
            <tbody>{tasks.map(task => <tr key={task.code} className="border-t"><td className="p-2"><span className="font-medium [overflow-wrap:anywhere]">{task.sku}</span><br /><span className="font-mono text-xs">…{task.code.slice(-8)}</span></td>
                <td className="p-2">{task.shelfCode}{task.position ? ` ${task.position}` : ''}</td><td className="p-2">{task.orderCode || '-'}</td>
                <td className="p-2 whitespace-nowrap">{new Date(task.since).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td className="p-2"><Button type="button" size="sm" variant="outline" onClick={() => onPlace(task.code)}>Ubicar</Button></td></tr>)}</tbody></table></div>
    </CardContent></Card>;
}

const RECEIPTS_PAGE = 30;
/** ECOMM-200: ingresos recientes con sus pares ubicados y el enlace para imprimir de nuevo sus etiquetas (mismos QR). */
export function RecentReceiptsCard() {
    // ECOMM-221: las etiquetas se reimprimen desde aquí, así que se puede llegar hasta la primera orden.
    const [take, setTake] = useState(RECEIPTS_PAGE);
    const admin = usePermissions().hasPermissions(['UpdateSeller']);
    const { data: current, error, isLoading } = useWarehouseQuery<{ warehouseReceipts: { receipts: ReceiptRecord[]; inReception: ReceptionStock[] } }>('warehouse-receipts', receiptsQuery, { take });
    // Al pedir más, las que ya se ven no desaparecen mientras llegan las otras.
    const shown = useRef(current);
    if (current) shown.current = current;
    const data = current ?? shown.current;
    const receipts = data?.warehouseReceipts.receipts ?? [];
    // Cada orden es una sola fila; con varias variantes, se despliega.
    const entries = [...receipts.reduce((map, receipt) => { const key = orderKeyOf(receipt); return map.set(key, [...(map.get(key) ?? []), receipt]); }, new Map<string, ReceiptRecord[]>())];
    if (error) return <p role="alert" className="text-sm text-destructive">No se pudieron cargar los ingresos.</p>;
    if (isLoading && !data) return <p className="text-sm text-muted-foreground" aria-busy="true">Cargando ingresos…</p>;
    if (!receipts.length) return <Card><CardHeader><CardTitle>Ingresos con QR</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Todavía no hay ingresos. Registra uno en «Ingreso del taller» o en Gestionar variantes, y aquí podrás imprimir sus etiquetas.</p></CardContent></Card>;
    return <Card><CardHeader><CardTitle>Ingresos con QR</CardTitle></CardHeader><CardContent className="space-y-3">
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Orden</th><th className="p-2">Producto</th><th className="p-2">Tipo</th><th className="p-2 text-right">Pares</th><th className="p-2 text-right">En percha</th><th className="p-2">Etiquetas</th></tr></thead>
            {entries.map(([key, rows]) => rows.length > 1 || rows[0].groupName ? <ReceiptGroupRows key={key} rows={rows} admin={admin} /> : <tbody key={key}><ReceiptRow receipt={rows[0]} admin={admin} /></tbody>)}</table></div>
        {entries.length >= take && <Button type="button" variant="outline" size="sm" aria-busy={isLoading || undefined} onClick={() => { if (!isLoading) setTake(value => Math.min(1000, value + RECEIPTS_PAGE)); }}>{isLoading ? 'Cargando…' : 'Mostrar órdenes anteriores'}</Button>}
    </CardContent></Card>;
}

const dateTime = (value: string) => new Date(value).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
/** Pares del ingreso que siguen existiendo: sin los rechazados o anulados. */
const livePairs = (receipt: ReceiptRecord) => receipt.quantity - receipt.annulled;
const sumOf = (rows: ReceiptRecord[], value: (row: ReceiptRecord) => number) => rows.reduce((sum, row) => sum + value(row), 0);

function ReceiptPairs({ rows }: { rows: ReceiptRecord[] }) {
    const annulled = sumOf(rows, row => row.annulled);
    return <><td className="p-2 text-right align-top tabular-nums">{sumOf(rows, row => row.quantity)}{annulled > 0 && <span className="block text-xs text-muted-foreground">{annulled === 1 ? '1 anulado' : `${annulled} anulados`}</span>}</td>
        <td className="p-2 text-right align-top tabular-nums">{sumOf(rows, row => row.located)} de {sumOf(rows, livePairs)}</td></>;
}

/**
 * ECOMM-223: «Imprimir» lleva las cajas cuya etiqueta nunca se imprimió. Lo ya impreso solo lo reimprime el administrador,
 * y cada reimpresión queda registrada.
 */
function PrintLinks({ receipt, admin }: { receipt: ReceiptRecord; admin: boolean }) {
    const live = livePairs(receipt);
    if (live <= 0) return <span className="text-muted-foreground">Rechazado</span>;
    const batch = { labelBatchId: receipt.labelBatchId, variantId: receipt.variantId };
    return <span className="flex flex-wrap gap-x-3">
        {receipt.unprinted > 0 && <ReprintLink receipt={{ ...batch, pairs: receipt.unprinted }}>{receipt.unprinted < live ? `Imprimir ${receipt.unprinted} sin etiqueta` : 'Imprimir'}</ReprintLink>}
        {receipt.unprinted < live && (admin ? <ReprintLink receipt={{ ...batch, pairs: live }} reprint>Reimprimir</ReprintLink> : <span className="text-muted-foreground">Impresas</span>)}
    </span>;
}

function ReceiptRow({ receipt, nested = false, admin }: { receipt: ReceiptRecord; nested?: boolean; admin: boolean }) {
    return <tr className="border-t"><td className={`p-2 align-top ${nested ? 'pl-8' : ''}`}>{!nested && <span className="block font-medium whitespace-nowrap">{orderName(receipt)}</span>}<span className={nested ? undefined : 'text-xs text-muted-foreground'}>{dateTime(receipt.createdAt)}</span></td><td className="p-2"><ProductSummary product={receipt.product} sku={receipt.sku} /></td><td className="p-2 align-top">{receipt.kind === 'INGRESO' ? 'Ingreso' : 'Serialización'}</td><ReceiptPairs rows={[receipt]} />
        <td className="p-2 align-top"><PrintLinks receipt={receipt} admin={admin} />
            {/* ECOMM-205: cada impresión queda registrada con quién y cuándo. */}
            {receipt.prints > 0 && <span className="block text-xs text-muted-foreground">{receipt.prints === 1 ? 'Impresa 1 vez' : `Impresa ${receipt.prints} veces`}{receipt.lastPrintedAt ? `; última ${dateTime(receipt.lastPrintedAt)}${receipt.lastPrintedBy ? ` por ${receipt.lastPrintedBy}` : ''}` : ''}</span>}</td></tr>;
}

/** Enlace directo si es una hoja; con varias, abre la lista. */
function SheetsLink({ sheets, className, onChoose, children }: { sheets: LabelSheet[]; className: string; onChoose: (sheets: LabelSheet[]) => void; children: string }) {
    return sheets.length === 1 ? <Link to="/etiquetas" search={sheets[0].search as never} className={className}>{children}</Link> : <button type="button" className={className} onClick={() => onChoose(sheets)}>{children}</button>;
}

/** ECOMM-212 y ECOMM-221: orden con varias variantes: sus totales y un enlace de etiquetas para todas; se despliega para verlas. */
function ReceiptGroupRows({ rows, admin }: { rows: ReceiptRecord[]; admin: boolean }) {
    const [open, setOpen] = useState(false);
    const [choosing, setChoosing] = useState<LabelSheet[] | null>(null);
    // ECOMM-223: «Imprimir» lleva lo que nunca se imprimió; «Reimprimir todo», solo del administrador, todo lo vigente.
    const unprinted = sumOf(rows, row => row.unprinted);
    const live = sumOf(rows, livePairs);
    const sheetsOf = (reprint: boolean) => labelSheets(rows.map(row => ({ labelBatchId: row.labelBatchId, variantId: row.variantId, pairs: reprint ? livePairs(row) : row.unprinted, product: row.product, sku: row.sku })), false, '', reprint);
    const products = [...new Map(rows.map(row => [row.product?.productId ?? row.sku, row.product?.productName || row.sku])).values()];
    const linkClass = 'inline-flex min-h-6 items-center text-sm font-medium text-primary underline underline-offset-2';
    return <tbody data-receipt-group={rows[0].groupId}>
        <tr className="border-t bg-muted/30"><td className="p-2 align-top"><span className="block font-medium [overflow-wrap:anywhere]">{orderName(rows[0])}</span><span className="text-xs text-muted-foreground">{dateTime(rows[0].createdAt)}</span></td>
            <td className="p-2 align-top"><button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="inline-flex min-h-6 items-center gap-1.5 text-left font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><ChevronRight className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} aria-hidden="true" />{products.slice(0, 2).join(' y ')}{products.length > 2 ? ` y ${products.length - 2} más` : ''}</button><span className="block pl-5.5 text-xs text-muted-foreground">{rows.length === 1 ? '1 variante' : `${rows.length} variantes`}</span></td>
            <td className="p-2 align-top">{rows[0].groupName ? 'Unificada' : rows[0].kind === 'INGRESO' ? 'Ingreso' : 'Serialización'}</td><ReceiptPairs rows={rows} />
            <td className="p-2 align-top">{live <= 0 ? <span className="text-muted-foreground">Rechazado</span> : <span className="flex flex-wrap gap-x-3">
                {unprinted > 0 && <SheetsLink sheets={sheetsOf(false)} className={linkClass} onChoose={setChoosing}>{unprinted < live ? `Imprimir ${unprinted} sin etiqueta` : 'Imprimir todo'}</SheetsLink>}
                {unprinted < live && (admin ? <SheetsLink sheets={sheetsOf(true)} className={linkClass} onChoose={setChoosing}>Reimprimir todo</SheetsLink> : <span className="text-muted-foreground">Impresas</span>)}
            </span>}{choosing && <LabelSheetsDialog sheets={choosing} onClose={() => setChoosing(null)} />}</td></tr>
        {open && rows.map(row => <ReceiptRow key={row.id} receipt={row} nested admin={admin} />)}
    </tbody>;
}

/**
 * ECOMM-200: existencias de perchas sin QR por par (stock anterior a la serialización). «Dar QR» crea los pares sin
 * mover stock; después se imprimen sus etiquetas y se pegan en las cajas de esa percha.
 */
export function SerializationCard() {
    const refresh = useRefreshPairs();
    const { data } = useWarehouseQuery<{ warehouseSerializationPending: SerializationRow[] }>('warehouse-serialization', serializationQuery);
    const rows = data?.warehouseSerializationPending ?? [];
    const keys = useRef(new Map<string, string>());
    const [busyRow, setBusyRow] = useState('');
    const [error, setError] = useState('');
    const [done, setDone] = useState<ReceiptResult | null>(null);
    if (!rows.length && !done) return null;
    const pendingPairs = rows.reduce((sum, row) => sum + Math.max(0, row.pending), 0);

    async function serialize(row: SerializationRow, quantity: number) {
        const id = `${row.shelfId}:${row.variantId}`;
        if (busyRow) return;
        if (!keys.current.has(id)) keys.current.set(id, newRequestKey());
        setBusyRow(id); setError(''); setDone(null);
        try {
            const result = (await api.mutate(serializeMutation, { input: { shelfId: row.shelfId, variantId: row.variantId, quantity, requestKey: keys.current.get(id) } }) as { serializeWarehouseStock: ReceiptResult }).serializeWarehouseStock;
            keys.current.delete(id);
            setDone(result);
            await refresh();
        } catch (cause) { setError(messageOf(cause)); } finally { setBusyRow(''); }
    }

    return <Card><CardHeader><CardTitle>Pares sin QR</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{pendingPairs > 0 ? `${pendingPairs} pares en perchas todavía no tienen QR propio. Cuenta la percha, dales QR, imprime sus etiquetas y pégalas en las cajas.` : 'Todos los pares ubicados tienen QR.'} Dar QR no mueve stock.</p>
        {done && <ReceiptNotice result={done} onClose={() => setDone(null)} />}
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        {!!rows.length && <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Percha</th><th className="p-2">Variante</th><th className="p-2 text-right">Existencias</th><th className="p-2 text-right">Con QR</th><th className="p-2 text-right">Sin QR</th><th className="p-2">Acción</th></tr></thead>
            <tbody>{rows.map(row => {
                const id = `${row.shelfId}:${row.variantId}`;
                return <tr key={id} className="border-t"><td className="p-2 font-medium">{row.shelfCode}</td><td className="p-2"><span className="font-medium">{row.sku}</span><br />{row.variantName}</td><td className="p-2 text-right">{row.onHand}</td><td className="p-2 text-right">{row.serialized}</td>
                    <td className="p-2 text-right">{row.pending >= 0 ? row.pending : `Sobran ${-row.pending} QR`}</td>
                    <td className="p-2">{row.pending > 0
                        ? <Button type="button" size="sm" variant="outline" aria-busy={busyRow === id} onClick={() => void serialize(row, Math.min(row.pending, 1000))}>{busyRow === id ? 'Creando…' : `Dar QR a ${Math.min(row.pending, 1000)}`}</Button>
                        : <span className="text-xs text-muted-foreground">Revisa el conteo de la percha.</span>}</td></tr>;
            })}</tbody></table></div>}
    </CardContent></Card>;
}
