import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard } from '@vendure/dashboard';
import { type FormEvent, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { similarReceiptsQuery, similarReceiptsText, type SimilarReceipt } from '../../shared/similar-receipts';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { ReceiptNotice } from './pair-operations';
import { ShelfPicker } from './shelf-picker';
import { useVariantChoice, VariantPicker } from './variant-picker';
import { adjustMutation, fieldClass, messageOf, newRequestKey, receiveMutation, type ReceiptResult, type ScanLookup, type Shelf } from './warehouse-queries';

type ScanInto = (code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) => Promise<void>;
type Receipt = { variantId: string; quantity: number; reason: string; destinationShelfId: string | null; requestKey: string };

/**
 * ECOMM-214: «Reponer o ajustar stock». La variante se arma desde su producto. Un ingreso entra siempre a recepción y la
 * percha es su destino; un ajuste corrige el conteo de una percha concreta. Reponer una variante que ya existe se hace
 * aquí; crear variantes nuevas, en «Gestionar variantes».
 */
export function StockMovementForm({ shelves, active, scanInto, refresh, onPlace, onMessage, onFailure }: {
    shelves: Shelf[];
    /** La cámara solo existe en la pestaña visible. */
    active: boolean;
    scanInto: ScanInto;
    refresh: () => Promise<unknown>;
    onPlace: (shelfCode: string) => void;
    onMessage: (text: string) => void;
    onFailure: (text: string) => void;
}) {
    const choice = useVariantChoice();
    const form = useRef<HTMLFormElement>(null);
    const [mode, setMode] = useState<'receive' | 'adjust'>('receive');
    const [shelf, setShelf] = useState<Shelf | null>(null);
    // ECOMM-202: el ajuste lleva un código de motivo; «Otro» pide una nota más larga.
    const [adjustReason, setAdjustReason] = useState<AdjustmentReason | ''>('');
    // ECOMM-200: una clave por ingreso; si el envío falla se reutiliza, así un reintento no suma dos veces.
    const requestKey = useRef(newRequestKey());
    const [receipt, setReceipt] = useState<ReceiptResult | null>(null);
    const [similar, setSimilar] = useState<{ input: Receipt; rows: SimilarReceipt[] } | null>(null);
    const [busy, setBusy] = useState(false);
    const receiving = mode === 'receive';
    const scan = (code: string) => void scanInto(code, found => {
        if (!found.product) return { text: 'No se pudo cargar el producto de esa etiqueta.', error: true };
        choice.fromScan(found);
        return `Variante elegida: ${found.sku}.`;
    });

    async function done() {
        form.current?.reset();
        choice.choose(null); setShelf(null); setAdjustReason('');
        await refresh();
    }
    async function run(action: () => Promise<void>) {
        if (busy) return;
        setBusy(true);
        try { await action(); } catch (error) { onFailure(messageOf(error)); } finally { setBusy(false); }
    }
    async function register(input: Receipt) {
        const result = (await api.mutate(receiveMutation, { input }) as { receiveWarehouseStock: ReceiptResult }).receiveWarehouseStock;
        requestKey.current = newRequestKey();
        setReceipt(result);
        await done();
    }
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const { variant } = choice;
        if (!variant) { onFailure(choice.product ? 'Completa las opciones del producto para saber qué variante es.' : 'Elige el producto.'); return; }
        if (!receiving && !shelf) { onFailure('Elige la percha que quieres ajustar.'); return; }
        const data = new FormData(event.currentTarget);
        const base = { variantId: variant.id, quantity: Number(data.get('quantity')), reason: String(data.get('reason') || '').trim() };
        setReceipt(null);
        void run(async () => {
            if (!receiving) {
                await api.mutate(adjustMutation, { input: { ...base, shelfId: shelf!.id, reasonCode: adjustReason } });
                onMessage('Ajuste registrado en el kardex.');
                await done();
                return;
            }
            const input = { ...base, destinationShelfId: shelf?.id ?? null, requestKey: requestKey.current };
            const items = [{ variantId: input.variantId, quantity: input.quantity, requestKey: input.requestKey }];
            const rows = (await api.query<{ warehouseSimilarReceipts: SimilarReceipt[] }>(similarReceiptsQuery, { items })).warehouseSimilarReceipts;
            if (rows.length) setSimilar({ input, rows });
            else await register(input);
        });
    }

    return <Card><CardHeader><CardTitle>Reponer o ajustar stock</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="space-y-2">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de movimiento">
                <Button type="button" variant={receiving ? 'default' : 'outline'} aria-pressed={receiving} onClick={() => setMode('receive')}>Ingreso del taller</Button>
                <PermissionGuard requires="UpdateSeller"><Button type="button" variant={receiving ? 'outline' : 'default'} aria-pressed={!receiving} onClick={() => setMode('adjust')}>Ajuste justificado</Button></PermissionGuard>
            </div>
            <p className="max-w-[65ch] text-sm text-muted-foreground">{receiving
                ? 'Suma pares nuevos de una variante que ya existe. Entran a recepción con su QR: después imprimes las etiquetas, las pegas y escaneas cada caja en su percha.'
                : 'Corrige el conteo de una percha cuando hay más o menos pares de los registrados.'}</p>
        </div>
        <form ref={form} onSubmit={submit} className="space-y-4">
            <VariantPicker choice={choice} />
            {active && <CodeScanner onCode={scan} label="Elegir con una etiqueta (opcional)" hint="Apunta a la etiqueta de una caja de la misma variante" />}
            <div className="grid items-start gap-3 border-t pt-4 sm:grid-cols-2">
                <div className="min-w-0"><label className="block text-sm" htmlFor="movement-shelf">{receiving ? 'Percha de destino (opcional)' : 'Percha'}</label>
                    <ShelfPicker id="movement-shelf" shelves={shelves.filter(item => item.active)} value={shelf} onChoose={setShelf} />
                    {receiving && <span className="mt-1 block text-xs text-muted-foreground">Los pares se venden cuando los escaneas en ella, con su nivel y columna.</span>}</div>
                <label className="text-sm">{receiving ? 'Pares recibidos' : 'Diferencia de pares (+ / -)'}<input key={mode} name="quantity" type="number" step="1" min={receiving ? 1 : undefined} className={`${fieldClass} mt-1`} required /></label>
            </div>
            {!receiving && <label className="block text-sm">Motivo del ajuste<select name="reasonCode" className={`${fieldClass} mt-1`} required value={adjustReason} onChange={event => setAdjustReason(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>}
            <label className="block text-sm">{receiving ? 'Referencia (opcional)' : 'Nota del ajuste'}<input name="reason" className={`${fieldClass} mt-1`} placeholder={receiving ? 'Remisión del taller' : adjustReason === 'OTRO' ? 'Explica el motivo (al menos 15 caracteres)' : 'Qué se encontró y dónde'} minLength={receiving ? undefined : adjustReason ? minimumAdjustmentNote(adjustReason) : 8} required={!receiving} maxLength={500} /></label>
            <Button type="submit" aria-busy={busy || undefined}>{busy ? 'Guardando…' : receiving ? 'Registrar ingreso' : 'Registrar ajuste'}</Button>
        </form>
        {receipt && <ReceiptNotice result={receipt} onClose={() => setReceipt(null)} onPlace={onPlace} />}
        <ConfirmDialog open={Boolean(similar)} onOpenChange={open => { if (!open) setSimilar(null); }} title="¿Es un ingreso repetido?" description={similar ? similarReceiptsText(similar.rows) : ''}
            cancelLabel="No registrar" confirmLabel="Registrar de todos modos" busy={busy} onConfirm={() => { const input = similar?.input; if (input) void run(async () => { await register(input); setSimilar(null); }); }} />
    </CardContent></Card>;
}
