import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, type ReactNode, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { showActionToast } from '../../shared/dashboard/action-toast';
import {
    COUNT_ACTION_TEXT, STATE_TEXT, applyCountMutation, cancelCountMutation, countQuery, countsQuery, scanCountMutation, startCountMutation,
    type CountLine, type CountResult, type WarehouseCount,
} from './control-queries';
import { PAIR_QUERY_KEYS } from './use-refresh-pairs';
import { fieldClass, messageOf, placePairMutation, shelfFromInput, shelvesQuery, useWarehouseQuery, type Shelf } from './warehouse-queries';
import { positionInput, ShelfPositionFields } from './shelf-position-fields';
import { isSimpleShelf, levelColumns } from '../shelf-layout';
import { ShelfPicker } from './shelf-picker';

type ScanLog = { line: CountLine; repeated: boolean };

/** Filas visibles por lista; el resto se resume. */
const VISIBLE_LINES = 50;

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

/**
 * ECOMM-201: conteo cíclico de una percha. Se escanean los pares que hay físicamente; la tarjeta compara con lo
 * registrado y el Administrador aplica las diferencias: los que faltan pasan a perdidos, los de otra ubicación se
 * trasladan aquí y un perdido que apareció vuelve a sumar. Lo demás queda informado para revisarlo.
 */
export function CycleCountCard() {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    const { data: shelvesData } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const { data: countsData, error: countsError } = useWarehouseQuery<{ warehouseCounts: WarehouseCount[] }>('warehouse-counts', countsQuery);
    const shelves = shelvesData?.warehouseShelves ?? [];
    const counts = countsData?.warehouseCounts ?? [];
    const [shelfId, setShelfId] = useState('');
    const [activeId, setActiveId] = useState('');
    const open = counts.find(count => count.state === 'ABIERTO' && count.shelfId === shelfId);
    const countId = activeId || open?.id || '';
    const detail = useQuery({
        queryKey: ['warehouse-count', activeChannel?.id, countId], enabled: !!countId,
        queryFn: () => api.query<{ warehouseCount: WarehouseCount }>(countQuery, { id: countId }),
    });
    const current = countId ? detail.data?.warehouseCount ?? null : null;
    const input = useRef<HTMLInputElement>(null);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [log, setLog] = useState<ScanLog[]>([]);
    const [confirm, setConfirm] = useState<'apply' | 'cancel' | null>(null);
    const [applied, setApplied] = useState<WarehouseCount | null>(null);
    // ECOMM-205: lo leído en la etiqueta de la percha y la posición a la que se traen los mal ubicados.
    const [shelfScan, setShelfScan] = useState('');
    const [level, setLevel] = useState('');
    const [column, setColumn] = useState('');
    const countedShelf = shelves.find(shelf => shelf.id === (current?.shelfId ?? shelfId));

    const refresh = () => Promise.all([...PAIR_QUERY_KEYS, 'warehouse-counts', 'warehouse-count', 'warehouse-isolated'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));

    async function start(id = shelfId) {
        if (!id || busy) return;
        setBusy('start'); setError(''); setApplied(null);
        try {
            const count = (await api.mutate(startCountMutation, { shelfId: id }) as { startWarehouseCount: WarehouseCount }).startWarehouseCount;
            setActiveId(count.id); setLog([]);
            await refresh();
            input.current?.focus();
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(''); }
    }

    async function scan(value = code) {
        const trimmed = value.trim();
        if (!trimmed || !countId) return;
        setBusy('scan'); setError('');
        try {
            const result = (await api.mutate(scanCountMutation, { countId, code: trimmed }) as { scanWarehouseCount: { repeated: boolean; line: CountLine } }).scanWarehouseCount;
            setLog(current => [{ line: result.line, repeated: result.repeated }, ...current].slice(0, 10));
            setCode('');
            input.current?.focus();
            void client.invalidateQueries({ queryKey: ['warehouse-count', activeChannel?.id, countId] });
            void client.invalidateQueries({ queryKey: ['warehouse-counts', activeChannel?.id] });
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(''); }
    }
    const submit = (event: FormEvent) => { event.preventDefault(); void scan(); };

    /** ECOMM-205: el conteo empieza (o continúa) leyendo la etiqueta de la percha. */
    function startFromLabel(value = shelfScan) {
        const shelf = shelfFromInput(shelves, value);
        if (!shelf) { setError('No hay una percha con ese código en este almacén. Lee la etiqueta de la percha.'); return; }
        setShelfScan(''); setShelfId(shelf.id); setActiveId(''); setLog([]); setLevel(''); setColumn('');
        void start(shelf.id);
    }

    /** ECOMM-205: trae a la percha contada un par registrado en otra ubicación (traslado de un clic). */
    const positionReady = !countedShelf || isSimpleShelf(countedShelf) || (Boolean(level) && (!levelColumns(countedShelf, Number(level)) || Boolean(column)));
    async function bringHere(lines: CountLine[]) {
        if (!current || busy || !lines.length) return;
        if (!positionReady) { setError(`Elige el nivel${countedShelf && level && levelColumns(countedShelf, Number(level)) ? ' y la columna' : ''} de ${current.shelfCode} donde quedan los pares.`); document.getElementById('count-level')?.focus(); return; }
        setBusy(lines.length === 1 ? `move-${lines[0].code}` : 'move-all'); setError('');
        let moved = 0;
        try {
            for (const line of lines) {
                await api.mutate(placePairMutation, { input: { code: line.code, shelf: current.shelfScanCode, ...positionInput(level, column) } });
                moved++;
            }
            showActionToast(moved === 1 ? `Par traído a ${current.shelfCode}.` : `${moved} pares traídos a ${current.shelfCode}.`, 'success');
        } catch (cause) { setError(`${moved ? `Se trajeron ${moved}; ` : ''}${messageOf(cause)}`); } finally { setBusy(''); await refresh(); }
    }

    async function close(kind: 'apply' | 'cancel') {
        if (!countId) return;
        setBusy(kind); setError('');
        try {
            const result = kind === 'apply'
                ? (await api.mutate(applyCountMutation, { id: countId }) as { applyWarehouseCount: WarehouseCount }).applyWarehouseCount
                : (await api.mutate(cancelCountMutation, { id: countId }) as { cancelWarehouseCount: WarehouseCount }).cancelWarehouseCount;
            showActionToast(kind === 'apply' ? 'Diferencias del conteo aplicadas.' : 'Conteo anulado sin cambios.', 'success');
            if (kind === 'apply') setApplied(result);
            setActiveId(''); setLog([]);
            await refresh();
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(''); setConfirm(null); }
    }

    const misplaced = current?.extra.filter(line => line.action === 'MOVER') ?? [];
    const inconsistent = current?.extra.filter(line => line.action === 'ENCONTRADO' || line.action === 'REVISAR') ?? [];
    const movable = misplaced.length;
    const found = current?.extra.filter(line => line.action === 'ENCONTRADO').length ?? 0;
    const review = current?.extra.filter(line => line.action === 'REVISAR') ?? [];

    return <Card><CardHeader><CardTitle>Conteo cíclico por percha</CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="max-w-[65ch] text-sm text-muted-foreground">Elige una percha, escanea todos los pares que hay en ella y revisa las diferencias. Varias personas pueden escanear el mismo conteo. Las diferencias se aplican solo cuando el administrador lo confirma.</p>
        <form onSubmit={event => { event.preventDefault(); startFromLabel(); }} className="flex flex-wrap items-end gap-2" data-count-shelf-scan>
            <div className="min-w-0 flex-1 basis-48 space-y-1"><label className="block text-sm font-medium" htmlFor="count-shelf-label">Etiqueta de la percha</label>
                <input id="count-shelf-label" className={fieldClass} value={shelfScan} onChange={event => setShelfScan(event.target.value)} placeholder="QR, código de barras o P-A01" autoComplete="off" /></div>
            <Button type="submit" variant="outline" aria-busy={busy === 'start'}>Contar esta percha</Button>
            <CodeScanner manual={false} label="Leer la percha con la cámara" onCode={value => { startFromLabel(value); return true; }} closeOnSuccess />
        </form>
        <div className="flex flex-wrap items-end gap-2">
            {/* ECOMM-206: lista con buscador (código o descripción) en vez de una lista simple. */}
            <div className="min-w-0 flex-1 basis-56 sm:max-w-sm"><label className="block text-sm font-medium" htmlFor="count-shelf">O búscala en la lista</label>
                <ShelfPicker id="count-shelf" shelves={shelves} value={shelves.find(shelf => shelf.id === shelfId) ?? null}
                    note={shelf => counts.some(count => count.state === 'ABIERTO' && count.shelfId === shelf.id) ? 'conteo abierto' : ''}
                    onChoose={shelf => { setShelfId(shelf?.id ?? ''); setActiveId(''); setLog([]); setApplied(null); }} /></div>
            {!current && <Button type="button" disabled={!shelfId} aria-busy={busy === 'start'} onClick={() => void start()}>{busy === 'start' ? 'Abriendo…' : open ? 'Continuar el conteo' : 'Empezar conteo'}</Button>}
        </div>

        {current && current.state === 'ABIERTO' && <div className="space-y-4">
            <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">Registrados en {current.shelfCode}</dt><dd className="text-2xl font-semibold">{current.expected}</dd></div>
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">Contados</dt><dd className="text-2xl font-semibold">{current.counted}</dd></div>
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">Lecturas</dt><dd className="text-2xl font-semibold">{current.scanned}</dd></div>
            </dl>
            <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1 basis-full space-y-1 sm:basis-0"><label className="block text-sm font-medium" htmlFor="count-code">QR o código de barras del par</label>
                    <input id="count-code" ref={input} className={fieldClass} value={code} onChange={event => setCode(event.target.value)} placeholder="QR o código de barras de la caja" autoComplete="off" /></div>
                <Button type="submit" aria-busy={busy === 'scan'}>{busy === 'scan' ? 'Registrando…' : 'Registrar'}</Button>
                <CodeScanner manual={false} label="Leer con la cámara" onCode={value => { void scan(value); return true; }} />
            </form>
            {!!log.length && <ul aria-live="polite" className="space-y-1 text-sm">{log.map((item, index) => <li key={`${item.line.code}-${index}`}>
                <span className="font-medium [overflow-wrap:anywhere]">{item.line.sku}</span> <span className="font-mono text-xs">…{item.line.code.slice(-8)}</span> · {item.repeated ? 'ya estaba contado' : COUNT_ACTION_TEXT[item.line.action]}</li>)}</ul>}

            {/* ECOMM-205: tres grupos al cerrar el conteo. */}
            <CountLines title={`Faltantes (${current.missing.length})`} empty="Todos los pares registrados en la percha están contados." lines={current.missing}
                hint="Registrados aquí y no leídos. Al aplicar, pasan a perdidos." />
            <section className="space-y-2" data-count-misplaced>
                <CountLines title={`Mal ubicados (${misplaced.length})`} empty="Ningún par leído está registrado en otra percha o en recepción." lines={misplaced}
                    hint={`Están físicamente en ${current.shelfCode} pero registrados en otra ubicación. Tráelos con un clic o al aplicar.`}
                    action={line => <Button type="button" size="sm" variant="outline" aria-busy={busy === `move-${line.code}`} onClick={() => void bringHere([line])}>{busy === `move-${line.code}` ? 'Trayendo…' : `Traer a ${current.shelfCode}`}</Button>} />
                {misplaced.length > 0 && <div className="space-y-2 rounded-md border p-2">
                    <ShelfPositionFields idPrefix="count" shelf={countedShelf} level={level} column={column} onLevel={setLevel} onColumn={setColumn} />
                    {misplaced.length > 1 && <Button type="button" size="sm" aria-busy={busy === 'move-all'} onClick={() => void bringHere(misplaced.slice(0, VISIBLE_LINES))}>{busy === 'move-all' ? 'Trayendo…' : `Traer ${Math.min(misplaced.length, VISIBLE_LINES)} a ${current.shelfCode}`}</Button>}
                </div>}
            </section>
            <CountLines title={`Sobrantes o inconsistentes (${inconsistent.length})`} empty="Ningún QR leído tiene un estado que no corresponde." lines={inconsistent}
                hint="Están aquí físicamente pero su QR figura despachado, anulado, perdido, alistado, aislado o sin par. Revísalos en «Estado del par»." />
            {!!current.unserialized.length && <div role="status" className="space-y-1 rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
                <p><strong>{plural(current.unserialized.reduce((sum, row) => sum + row.pending, 0), 'par', 'pares')} sin QR en esta percha</strong> ({plural(current.unserialized.length, 'variante', 'variantes')}). No se comprueban escaneando; dales QR en «Recepción y perchas» para contarlos.</p>
                <details><summary className="cursor-pointer">Ver variantes</summary><ul className="mt-1 space-y-0.5">{current.unserialized.map(row => <li key={row.sku} className="[overflow-wrap:anywhere]">{row.sku}: {row.pending}</li>)}</ul></details>
            </div>}

            <div className="flex flex-wrap gap-2">
                <PermissionGuard requires="UpdateSeller"><Button type="button" onClick={() => setConfirm('apply')}>Aplicar diferencias</Button></PermissionGuard>
                <Button type="button" variant="outline" onClick={() => setConfirm('cancel')}>Anular conteo</Button>
            </div>
            <ConfirmDialog open={confirm !== null} onOpenChange={value => { if (!value) setConfirm(null); }} busy={busy === confirm}
                title={confirm === 'apply' ? `Aplicar el conteo de ${current.shelfCode}` : 'Anular el conteo'}
                description={confirm === 'apply'
                    ? `${plural(current.missing.length, 'par pasa', 'pares pasan')} a perdidos (se descuentan), ${plural(movable, 'se traslada', 'se trasladan')} a ${current.shelfCode} y ${plural(found, 'vuelve', 'vuelven')} a sumar.${review.length ? ` ${plural(review.length, 'queda', 'quedan')} para revisar sin cambios.` : ''}`
                    : 'Se cierra el conteo sin cambiar el stock ni los pares.'}
                confirmLabel={confirm === 'apply' ? 'Aplicar diferencias' : 'Anular conteo'} variant={confirm === 'apply' ? 'default' : 'destructive'}
                onConfirm={() => { if (confirm) void close(confirm); }} />
        </div>}

        {applied && <AppliedSummary count={applied} />}
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        {countsError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los conteos.</p>}

        {!!counts.length && <section aria-labelledby="count-history" className="space-y-2">
            <h2 id="count-history" className="text-sm font-semibold">Conteos recientes</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Percha</th><th className="p-2">Estado</th><th className="p-2">Resultado</th></tr></thead>
                <tbody>{counts.map(count => <tr key={count.id} className="border-t"><td className="p-2 whitespace-nowrap">{new Date(count.createdAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</td><td className="p-2 font-medium">{count.shelfCode}</td>
                    <td className="p-2">{count.state === 'ABIERTO' ? 'Abierto' : count.state === 'APLICADO' ? 'Aplicado' : 'Anulado'}</td><td className="p-2">{resultText(count)}</td></tr>)}</tbody></table></div>
        </section>}
    </CardContent></Card>;
}

function CountLines({ title, empty, lines, hint, action }: { title: string; empty: string; lines: CountLine[]; hint?: string; action?: (line: CountLine) => ReactNode }) {
    return <section className="space-y-1"><h3 className="text-sm font-semibold">{title}</h3>
        {hint && lines.length > 0 && <p className="text-xs text-muted-foreground">{hint}</p>}
        {!lines.length ? <p className="text-sm text-muted-foreground">{empty}</p> : <ul className="space-y-1 text-sm">{lines.slice(0, VISIBLE_LINES).map(line => <li key={line.code} className="flex flex-wrap items-center gap-x-2 gap-y-1 [overflow-wrap:anywhere]">
            <span className="font-medium">{line.sku}</span>
            <span className="font-mono text-xs leading-5">…{line.code.slice(-8)}</span>
            <span className="text-muted-foreground">{line.state ? STATE_TEXT[line.state] ?? line.state : 'sin par'}{line.location ? ` en ${line.location}` : ''}</span>
            <span>· {COUNT_ACTION_TEXT[line.action]}</span>
            {action?.(line)}
        </li>)}{lines.length > VISIBLE_LINES && <li className="text-muted-foreground">y {lines.length - VISIBLE_LINES} más</li>}</ul>}
    </section>;
}

function parse(count: WarehouseCount): CountResult | null {
    try { return count.result ? JSON.parse(count.result) as CountResult : null; } catch { return null; }
}

function resultText(count: WarehouseCount) {
    if (count.state === 'ABIERTO') return plural(count.scanned, 'lectura', 'lecturas');
    const result = parse(count);
    if (!result) return 'Sin cambios';
    return `${plural(result.lost.length, 'perdido', 'perdidos')} · ${plural(result.moved.length, 'trasladado', 'trasladados')} · ${plural(result.found.length, 'encontrado', 'encontrados')}${result.skipped.length ? ` · ${result.skipped.length} sin aplicar` : ''}`;
}

function AppliedSummary({ count }: { count: WarehouseCount }) {
    const result = parse(count);
    if (!result) return null;
    return <div role="status" className="space-y-1 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
        <p><strong>Conteo de {count.shelfCode} aplicado:</strong> {resultText(count)}.</p>
        {!!result.skipped.length && <p>Sin aplicar: {result.skipped.map(item => `${item.code.slice(-6)} (${item.reason})`).join(', ')}.</p>}
    </div>;
}
