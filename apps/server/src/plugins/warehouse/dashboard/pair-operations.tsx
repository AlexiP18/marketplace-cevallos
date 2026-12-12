import { api, Button, Card, CardContent, CardHeader, CardTitle, useChannel, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import {
    fieldClass, messageOf, newRequestKey, placePairMutation, receiptsQuery, relocationTasksQuery, reprintSearch, serializationQuery, serializeMutation, shelfFromInput, shelvesQuery, useWarehouseQuery,
    type PairPlacement, type ReceiptRecord, type ReceiptResult, type ReceptionStock, type RelocationTask, type SerializationRow, type Shelf,
} from './warehouse-queries';
import { isSimpleShelf, layoutSummary, levelColumns, positionText } from '../shelf-layout';
import { ShelfPicker } from './shelf-picker';

/** Consultas que cambian cuando un par cambia de ubicación o se crea un ingreso. */
export const PAIR_QUERY_KEYS = ['warehouse-inventory', 'warehouse-shelves', 'warehouse-kardex', 'warehouse-receipts', 'warehouse-serialization', 'warehouse-picking', 'warehouse-relocation', 'warehouse-shelf-map', 'warehouse-shelf-products', 'warehouse-pairs'];

export function useRefreshPairs() {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    return () => Promise.all(PAIR_QUERY_KEYS.map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
}

/** Enlace a Etiquetas que imprime los QR ya emitidos de un ingreso. */
export function ReprintLink({ receipt, children }: { receipt: { labelBatchId: string; variantId: string; pairs: number }; children: string }) {
    return <Link to="/etiquetas" search={reprintSearch(receipt) as never} className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline underline-offset-2">{children}</Link>;
}

/** Aviso tras un ingreso o una serialización, con el enlace para imprimir sus etiquetas. */
export function ReceiptNotice({ result, onClose }: { result: ReceiptResult; onClose: () => void }) {
    if (!result.labelBatchId || !result.pairs) return null;
    const inReception = result.shelfCode === 'RECEPCION';
    return <div role="status" className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
        <p><strong>{result.repeated ? 'Este ingreso ya estaba registrado; no se volvió a sumar.' : `${result.pairs} pares con QR registrados.`}</strong>{' '}
            {inReception ? 'Están en recepción y todavía no se venden: imprime sus etiquetas y ubica cada par escaneando la percha y la etiqueta de la caja.' : `Están en ${result.shelfCode}.`}</p>
        <div className="flex flex-wrap items-center gap-3"><ReprintLink receipt={{ labelBatchId: result.labelBatchId, variantId: result.variantId, pairs: result.pairs }}>Imprimir etiquetas de este ingreso</ReprintLink><Button type="button" size="sm" variant="ghost" onClick={onClose}>Cerrar aviso</Button></div>
    </div>;
}

/**
 * ECOMM-200 y ECOMM-205: ubicar cajas escaneando. Primero la percha (su QR, su código o, desde ECOMM-206, la lista con
 * buscador), luego el nivel y la columna si la percha los tiene, y después el QR de cada caja: todas van a esa posición
 * hasta cambiarla. Funciona con la cámara, con un lector USB o Bluetooth (que teclea el código y Enter) o tecleando.
 */
export function PairPlacementCard({ presetCode, onPresetUsed, active = true }: { presetCode?: string; onPresetUsed?: () => void; /** ECOMM-209: con la pestaña oculta, la cámara se apaga. */ active?: boolean }) {
    const refresh = useRefreshPairs();
    const { data: shelvesData } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const shelves = (shelvesData?.warehouseShelves ?? []).filter(shelf => shelf.active);
    const pairInput = useRef<HTMLInputElement>(null);
    const shelfInput = useRef<HTMLInputElement>(null);
    const levelInput = useRef<HTMLSelectElement>(null);
    const [shelfText, setShelfText] = useState('');
    const [shelf, setShelf] = useState<Shelf | null>(null);
    const [level, setLevel] = useState('');
    const [column, setColumn] = useState('');
    const [pair, setPair] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [log, setLog] = useState<PairPlacement[]>([]);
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
        // Con niveles, se elige la posición; si no, se pasa directo a las cajas.
        window.setTimeout(() => (found.levels > 1 || levelColumns(found, 1) ? levelInput : pairInput).current?.focus(), 0);
    }
    function changeShelf() {
        setShelf(null); setShelfText(''); setLevel(''); setColumn(''); setError('');
        window.setTimeout(() => shelfInput.current?.focus(), 0);
    }

    async function place(code = pair) {
        if (busy) return;
        if (!shelf) { shelfInput.current?.focus(); return; }
        if (!positionReady) { levelInput.current?.focus(); return; }
        if (!code.trim()) { pairInput.current?.focus(); return; }
        setBusy(true); setError('');
        try {
            const result = (await api.mutate(placePairMutation, { input: { code: code.trim(), shelf: shelf.scanCode, level: level ? Number(level) : null, column: column ? Number(column) : null } }) as { placeWarehousePair: PairPlacement }).placeWarehousePair;
            setLog(current => [result, ...current].slice(0, 8));
            setPair('');
            pairInput.current?.focus();
            // Las tablas se recargan sin bloquear: con un lector USB la siguiente caja llega enseguida.
            void refresh();
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(false); }
    }
    const onShelfKey = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter') { event.preventDefault(); chooseShelf(); } };
    const submit = (event: FormEvent) => { event.preventDefault(); void place(); };
    const where = shelf ? `${shelf.code}${level ? ` · ${positionText({ level: Number(level), column: column ? Number(column) : null })}` : ''}` : '';

    return <Card data-pair-placement><CardHeader><CardTitle>Ubicar cajas escaneando</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="max-w-[65ch] text-sm text-muted-foreground">Escanea la etiqueta de la percha, elige el nivel y la columna donde dejas las cajas y escanea la etiqueta de cada caja (su QR o su código de barras). Una caja en recepción empieza a venderse; una que estaba en otra percha o en otra posición se traslada. El total de existencias no cambia.</p>
        <form onSubmit={submit} className="space-y-3">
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
            {shelf && !simple && <fieldset className="grid gap-3 sm:grid-cols-2" data-shelf-position><legend className="mb-1 text-sm font-medium">2. Posición en {shelf.code}</legend>
                <label className="text-sm">Nivel<select ref={levelInput} className={fieldClass} value={level} onChange={event => { setLevel(event.target.value); setColumn(''); }} required>
                    <option value="">Elige el nivel</option>
                    {Array.from({ length: shelf.levels }, (_, index) => shelf.levels - index).map(value => <option key={value} value={value}>Nivel {value}{value === 1 ? ' (abajo)' : value === shelf.levels ? ' (arriba)' : ''}{levelColumns(shelf, value) ? ` · ${levelColumns(shelf, value)} columnas` : ''}</option>)}
                </select></label>
                {columns > 0 && <label className="text-sm">Columna<select className={fieldClass} value={column} onChange={event => { setColumn(event.target.value); window.setTimeout(() => pairInput.current?.focus(), 0); }} required>
                    <option value="">Elige la columna</option>
                    {Array.from({ length: columns }, (_, index) => index + 1).map(value => <option key={value} value={value}>Columna {value}</option>)}
                </select></label>}
            </fieldset>}
            {shelf && <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="pair-code">{simple ? '2' : '3'}. Etiqueta de cada caja{positionReady ? ` · van a ${where}` : ''}</label>
                <p className="text-xs text-muted-foreground" id="pair-code-hint">Lee el QR o el código de barras de la etiqueta de la caja: los dos identifican esa misma caja, así que sirve una pistola lectora 1D o 2D. Con Enter, la caja queda ubicada.</p>
                <div className="flex flex-wrap items-start gap-2"><input id="pair-code" ref={pairInput} className={`${fieldClass} min-w-0 flex-1 basis-48`} value={pair} onChange={event => setPair(event.target.value)} placeholder="QR o código de barras de la caja" autoComplete="off" disabled={!positionReady} aria-describedby="pair-code-hint" />
                    <Button type="submit" aria-busy={busy} disabled={!positionReady}>{busy ? 'Ubicando…' : 'Ubicar caja'}</Button></div>
                {!positionReady && <p className="text-xs text-muted-foreground">Elige primero el nivel{columns ? ' y la columna' : ''}.</p>}
                {active && positionReady && <CodeScanner manual={false} label="Leer cajas con la cámara" onCode={code => { void place(code); return true; }} />}</div>}
        </form>
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        {!!log.length && <ul aria-live="polite" className="space-y-1 text-sm">{log.map((item, index) => <li key={`${item.code}-${index}`}><span className="font-medium [overflow-wrap:anywhere]">{item.sku}</span> · {item.alreadyThere ? 'ya estaba' : 'ubicada'} en {item.shelfCode}{item.position ? ` ${item.position}` : ''}</li>)}</ul>}
    </CardContent></Card>;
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

/** ECOMM-200: ingresos recientes con sus pares ubicados y el enlace para imprimir de nuevo sus etiquetas (mismos QR). */
export function RecentReceiptsCard() {
    const { data, error, isLoading } = useWarehouseQuery<{ warehouseReceipts: { receipts: ReceiptRecord[]; inReception: ReceptionStock[] } }>('warehouse-receipts', receiptsQuery);
    const receipts = data?.warehouseReceipts.receipts ?? [];
    const waiting = data?.warehouseReceipts.inReception ?? [];
    const waitingPairs = waiting.reduce((sum, row) => sum + row.count, 0);
    if (error) return <p role="alert" className="text-sm text-destructive">No se pudieron cargar los ingresos.</p>;
    if (isLoading) return <p className="text-sm text-muted-foreground" aria-busy="true">Cargando ingresos…</p>;
    if (!receipts.length && !waiting.length) return <Card><CardHeader><CardTitle>Ingresos con QR</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Todavía no hay ingresos. Registra uno en «Registrar movimiento físico» o en Gestionar variantes, y aquí podrás imprimir sus etiquetas.</p></CardContent></Card>;
    return <Card><CardHeader><CardTitle>Ingresos con QR</CardTitle></CardHeader><CardContent className="space-y-3">
        {waitingPairs > 0 && <p role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm"><strong>{waitingPairs} pares esperan percha en recepción y no se venden.</strong> {waiting.map(row => `${row.sku}: ${row.count}`).join(' · ')}</p>}
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Variante</th><th className="p-2">Tipo</th><th className="p-2 text-right">Pares</th><th className="p-2 text-right">En percha</th><th className="p-2">Etiquetas</th></tr></thead>
            <tbody>{receipts.map(receipt => <tr key={receipt.id} className="border-t"><td className="p-2">{new Date(receipt.createdAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</td><td className="p-2 font-medium">{receipt.sku}</td><td className="p-2">{receipt.kind === 'INGRESO' ? 'Ingreso' : 'Serialización'}</td><td className="p-2 text-right">{receipt.quantity}</td><td className="p-2 text-right">{receipt.located} de {receipt.quantity}</td><td className="p-2"><ReprintLink receipt={{ labelBatchId: receipt.labelBatchId, variantId: receipt.variantId, pairs: receipt.quantity }}>{receipt.prints ? 'Reimprimir' : 'Imprimir'}</ReprintLink>
                {/* ECOMM-205: cada impresión queda registrada con quién y cuándo. */}
                {receipt.prints > 0 && <span className="block text-xs text-muted-foreground">{receipt.prints === 1 ? 'Impresa 1 vez' : `Impresa ${receipt.prints} veces`}{receipt.lastPrintedAt ? `; última ${new Date(receipt.lastPrintedAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}${receipt.lastPrintedBy ? ` por ${receipt.lastPrintedBy}` : ''}` : ''}</span>}</td></tr>)}</tbody></table></div>
    </CardContent></Card>;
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
