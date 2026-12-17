import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, useChannel, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { CycleCountCard } from './cycle-count-card';
import {
    EVENT_TEXT, ISOLATION_OPTIONS, RELABEL_STATES, STATE_TEXT, isolatedPairsQuery, isolateMutation, pairInfoQuery, replaceLabelMutation, returnMutation, stateTone, writeOffMutation,
    type IsolatedPair, type PairChange, type PairInfo, type RelabelResult,
} from './control-queries';
import { PAIR_QUERY_KEYS } from './use-refresh-pairs';
import { RelabelNotice, UnreadableLabelsCard } from './relabel-card';
import { fieldClass, messageOf, newRequestKey, placePairMutation, shelfFromInput, shelvesQuery, useWarehouseQuery, type Shelf } from './warehouse-queries';
import { positionInput, ShelfPositionFields } from './shelf-position-fields';
import { ShelfPicker } from './shelf-picker';
import { WRITE_OFF_REASONS, WRITE_OFF_REASON_LABEL, type WriteOffReason } from '../adjustment-reasons';

const ISOLATED = ['CUARENTENA', 'DANADO', 'IMPAR'];

/** Recarga lo que cambia cuando un par cambia de estado: inventario, kardex, ingresos y la lista de aislados. */
function useRefreshControl() {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    return () => Promise.all([...PAIR_QUERY_KEYS, 'warehouse-isolated', 'warehouse-counts'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
}

/**
 * ECOMM-201: «Control de pares». Se escanea un QR y la pantalla muestra su estado, dónde está y su historial, con las
 * acciones que ese estado admite: aislar (cuarentena, dañado, impar), volver a percha, dar de baja o registrar la
 * devolución del comprador con cambio de talla. Debajo, los pares aislados y el conteo cíclico por percha.
 */
export function ControlPage() {
    const [opened, setOpened] = useState<{ code: string; at: number } | null>(null);
    return <div className="space-y-5 p-4 lg:p-6">
        <header className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">Control de pares</h1>
            <p className="max-w-[65ch] text-sm text-muted-foreground">Escanea un par para ver dónde está y qué le pasó. Desde aquí lo aíslas si está dañado o incompleto, registras una devolución o un cambio de talla, reemplazas una etiqueta dañada y cuentas una percha para corregir diferencias.</p>
        </header>
        <PairPanel opened={opened} />
        <IsolatedCard onOpen={code => setOpened({ code, at: Date.now() })} />
        <CycleCountCard />
        <UnreadableLabelsCard />
        <p className="text-xs text-muted-foreground">Cada cambio queda en el historial del par y en el kardex. Dar de baja, devolver a percha un par aislado o recuperado y aplicar un conteo corresponden al administrador.</p>
    </div>;
}

function PairPanel({ opened }: { opened: { code: string; at: number } | null }) {
    const refresh = useRefreshControl();
    const input = useRef<HTMLInputElement>(null);
    const [code, setCode] = useState('');
    const [info, setInfo] = useState<PairInfo | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [relabeled, setRelabeled] = useState<RelabelResult | null>(null);

    async function load(value = code) {
        const trimmed = value.trim();
        if (!trimmed) { input.current?.focus(); return; }
        setLoading(true); setError('');
        try {
            setInfo((await api.query(pairInfoQuery, { code: trimmed }) as { warehousePair: PairInfo }).warehousePair);
        } catch (cause) { setInfo(null); setError(messageOf(cause)); } finally { setLoading(false); }
    }
    // Abrir un par desde «Pares aislados» lo carga aquí.
    useEffect(() => { if (opened) { setRelabeled(null); setCode(opened.code); void load(opened.code); } }, [opened?.at]); // eslint-disable-line react-hooks/exhaustive-deps

    const submit = (event: FormEvent) => { event.preventDefault(); setRelabeled(null); void load(); };
    // ECOMM-202: tras reemplazar el QR, el par se consulta con su QR nuevo y queda el enlace para imprimirlo.
    const onRelabeled = async (result: RelabelResult) => {
        setRelabeled(result);
        showActionToast(result.message, 'success');
        setCode(result.codes[0]);
        await Promise.all([load(result.codes[0]), refresh()]);
    };
    const after = async (message: string) => {
        showActionToast(message, 'success');
        await Promise.all([load(info?.code ?? code), refresh()]);
    };

    return <Card><CardHeader><CardTitle>Consultar un par</CardTitle></CardHeader><CardContent className="space-y-4">
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 basis-full space-y-1 sm:basis-0"><label className="block text-sm font-medium" htmlFor="control-pair">QR o código de barras del par</label>
                <input id="control-pair" ref={input} className={fieldClass} value={code} onChange={event => setCode(event.target.value)} placeholder="QR o código de barras de la caja" autoComplete="off" autoFocus /></div>
            <Button type="submit" aria-busy={loading}>{loading ? 'Buscando…' : 'Consultar'}</Button>
            <CodeScanner manual={false} label="Leer con la cámara" onCode={value => { setRelabeled(null); setCode(value); void load(value); return true; }} closeOnSuccess />
        </form>
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        {!info && !error && <p className="text-sm text-muted-foreground">Lee el QR o el código de barras de la caja con el lector o la cámara. Verás su estado, su ubicación y lo que se puede hacer con él.</p>}
        {relabeled && <RelabelNotice result={relabeled} />}
        {info && <PairDetail key={`${info.code}-${info.state}-${info.events.length}`} info={info} onDone={after} onRelabeled={onRelabeled} />}
    </CardContent></Card>;
}

function PairDetail({ info, onDone, onRelabeled }: { info: PairInfo; onDone: (message: string) => Promise<void>; onRelabeled: (result: RelabelResult) => Promise<void> }) {
    const relabelKey = useRef(newRequestKey());
    const [reason, setReason] = useState('');
    const [isolateAs, setIsolateAs] = useState<string>(ISOLATED.includes(info.state) ? info.state : 'CUARENTENA');
    const [shelf, setShelf] = useState('');
    const [returnTo, setReturnTo] = useState<'PERCHA' | 'CUARENTENA'>('PERCHA');
    const [replacement, setReplacement] = useState('');
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [confirm, setConfirm] = useState<'PERDIDO' | 'ANULADO' | null>(null);
    // ECOMM-205: motivo de la baja, y nivel y columna de la percha donde vuelve el par.
    const [writeOffReason, setWriteOffReason] = useState<WriteOffReason | ''>('');
    const [level, setLevel] = useState('');
    const [column, setColumn] = useState('');
    const { data: shelvesData } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const activeShelves = (shelvesData?.warehouseShelves ?? []).filter(item => item.active);
    const chosenShelf = shelfFromInput(activeShelves, shelf);
    // ECOMM-206: elegir la percha de la lista con buscador deja su código en el campo.
    const chooseFromList = (found: Shelf | null) => { setShelf(found?.code ?? ''); setLevel(''); setColumn(''); };
    const isolated = ISOLATED.includes(info.state);
    const canIsolate = ['EN_PERCHA', 'EN_RECEPCION', 'ALISTADO', ...ISOLATED].includes(info.state);

    async function run(action: string, work: () => Promise<string>) {
        if (busy) return;
        setBusy(action); setError('');
        try { await onDone(await work()); } catch (cause) { setError(messageOf(cause)); } finally { setBusy(''); setConfirm(null); }
    }
    const needReason = () => { if (reason.trim().length < 4) throw new Error('Escribe el motivo o la nota (al menos 4 caracteres).'); return reason.trim(); };
    // El motivo se pide antes de abrir la confirmación, no después.
    const askWriteOff = (state: 'PERDIDO' | 'ANULADO') => {
        if (!writeOffReason) { setError('Elige el motivo de la baja: robo, daño, pérdida u otro.'); document.getElementById('control-writeoff-reason')?.focus(); return; }
        if (reason.trim().length < 4) { setError('Escribe el motivo de la baja (al menos 4 caracteres).'); document.getElementById('control-reason')?.focus(); return; }
        setError(''); setConfirm(state);
    };
    const isolate = () => run('isolate', async () => {
        const result = (await api.mutate(isolateMutation, { input: { code: info.code, state: isolateAs, reason: needReason() } }) as { isolateWarehousePair: PairChange }).isolateWarehousePair;
        return result.message;
    });
    const writeOff = (state: 'PERDIDO' | 'ANULADO') => run(state, async () => {
        const result = (await api.mutate(writeOffMutation, { input: { code: info.code, state, reason: needReason(), reasonCode: writeOffReason } }) as { writeOffWarehousePair: PairChange }).writeOffWarehousePair;
        return result.message;
    });
    // ECOMM-202: la clave se conserva si falla, para que el reintento no emita otro QR.
    const replaceLabel = async () => {
        if (busy) return;
        setBusy('relabel'); setError('');
        try {
            const result = (await api.mutate(replaceLabelMutation, { input: { code: info.code, reason: needReason(), requestKey: relabelKey.current } }) as { replaceWarehousePairLabel: RelabelResult }).replaceWarehousePairLabel;
            relabelKey.current = newRequestKey();
            await onRelabeled(result);
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(''); }
    };
    const restore = (event: FormEvent) => { event.preventDefault(); void run('restore', async () => {
        if (!shelf.trim()) throw new Error('Escanea la percha donde se guarda el par.');
        const result = (await api.mutate(placePairMutation, { input: { code: info.code, shelf: shelf.trim(), ...positionInput(level, column) } }) as { placeWarehousePair: { shelfCode: string; position: string } }).placeWarehousePair;
        return `El par volvió a ${result.shelfCode}${result.position ? ` ${result.position}` : ''} y se vende otra vez.`;
    }); };
    const registerReturn = (event: FormEvent) => { event.preventDefault(); void run('return', async () => {
        const input = { code: info.code, reason: needReason(), shelf: returnTo === 'PERCHA' ? shelf.trim() || null : null, ...(returnTo === 'PERCHA' ? positionInput(level, column) : {}), isolateAs: returnTo === 'CUARENTENA' ? isolateAs : null, replacementCode: replacement.trim() || null };
        if (returnTo === 'PERCHA' && !input.shelf) throw new Error('Escanea la percha donde se guarda el par devuelto.');
        const result = (await api.mutate(returnMutation, { input }) as { returnWarehousePair: { returned: PairChange; replacement: PairChange | null } }).returnWarehousePair;
        return [result.returned.message, result.replacement?.message].filter(Boolean).join(' ');
    }); };

    return <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border p-3">
            <div className="min-w-0 flex-1 space-y-1">
                <p className="text-lg font-semibold [overflow-wrap:anywhere]">{info.sku}</p>
                <p className="text-sm text-muted-foreground">{info.variantName}</p>
                <p className="font-mono text-xs [overflow-wrap:anywhere]">{info.code}</p>
            </div>
            <div className="space-y-1 text-right text-sm">
                <span className={`inline-flex min-h-6 items-center rounded-full border px-2 font-medium ${stateTone(info.state)}`}>{STATE_TEXT[info.state] ?? info.state}</span>
                {info.location && <p>Ubicación: <strong>{info.location}{info.position ? ` ${info.position}` : ''}</strong></p>}
                {info.relocationPending && <p className="font-medium">Por reubicar: volvió de un pedido cancelado</p>}
                {info.orderCode && <p>Pedido: <strong>{info.orderCode}</strong>{info.orderPlacedAt ? ` del ${new Date(info.orderPlacedAt).toLocaleDateString('es-EC', { dateStyle: 'medium' })}` : ''}</p>}
                {info.dispatchedAt && <p>Despachado el <strong>{new Date(info.dispatchedAt).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })}</strong></p>}
            </div>
        </div>

        {info.state !== 'SIN_PAR' && info.state !== 'ANULADO' && <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="control-reason">Motivo o nota</label>
            <input id="control-reason" className={fieldClass} value={reason} onChange={event => setReason(event.target.value)} maxLength={400} placeholder="Suela despegada, devolución por talla, no aparece en la percha…" /></div>}

        {canIsolate && <section className="space-y-2" aria-labelledby="control-isolate">
            <h2 id="control-isolate" className="text-sm font-semibold">{isolated ? 'Cambiar la clasificación' : 'Aislar el par (deja de venderse)'}</h2>
            {info.state === 'ALISTADO' && <p className="text-sm text-muted-foreground">Está alistado para el pedido {info.orderCode}: se retira de ese pedido, que pedirá otro par de la misma percha.</p>}
            <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Clasificación" className={`${fieldClass} w-auto`} value={isolateAs} onChange={event => setIsolateAs(event.target.value)}>{ISOLATION_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                <Button type="button" variant="outline" aria-busy={busy === 'isolate'} onClick={() => void isolate()}>{busy === 'isolate' ? 'Guardando…' : isolated ? 'Cambiar' : 'Aislar'}</Button>
            </div>
        </section>}

        {(isolated || info.state === 'PERDIDO') && <PermissionGuard requires="UpdateSeller"><form onSubmit={restore} className="space-y-2" aria-labelledby="control-restore">
            <h2 id="control-restore" className="text-sm font-semibold">{info.state === 'PERDIDO' ? 'El par apareció: guardarlo en una percha' : 'Volver a una percha'}</h2>
            <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Percha (QR o código)" className={`${fieldClass} max-w-xs`} value={shelf} onChange={event => { setShelf(event.target.value); setLevel(''); setColumn(''); }} placeholder="QR, código de barras o P-A01" autoComplete="off" />
                <CodeScanner manual={false} label="Leer la percha" onCode={value => { setShelf(value); setLevel(''); setColumn(''); return true; }} closeOnSuccess />
                <div className="w-full max-w-xs"><ShelfPicker id="restore-shelf-list" shelves={activeShelves} value={chosenShelf ?? null} onChoose={chooseFromList} label="Buscar la percha en la lista" /></div>
                <Button type="submit" aria-busy={busy === 'restore'}>{busy === 'restore' ? 'Guardando…' : 'Guardar en la percha'}</Button>
            </div>
            <ShelfPositionFields idPrefix="restore" shelf={chosenShelf} level={level} column={column} onLevel={setLevel} onColumn={setColumn} />
        </form></PermissionGuard>}

        {info.state === 'DESPACHADO' && <form onSubmit={registerReturn} className="space-y-3" aria-labelledby="control-return">
            <h2 id="control-return" className="text-sm font-semibold">Devolución del comprador</h2>
            <p className="text-sm text-muted-foreground">Registra solo el movimiento físico: el pedido y su pago no cambian. Si es un cambio de talla, escanea el par que sale.</p>
            <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="sr-only">Destino del par devuelto</legend>
                <label className="flex min-h-6 items-center gap-2"><input type="radio" className="size-4" name="return-to" checked={returnTo === 'PERCHA'} onChange={() => setReturnTo('PERCHA')} />A una percha (se vende otra vez)</label>
                <label className="flex min-h-6 items-center gap-2"><input type="radio" className="size-4" name="return-to" checked={returnTo === 'CUARENTENA'} onChange={() => setReturnTo('CUARENTENA')} />A cuarentena (no se vende)</label>
            </fieldset>
            <div className="grid items-start gap-3 sm:grid-cols-2">
                {returnTo === 'PERCHA'
                    ? <div className="space-y-1"><label className="block text-sm" htmlFor="return-shelf">Percha (QR o código)</label><input id="return-shelf" className={fieldClass} value={shelf} onChange={event => { setShelf(event.target.value); setLevel(''); setColumn(''); }} placeholder="QR, código de barras o P-A01" autoComplete="off" />
                        <CodeScanner manual={false} label="Leer la percha" onCode={value => { setShelf(value); setLevel(''); setColumn(''); return true; }} closeOnSuccess />
                        <ShelfPicker id="return-shelf-list" shelves={activeShelves} value={chosenShelf ?? null} onChoose={chooseFromList} label="Buscar la percha en la lista" />
                        <ShelfPositionFields idPrefix="return" shelf={chosenShelf} level={level} column={column} onLevel={setLevel} onColumn={setColumn} /></div>
                    : <div className="space-y-1"><label className="block text-sm" htmlFor="return-isolate">Clasificación</label><select id="return-isolate" className={fieldClass} value={isolateAs} onChange={event => setIsolateAs(event.target.value)}>{ISOLATION_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>}
                <div className="space-y-1"><label className="block text-sm" htmlFor="return-replacement">Par que sale por cambio (opcional)</label><input id="return-replacement" className={fieldClass} value={replacement} onChange={event => setReplacement(event.target.value)} placeholder="QR o código de barras de la caja" autoComplete="off" />
                    <CodeScanner manual={false} label="Leer el par de cambio" onCode={value => { setReplacement(value); return true; }} closeOnSuccess /></div>
            </div>
            <Button type="submit" aria-busy={busy === 'return'}>{busy === 'return' ? 'Registrando…' : replacement.trim() ? 'Registrar devolución y cambio' : 'Registrar devolución'}</Button>
        </form>}

        {(info.state === 'EN_PERCHA' || info.state === 'EN_RECEPCION' || isolated) && <PermissionGuard requires="UpdateSeller"><section className="space-y-2" aria-labelledby="control-writeoff">
            <h2 id="control-writeoff" className="text-sm font-semibold">Dar de baja (descuenta del stock)</h2>
            <label className="block max-w-xs text-sm" htmlFor="control-writeoff-reason">Motivo de la baja<select id="control-writeoff-reason" className={fieldClass} value={writeOffReason} onChange={event => setWriteOffReason(event.target.value as WriteOffReason | '')}>
                <option value="">Elige el motivo</option>{WRITE_OFF_REASONS.map(code => <option key={code} value={code}>{WRITE_OFF_REASON_LABEL[code]}</option>)}</select></label>
            <div className="flex flex-wrap gap-2">
                {info.state === 'EN_PERCHA' && <Button type="button" variant="destructive" onClick={() => askWriteOff('PERDIDO')}>Registrar como perdido</Button>}
                {info.state !== 'EN_PERCHA' && <Button type="button" variant="destructive" onClick={() => askWriteOff('ANULADO')}>Anular el par</Button>}
            </div>
            {info.state === 'EN_PERCHA' && <p className="text-xs text-muted-foreground">Para anular un par dañado, primero aíslalo como dañado o impar.</p>}
        </section></PermissionGuard>}

        {RELABEL_STATES.includes(info.state) && <section className="space-y-2" aria-labelledby="control-relabel">
            <h2 id="control-relabel" className="text-sm font-semibold">La etiqueta está dañada</h2>
            <p className="text-sm text-muted-foreground">Emite un QR nuevo para este par e imprime su etiqueta. El QR actual deja de servir; el stock no cambia. Si el QR ya no se lee, usa «QR ilegible» más abajo.</p>
            <Button type="button" variant="outline" aria-busy={busy === 'relabel'} onClick={() => void replaceLabel()}>{busy === 'relabel' ? 'Emitiendo…' : 'Emitir QR nuevo'}</Button>
        </section>}

        {(info.state === 'ALISTADO' || info.state === 'ANULADO' || info.state === 'SIN_PAR') && <p className="text-sm text-muted-foreground">
            {info.state === 'ANULADO' ? 'Este par fue dado de baja; su QR ya no se usa.' : info.state === 'SIN_PAR' ? 'Este QR es de stock anterior: serializa ese stock en «Recepción y perchas» para controlarlo por par.' : 'Para devolverlo a la percha, cancela el pedido o aíslalo si tiene un problema.'}</p>}

        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}

        {!!info.events.length && <section aria-labelledby="control-history" className="space-y-2">
            <h2 id="control-history" className="text-sm font-semibold">Historial</h2>
            <ol className="space-y-1 text-sm">{info.events.map((event, index) => <li key={index} className="flex flex-wrap gap-x-2 border-l-2 pl-3">
                <span className="text-muted-foreground">{new Date(event.createdAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</span>
                <strong>{EVENT_TEXT[event.type] ?? event.type}</strong>
                {event.location && <span>· {event.location}</span>}
                {event.orderCode && <span>· pedido {event.orderCode}</span>}
                {event.note && <span className="text-muted-foreground [overflow-wrap:anywhere]">· {event.note}</span>}
            </li>)}</ol>
        </section>}

        <ConfirmDialog open={confirm !== null} onOpenChange={open => { if (!open) setConfirm(null); }} busy={busy === confirm}
            title={confirm === 'PERDIDO' ? 'Registrar el par como perdido' : 'Anular el par'}
            description={`${info.sku}${writeOffReason ? ` (${WRITE_OFF_REASON_LABEL[writeOffReason].toLowerCase()})` : ''}: se descuenta 1 par del stock${confirm === 'PERDIDO' ? '. Si aparece, se recupera guardándolo en una percha.' : ' y su QR deja de usarse. No se puede deshacer.'}`}
            confirmLabel={confirm === 'PERDIDO' ? 'Registrar como perdido' : 'Anular el par'} variant="destructive"
            onConfirm={() => { if (confirm) void writeOff(confirm); }} />
    </div>;
}

function IsolatedCard({ onOpen }: { onOpen: (code: string) => void }) {
    const { data, error } = useWarehouseQuery<{ warehouseIsolatedPairs: IsolatedPair[] }>('warehouse-isolated', isolatedPairsQuery);
    const rows = data?.warehouseIsolatedPairs ?? [];
    return <Card><CardHeader><CardTitle>Pares aislados {rows.length ? <span className="text-sm font-normal text-muted-foreground">({rows.length})</span> : null}</CardTitle></CardHeader><CardContent>
        {error && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los pares aislados.</p>}
        {!error && !rows.length && <p className="text-sm text-muted-foreground">No hay pares en cuarentena, dañados ni impares. Cuando aísles uno, aparecerá aquí hasta que vuelva a una percha o se dé de baja.</p>}
        {!!rows.length && <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Variante</th><th className="p-2">Estado</th><th className="p-2">Desde</th><th className="p-2">Nota</th><th className="p-2"><span className="sr-only">Acción</span></th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.code} className="border-t align-top">
                <td className="p-2"><span className="font-medium">{row.sku}</span><br /><span className="text-xs text-muted-foreground">{row.variantName}</span></td>
                <td className="p-2"><span className={`inline-flex min-h-6 items-center rounded-full border px-2 ${stateTone(row.state)}`}>{STATE_TEXT[row.state] ?? row.state}</span></td>
                <td className="p-2 whitespace-nowrap">{new Date(row.since).toLocaleDateString('es-EC')}</td>
                <td className="p-2 [overflow-wrap:anywhere]">{row.note}</td>
                <td className="p-2 text-right"><Button type="button" size="sm" variant="outline" onClick={() => { onOpen(row.code); window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>Abrir</Button></td>
            </tr>)}</tbody></table></div>}
    </CardContent></Card>;
}
