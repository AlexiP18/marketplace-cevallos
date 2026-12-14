import { api, Button, Card, CardContent, CardHeader, CardTitle, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { replaceUnreadableMutation, shelfPairsQuery, type RelabelResult, type ShelfPairs } from './control-queries';
import { ReprintLink } from './pair-operations';
import { PAIR_QUERY_KEYS } from './use-refresh-pairs';
import { fieldClass, lookupScan, messageOf, newRequestKey, type ScanLookup } from './warehouse-queries';

type Read = { code: string; sku: string };

/** ECOMM-202: aviso con el enlace para imprimir los QR nuevos de un reemplazo. */
export function RelabelNotice({ result }: { result: RelabelResult }) {
    const count = result.codes.length;
    return <div role="status" className="space-y-1 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
        <p><strong>{result.repeated ? 'Este reemplazo ya estaba hecho.' : count === 1 ? 'QR nuevo emitido.' : `${count} QR nuevos emitidos.`}</strong> {result.message}</p>
        <ReprintLink receipt={{ labelBatchId: result.batchId, variantId: result.variantId, pairs: count }}>{count === 1 ? 'Imprimir la etiqueta nueva' : `Imprimir las ${count} etiquetas nuevas`}</ReprintLink>
    </div>;
}

/**
 * ECOMM-202: reemplazo por descarte de los QR que ya no se leen. En la percha, se identifica la variante (con el código
 * de barras de la caja o un QR legible), se leen los QR legibles de esa variante y los pares registrados que quedan sin
 * leer reciben QR nuevos. El servidor comprueba que sean exactamente las cajas ilegibles que se tienen en la mano.
 */
export function UnreadableLabelsCard() {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    const [shelfInput, setShelfInput] = useState('');
    const [shelf, setShelf] = useState('');
    const [variant, setVariant] = useState<ScanLookup | null>(null);
    const [variantInput, setVariantInput] = useState('');
    const [reads, setReads] = useState<Read[]>([]);
    const [readInput, setReadInput] = useState('');
    const [damaged, setDamaged] = useState('');
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');
    const [readError, setReadError] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<RelabelResult | null>(null);
    const requestKey = useRef(newRequestKey());
    const pairsQuery = useQuery({
        queryKey: ['warehouse-shelf-pairs', activeChannel?.id, shelf, variant?.variantId], enabled: !!shelf && !!variant,
        queryFn: () => api.query<{ warehouseShelfPairs: ShelfPairs }>(shelfPairsQuery, { shelf, variantId: variant!.variantId }), retry: false,
    });
    const registered = pairsQuery.data?.warehouseShelfPairs;
    const pending = registered ? Math.max(0, registered.registered - reads.length) : null;

    function reset(keepShelf: boolean) {
        if (!keepShelf) { setShelf(''); setShelfInput(''); }
        setVariant(null); setVariantInput(''); setReads([]); setReadInput(''); setDamaged(''); setError(''); setReadError('');
        requestKey.current = newRequestKey();
    }
    const chooseShelf = (value: string) => { const trimmed = value.trim(); if (!trimmed) return false; setResult(null); reset(true); setShelf(trimmed); setShelfInput(trimmed); return true; };

    async function chooseVariant(value: string) {
        const trimmed = value.trim();
        if (!trimmed) return false;
        setError('');
        try {
            const found = await lookupScan(trimmed);
            setVariant(found); setVariantInput(found.sku); setReads([]); requestKey.current = newRequestKey();
            // Un QR legible de la misma variante cuenta también como leído si está en esta percha.
            if (found.source === 'LABEL_QR') await addRead(trimmed, found);
            return true;
        } catch (cause) { setError(messageOf(cause)); return false; }
    }

    async function addRead(value: string, known?: ScanLookup) {
        const trimmed = value.trim();
        if (!trimmed || !variant && !known) return false;
        const target = known ?? variant!;
        setReadError('');
        try {
            const found = known ?? await lookupScan(trimmed);
            if (found.source !== 'LABEL_QR') { setReadError('Ese código de barras lleva el SKU (etiqueta anterior) y no dice qué caja es. Lee el QR de esa etiqueta.'); return false; }
            if (found.variantId !== target.variantId) { setReadError(`Esa caja es de ${found.sku}, no de ${target.sku}.`); return false; }
            const shelfCode = registered?.shelfCode;
            if (found.pairState !== 'EN_PERCHA' || (shelfCode && found.pairShelfCode !== shelfCode)) {
                setReadError(`Ese par está registrado ${found.pairShelfCode ? `en ${found.pairShelfCode}` : 'fuera de percha'}. Ubícalo en esta percha con «Ubicar pares escaneando» antes de continuar.`);
                return false;
            }
            // ECOMM-207: el QR y el código de barras de una misma caja cuentan como una sola lectura.
            const code = found.pairCode ?? trimmed;
            setReads(current => current.some(read => read.code.toLowerCase() === code.toLowerCase()) ? current : [...current, { code, sku: found.sku }]);
            setReadInput('');
            requestKey.current = newRequestKey();
            return true;
        } catch (cause) { setReadError(messageOf(cause)); return false; }
    }

    const onEnter = (action: () => unknown) => (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter') { event.preventDefault(); void action(); } };

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy || !variant) return;
        const count = Number(damaged || pending || 0);
        setBusy(true); setError('');
        try {
            if (reason.trim().length < 4) throw new Error('Escribe qué le pasó a la etiqueta (al menos 4 caracteres).');
            const done = (await api.mutate(replaceUnreadableMutation, { input: { shelf, variantId: variant.variantId, readableCodes: reads.map(read => read.code), damaged: count, reason: reason.trim(), requestKey: requestKey.current } }) as { replaceUnreadableWarehouseLabels: RelabelResult }).replaceUnreadableWarehouseLabels;
            setResult(done);
            showActionToast(done.message, 'success');
            reset(true); setReason('');
            await Promise.all([...PAIR_QUERY_KEYS, 'warehouse-shelf-pairs'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
        } catch (cause) { setError(messageOf(cause)); } finally { setBusy(false); }
    }

    return <Card><CardHeader><CardTitle>QR ilegible: reemplazar por descarte</CardTitle></CardHeader><CardContent className="space-y-4">
        <p className="max-w-[65ch] text-sm text-muted-foreground">Si el QR de una caja ya no se lee, en su percha lee los QR legibles de la misma variante: los pares registrados que queden sin leer reciben un QR nuevo. Ten a mano las cajas ilegibles.</p>
        {result && <RelabelNotice result={result} />}

        <div className="grid items-start gap-4 md:grid-cols-2">
            <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="relabel-shelf">1. Percha (QR o código)</label>
                <input id="relabel-shelf" className={fieldClass} value={shelfInput} onChange={event => setShelfInput(event.target.value)} onKeyDown={onEnter(() => chooseShelf(shelfInput))} onBlur={() => { if (shelfInput.trim() && shelfInput.trim() !== shelf) chooseShelf(shelfInput); }} placeholder="QR, código de barras o P-A01" autoComplete="off" />
                <CodeScanner manual={false} label="Leer la percha" onCode={value => chooseShelf(value)} closeOnSuccess />
            </div>
            <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="relabel-variant">2. Variante (código de barras de la caja, un QR legible o el SKU)</label>
                <input id="relabel-variant" className={fieldClass} value={variantInput} disabled={!shelf} onChange={event => { setVariantInput(event.target.value); setVariant(null); }} onKeyDown={onEnter(() => chooseVariant(variantInput))} placeholder={shelf ? 'Lee el código de barras o escribe el SKU' : 'Primero elige la percha'} autoComplete="off" />
                {shelf && <CodeScanner manual={false} label="Leer el código de la caja" onCode={value => chooseVariant(value)} closeOnSuccess />}
            </div>
        </div>

        {pairsQuery.error && <p role="alert" className="text-sm text-destructive">{messageOf(pairsQuery.error)}</p>}
        {variant && registered && <form onSubmit={submit} className="space-y-4">
            <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">{variant.sku} en {registered.shelfCode}</dt><dd className="text-2xl font-semibold">{registered.registered}</dd></div>
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">QR legibles leídos</dt><dd className="text-2xl font-semibold">{reads.length}</dd></div>
                <div className="rounded-md border p-2"><dt className="text-xs text-muted-foreground">Sin leer</dt><dd className="text-2xl font-semibold">{pending}</dd></div>
            </dl>
            <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="relabel-read">3. Lee cada QR legible de {variant.sku} en esta percha</label>
                <div className="flex flex-wrap items-center gap-2">
                    <input id="relabel-read" className={`${fieldClass} min-w-0 flex-1 basis-60`} value={readInput} onChange={event => setReadInput(event.target.value)} onKeyDown={onEnter(() => addRead(readInput))} placeholder="QR o código de barras de la caja" autoComplete="off" aria-invalid={!!readError || undefined} />
                    <Button type="button" variant="outline" onClick={() => void addRead(readInput)}>Agregar</Button>
                </div>
                <CodeScanner manual={false} continuous label="Leer los QR con la cámara" onCode={value => addRead(value)} />
                {readError && <p role="alert" className="text-sm text-destructive">{readError}</p>}
                {!!reads.length && <ul aria-live="polite" className="space-y-1 text-sm">{reads.map(read => <li key={read.code} className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs">…{read.code.slice(-8)}</span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReads(current => current.filter(item => item.code !== read.code))} aria-label={`Quitar el QR …${read.code.slice(-8)}`}>Quitar</Button>
                </li>)}</ul>}
            </div>
            <div className="grid items-start gap-3 sm:grid-cols-[12rem_1fr]">
                <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="relabel-damaged">4. Cajas con QR ilegible</label>
                    <input id="relabel-damaged" type="number" min={1} max={50} step={1} className={fieldClass} value={damaged} onChange={event => setDamaged(event.target.value)} placeholder={pending ? String(pending) : '1'} /></div>
                <div className="space-y-1"><label className="block text-sm font-medium" htmlFor="relabel-reason">Qué le pasó a la etiqueta</label>
                    <input id="relabel-reason" className={fieldClass} value={reason} onChange={event => setReason(event.target.value)} maxLength={300} placeholder="Mojada, borrosa, arrancada…" /></div>
            </div>
            {pending !== null && Number(damaged || pending) !== pending && <p role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
                Quedan {pending} {pending === 1 ? 'par' : 'pares'} sin leer y dices tener {Number(damaged)} {Number(damaged) === 1 ? 'caja ilegible' : 'cajas ilegibles'}. Deben coincidir: lee los QR legibles que falten o cuenta la percha.</p>}
            {error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
            <div className="flex flex-wrap gap-2">
                <Button type="submit" aria-busy={busy}>{busy ? 'Emitiendo…' : `Emitir ${Number(damaged || pending) === 1 ? 'QR nuevo' : 'QR nuevos'}`}</Button>
                <Button type="button" variant="outline" onClick={() => reset(false)}>Empezar de nuevo</Button>
            </div>
        </form>}
        {!variant && error && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm">{error}</p>}
    </CardContent></Card>;
}
