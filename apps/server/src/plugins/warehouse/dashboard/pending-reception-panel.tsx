import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, usePermissions } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { Printer } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { useRefreshPairs } from './use-refresh-pairs';
import { LabelSheetsDialog } from './label-sheets-dialog';
import { commonDestination, labelSheets, matchesPending, pendingGroups, type PendingReception, type PendingRow } from './pending-reception';
import { ProductSummary } from './product-info';
import { fieldClass, mergeReceiptsMutation, messageOf, newRequestKey, rejectPendingMutation } from './warehouse-queries';

const pairs = (count: number) => count === 1 ? '1 par' : `${count} pares`;
const variantsText = (count: number) => count === 1 ? '1 variante' : `${count} variantes`;
const day = (value: string | Date) => new Date(value).toLocaleDateString('es-EC', { dateStyle: 'short' });
const total = (rows: PendingRow[]) => rows.reduce((sum, row) => sum + row.pairs, 0);

/** Casilla con estado intermedio para una lista de filas. */
function GroupCheckbox({ rows, selected, onToggle, label }: { rows: PendingRow[]; selected: ReadonlySet<string>; onToggle: (keys: string[], on: boolean) => void; label: string }) {
    const count = rows.filter(row => selected.has(row.key)).length;
    const all = rows.length > 0 && count === rows.length;
    return <label className="inline-flex min-h-6 items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-primary" checked={all} ref={element => { if (element) element.indeterminate = count > 0 && !all; }} onChange={() => onToggle(rows.map(row => row.key), !all)} />{label}
    </label>;
}

/**
 * ECOMM-212: aviso y bandeja de los pares que entraron al almacén (el stock inicial de «Gestionar variantes», un ingreso
 * sin percha o stock anterior sin QR) y no se venden porque no tienen percha. Se eligen para imprimir sus etiquetas,
 * ubicarlos, unirlos en un solo ingreso o rechazarlos.
 */
export function PendingReceptionPanel({ data, onPlace, onMessage, onFailure }: { data: PendingReception; onPlace: (shelfCode: string) => void; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const refresh = useRefreshPairs();
    const { hasPermissions } = usePermissions();
    const admin = hasPermissions(['UpdateSeller']);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [search, setSearch] = useState('');
    const [dialog, setDialog] = useState<'merge' | 'reject' | 'labels' | null>(null);
    // Tras unir, el ingreso nuevo queda elegido para imprimir sus etiquetas.
    const [joined, setJoined] = useState('');
    const groups = useMemo(() => pendingGroups(data), [data]);
    const rows = groups.flatMap(group => group.rows);
    const shown = groups.map(group => ({ ...group, rows: group.rows.filter(row => matchesPending(row, search)) })).filter(group => group.rows.length);
    const shownRows = shown.flatMap(group => group.rows);
    const chosen = rows.filter(row => selected.has(row.key));
    const withoutQr = chosen.filter(row => row.legacy);
    const sheets = labelSheets(chosen.flatMap(row => row.receipt ? [{ labelBatchId: row.receipt.labelBatchId, variantId: row.receipt.variantId, pairs: row.pairs, product: row.product, sku: row.sku }] : []));

    useEffect(() => {
        const group = joined && groups.find(item => item.id === joined);
        if (!group) return;
        setSelected(new Set(group.rows.map(row => row.key)));
        setJoined('');
    }, [groups, joined]);

    if (!rows.length) return null;
    const toggle = (keys: string[], on: boolean) => setSelected(current => {
        const next = new Set(current);
        for (const key of keys) { if (on) next.add(key); else next.delete(key); }
        return next;
    });
    const selection = {
        receiptIds: chosen.flatMap(row => row.receipt?.id ?? []),
        legacy: chosen.flatMap(row => row.legacy ? [{ variantId: row.legacy.variantId, sourceLocationId: row.legacy.sourceLocationId }] : []),
    };
    // Un ingreso ya unido y elegido entero no tiene nada más que unir. Dar QR al stock anterior es solo del Administrador.
    const canMerge = withoutQr.length ? admin : new Set(chosen.map(row => row.receipt?.groupId ?? row.key)).size > 1;

    return <section aria-labelledby="pending-reception-title" className="min-w-0 space-y-4 rounded-lg border border-amber-500/60 bg-amber-500/5 p-4 sm:p-5" data-pending-reception>
        <div className="space-y-1">
            <h2 id="pending-reception-title" className="text-2xl font-semibold">{pairs(total(rows))} sin percha</h2>
            <p className="max-w-[75ch] text-sm text-muted-foreground">{total(rows) === 1 ? 'Ya entró al almacén, pero no se vende' : 'Ya entraron al almacén, pero no se venden'} hasta tener percha. Elige las filas, imprime sus etiquetas y ubica cada caja escaneándola. {admin ? 'Si un ingreso fue un error, recházalo y sus pares dejan de contar como stock.' : 'Si un ingreso fue un error, pide al administrador que lo rechace.'}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
            <GroupCheckbox rows={shownRows} selected={selected} onToggle={toggle} label={search.trim() ? `Elegir las ${shownRows.length} encontradas` : `Elegir todo (${pairs(total(shownRows))})`} />
            {rows.length > 6 && <input type="search" className={`${fieldClass} max-w-xs`} value={search} onChange={event => setSearch(event.target.value)} placeholder="Producto, color, talla o SKU" aria-label="Buscar en los pares sin percha" />}
        </div>
        <div className="max-h-[26rem] overflow-y-auto rounded-md border bg-background" tabIndex={0} role="region" aria-label="Pares sin percha">
            {!shown.length && <p className="p-4 text-sm text-muted-foreground">Ninguna fila coincide con la búsqueda.</p>}
            {shown.map(group => <div key={group.id || 'single'}>
                {group.id && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b bg-muted/60 px-3 py-2">
                    <GroupCheckbox rows={group.rows} selected={selected} onToggle={toggle} label={group.name} />
                    <span className="text-xs text-muted-foreground">{group.rows.length === 1 ? '1 ingreso unido' : `${group.rows.length} ingresos unidos`} · {pairs(total(group.rows))}</span>
                </div>}
                <ul>{group.rows.map(row => <li key={row.key} className="border-b last:border-b-0">
                    <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-muted/40 has-checked:bg-primary/5">
                        <input type="checkbox" className="mt-3.5 size-4 shrink-0 accent-primary" checked={selected.has(row.key)} onChange={event => toggle([row.key], event.target.checked)} />
                        <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-start sm:justify-between">
                            <ProductSummary product={row.product} sku={row.sku} />
                            <span className="shrink-0 sm:text-right"><strong className="tabular-nums">{pairs(row.pairs)}</strong>
                                <span className="block text-xs text-muted-foreground">{row.receipt
                                    ? `${row.receipt.unprinted ? `${row.receipt.unprinted === row.pairs ? 'Sin etiquetas impresas' : `${row.receipt.unprinted} sin etiqueta impresa`}` : 'Etiquetas impresas'} · ${day(row.receipt.createdAt)}${row.receipt.destinationShelfCode ? ` · Destino ${row.receipt.destinationShelfCode}` : ''}`
                                    : `Sin QR · ${row.legacy!.sourceName}`}</span></span>
                        </span>
                    </label>
                </li>)}</ul>
            </div>)}
        </div>
        <div className="space-y-2 border-t pt-4">
            <p className="text-sm" aria-live="polite">{chosen.length ? <><strong>{pairs(total(chosen))}</strong> en {chosen.length === 1 ? '1 fila elegida' : `${chosen.length} filas elegidas`}.{withoutQr.length > 0 && ` ${variantsText(withoutQr.length)} sin QR: ${admin ? 'únelas en un ingreso para darles etiquetas' : 'pide al administrador que las una en un ingreso para darles etiquetas'}.`}</> : `Elige al menos una fila para ${admin ? 'imprimir, unir o rechazar' : 'imprimir o unir'}.`}</p>
            <div className="flex flex-wrap gap-2">
                {sheets.length === 1
                    ? <Button render={<Link to="/etiquetas" search={sheets[0].search as never} />}><Printer className="size-4" aria-hidden="true" />Generar etiquetas</Button>
                    : <Button type="button" disabled={!sheets.length} onClick={() => setDialog('labels')}><Printer className="size-4" aria-hidden="true" />Generar etiquetas</Button>}
                <Button type="button" variant="outline" onClick={() => onPlace(commonDestination(chosen.length ? chosen : rows))}>Ubicar en perchas</Button>
                <Button type="button" variant="outline" disabled={!canMerge} onClick={() => setDialog('merge')}>Unir en un solo ingreso</Button>
                {admin && <Button type="button" variant="destructive" className="sm:ml-auto" disabled={!chosen.length} onClick={() => setDialog('reject')}>Rechazar</Button>}
            </div>
        </div>
        {dialog === 'labels' && <LabelSheetsDialog sheets={sheets} onClose={() => setDialog(null)} />}
        {dialog === 'merge' && <MergeDialog rows={chosen} selection={selection} onClose={() => setDialog(null)} onFailure={onFailure} onDone={async (groupId, text) => { setDialog(null); setSearch(''); await refresh(); setJoined(groupId); onMessage(text); }} />}
        {dialog === 'reject' && <RejectDialog rows={chosen} selection={selection} onClose={() => setDialog(null)} onFailure={onFailure} onDone={async text => { setDialog(null); setSelected(new Set()); await refresh(); onMessage(text); }} />}
    </section>;
}

type Selection = { receiptIds: string[]; legacy: Array<{ variantId: string; sourceLocationId: string }> };

function MergeDialog({ rows, selection, onClose, onFailure, onDone }: { rows: PendingRow[]; selection: Selection; onClose: () => void; onFailure: (text: string) => void; onDone: (groupId: string, text: string) => Promise<void> }) {
    const [name, setName] = useState(() => rows.find(row => row.receipt?.groupName)?.receipt?.groupName ?? `Ingreso unido del ${day(new Date())}`);
    const [busy, setBusy] = useState(false);
    // Una clave por unión: si el envío falla y se repite, no se emiten QR dos veces.
    const requestKey = useRef(newRequestKey());
    const withoutQr = rows.filter(row => row.legacy);
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const result = (await api.mutate(mergeReceiptsMutation, { input: { ...selection, name, requestKey: requestKey.current } }) as { mergeWarehouseReceipts: { groupId: string; groupName: string } }).mergeWarehouseReceipts;
            await onDone(result.groupId, `«${result.groupName}» reúne ${pairs(total(rows))}.`);
        } catch (error) { onFailure(messageOf(error)); setBusy(false); }
    }
    return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent><form onSubmit={event => void submit(event)} className="space-y-4">
        <DialogHeader><DialogTitle>Unir en un solo ingreso</DialogTitle><DialogDescription>{pairs(total(rows))} quedan juntos para imprimir y ubicar. Los QR ya emitidos siguen sirviendo y el stock no cambia.</DialogDescription></DialogHeader>
        {withoutQr.length > 0 && <p className="text-sm">{pairs(total(withoutQr))} sin QR {total(withoutQr) === 1 ? 'recibe el suyo y pasa' : 'reciben uno cada uno y pasan'} a recepción.</p>}
        <label className="block text-sm font-medium">Nombre del ingreso<input className={`${fieldClass} mt-1 font-normal`} value={name} onChange={event => setName(event.target.value)} required maxLength={120} /></label>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" aria-busy={busy || undefined}>{busy ? 'Uniendo…' : 'Unir ingresos'}</Button></DialogFooter>
    </form></DialogContent></Dialog>;
}

function RejectDialog({ rows, selection, onClose, onFailure, onDone }: { rows: PendingRow[]; selection: Selection; onClose: () => void; onFailure: (text: string) => void; onDone: (text: string) => Promise<void> }) {
    const [reasonCode, setReasonCode] = useState<AdjustmentReason | ''>('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const count = total(rows);
    const minimum = reasonCode ? minimumAdjustmentNote(reasonCode) : 8;
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
            const result = (await api.mutate(rejectPendingMutation, { input: { ...selection, reasonCode, reason } }) as { rejectWarehousePending: { pairs: number } }).rejectWarehousePending;
            await onDone(`${result.pairs === 1 ? '1 par rechazado: ya no cuenta' : `${result.pairs} pares rechazados: ya no cuentan`} como stock.`);
        } catch (error) { onFailure(messageOf(error)); setBusy(false); }
    }
    return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent><form onSubmit={event => void submit(event)} className="space-y-4">
        <DialogHeader><DialogTitle>Rechazar {pairs(count)} sin percha</DialogTitle><DialogDescription>{count === 1 ? 'Deja de contar como stock y su etiqueta deja' : 'Dejan de contar como stock y sus etiquetas dejan'} de servir. Los pares que ya tienen percha no cambian. No se puede deshacer: para volver a contarlos hay que registrar otro ingreso.</DialogDescription></DialogHeader>
        <label className="block text-sm font-medium">Motivo<select className={`${fieldClass} mt-1 font-normal`} required value={reasonCode} onChange={event => setReasonCode(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>
        <label className="block text-sm font-medium">Nota<input className={`${fieldClass} mt-1 font-normal`} value={reason} onChange={event => setReason(event.target.value)} required minLength={minimum} maxLength={400} placeholder={`Qué pasó (al menos ${minimum} caracteres)`} /></label>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" variant="destructive" aria-busy={busy || undefined}>{busy ? 'Rechazando…' : `Rechazar ${pairs(count)}`}</Button></DialogFooter>
    </form></DialogContent></Dialog>;
}
