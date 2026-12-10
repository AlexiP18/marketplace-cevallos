import { api, Button, Card, CardContent, CardHeader, CardTitle, useChannel, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import {
    fieldClass, messageOf, newRequestKey, placePairMutation, receiptsQuery, reprintSearch, serializationQuery, serializeMutation, useWarehouseQuery,
    type PairPlacement, type ReceiptRecord, type ReceiptResult, type ReceptionStock, type SerializationRow,
} from './warehouse-queries';

/** Consultas que cambian cuando un par cambia de ubicación o se crea un ingreso. */
export const PAIR_QUERY_KEYS = ['warehouse-inventory', 'warehouse-shelves', 'warehouse-kardex', 'warehouse-receipts', 'warehouse-serialization', 'warehouse-picking'];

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
            {inReception ? 'Están en recepción y todavía no se venden: imprime sus etiquetas y ubica cada par escaneando su QR y la percha.' : `Están en ${result.shelfCode}.`}</p>
        <div className="flex flex-wrap items-center gap-3"><ReprintLink receipt={{ labelBatchId: result.labelBatchId, variantId: result.variantId, pairs: result.pairs }}>Imprimir etiquetas de este ingreso</ReprintLink><Button type="button" size="sm" variant="ghost" onClick={onClose}>Cerrar aviso</Button></div>
    </div>;
}

/**
 * ECOMM-200: ubicar pares escaneando su QR y luego la percha. Funciona con la cámara, con un lector USB o Bluetooth
 * (que teclea el código y Enter) o tecleando. Con «Mantener la percha», cada par leído va directo a la misma percha.
 */
export function PairPlacementCard() {
    const refresh = useRefreshPairs();
    const pairInput = useRef<HTMLInputElement>(null);
    const shelfInput = useRef<HTMLInputElement>(null);
    const [pair, setPair] = useState('');
    const [shelf, setShelf] = useState('');
    const [keepShelf, setKeepShelf] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [log, setLog] = useState<PairPlacement[]>([]);

    async function place(code = pair, target = shelf) {
        if (busy) return;
        if (!code.trim()) { pairInput.current?.focus(); return; }
        if (!target.trim()) { shelfInput.current?.focus(); return; }
        setBusy(true); setError('');
        try {
            const result = (await api.mutate(placePairMutation, { input: { code: code.trim(), shelf: target.trim() } }) as { placeWarehousePair: PairPlacement }).placeWarehousePair;
            setLog(current => [result, ...current].slice(0, 8));
            setPair('');
            if (!keepShelf) setShelf('');
            pairInput.current?.focus();
            // Las tablas se recargan sin bloquear: con un lector USB el siguiente par llega enseguida.
            void refresh();
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(false); }
    }
    const onPairKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (keepShelf && shelf.trim()) void place(); else shelfInput.current?.focus();
    };
    const submit = (event: FormEvent) => { event.preventDefault(); void place(); };

    return <Card><CardHeader><CardTitle>Ubicar pares escaneando</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Escanea el QR del par y después el QR de la percha. Un par en recepción pasa a la percha y empieza a venderse; un par que ya estaba en otra percha se traslada. El total de existencias no cambia.</p>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><label className="block text-sm" htmlFor="pair-code">1. QR del par</label><input id="pair-code" ref={pairInput} className={fieldClass} value={pair} onChange={event => setPair(event.target.value)} onKeyDown={onPairKey} placeholder="SBX1:…" autoComplete="off" />
                <CodeScanner manual={false} kinds={['qr']} label="Leer el par con la cámara" onCode={code => { setPair(code); if (keepShelf && shelf.trim()) void place(code); else shelfInput.current?.focus(); return true; }} closeOnSuccess /></div>
            <div className="space-y-1"><label className="block text-sm" htmlFor="pair-shelf">2. Percha (QR o código)</label><input id="pair-shelf" ref={shelfInput} className={fieldClass} value={shelf} onChange={event => setShelf(event.target.value)} placeholder="SBS1:… o P-A01" autoComplete="off" />
                <CodeScanner manual={false} kinds={['qr']} label="Leer la percha con la cámara" onCode={code => { setShelf(code); if (pair.trim()) void place(pair, code); return true; }} closeOnSuccess /></div>
            <label className="flex min-h-6 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4" checked={keepShelf} onChange={event => setKeepShelf(event.target.checked)} />Mantener la percha para los siguientes pares</label>
            <div className="sm:col-span-2"><Button type="submit" aria-busy={busy}>{busy ? 'Ubicando…' : 'Ubicar par'}</Button></div>
        </form>
        {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
        {!!log.length && <ul aria-live="polite" className="space-y-1 text-sm">{log.map((item, index) => <li key={`${item.code}-${index}`}><span className="font-medium">{item.sku}</span> · {item.alreadyThere ? `ya estaba en ${item.shelfCode}` : `ubicado en ${item.shelfCode}`}</li>)}</ul>}
    </CardContent></Card>;
}

/** ECOMM-200: ingresos recientes con sus pares ubicados y el enlace para imprimir de nuevo sus etiquetas (mismos QR). */
export function RecentReceiptsCard() {
    const { data, error } = useWarehouseQuery<{ warehouseReceipts: { receipts: ReceiptRecord[]; inReception: ReceptionStock[] } }>('warehouse-receipts', receiptsQuery);
    const receipts = data?.warehouseReceipts.receipts ?? [];
    const waiting = data?.warehouseReceipts.inReception ?? [];
    const waitingPairs = waiting.reduce((sum, row) => sum + row.count, 0);
    if (error) return <p role="alert" className="text-sm text-destructive">No se pudieron cargar los ingresos.</p>;
    if (!receipts.length && !waiting.length) return null;
    return <Card><CardHeader><CardTitle>Ingresos con QR</CardTitle></CardHeader><CardContent className="space-y-3">
        {waitingPairs > 0 && <p role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm"><strong>{waitingPairs} pares esperan percha en recepción y no se venden.</strong> {waiting.map(row => `${row.sku}: ${row.count}`).join(' · ')}</p>}
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Variante</th><th className="p-2">Tipo</th><th className="p-2 text-right">Pares</th><th className="p-2 text-right">En percha</th><th className="p-2">Etiquetas</th></tr></thead>
            <tbody>{receipts.map(receipt => <tr key={receipt.id} className="border-t"><td className="p-2">{new Date(receipt.createdAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</td><td className="p-2 font-medium">{receipt.sku}</td><td className="p-2">{receipt.kind === 'INGRESO' ? 'Ingreso' : 'Serialización'}</td><td className="p-2 text-right">{receipt.quantity}</td><td className="p-2 text-right">{receipt.located} de {receipt.quantity}</td><td className="p-2"><ReprintLink receipt={{ labelBatchId: receipt.labelBatchId, variantId: receipt.variantId, pairs: receipt.quantity }}>Imprimir</ReprintLink></td></tr>)}</tbody></table></div>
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
