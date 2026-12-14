import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard } from '@vendure/dashboard';
import { type FormEvent, useRef, useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { ShelfPicker } from './shelf-picker';
import { useVariantChoice, VariantPicker } from './variant-picker';
import { WorkshopReceipt } from './workshop-receipt';
import { adjustMutation, fieldClass, messageOf, type ScanLookup, type Shelf } from './warehouse-queries';

type ScanInto = (code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) => Promise<void>;

/**
 * ECOMM-214: «Reponer o ajustar stock». Un ingreso suma pares nuevos en recepción, con la tabla de combinaciones del
 * producto (ECOMM-216); un ajuste corrige el conteo de una variante en una percha concreta. Las variantes nuevas se crean
 * en «Gestionar variantes».
 */
export function StockMovementForm({ shelves, active, scanInto, refresh, onOpenOrder, onMessage, onFailure }: {
    shelves: Shelf[];
    /** La cámara solo existe en la pestaña visible. */
    active: boolean;
    scanInto: ScanInto;
    refresh: () => Promise<unknown>;
    /** ECOMM-221: abre la orden recién registrada en «Perchas y ubicaciones». */
    onOpenOrder: (orderId: string) => void;
    onMessage: (text: string) => void;
    onFailure: (text: string) => void;
}) {
    const [mode, setMode] = useState<'receive' | 'adjust'>('receive');
    const receiving = mode === 'receive';
    const common = { shelves, scanInto, refresh, onMessage, onFailure };
    return <Card><CardHeader><CardTitle>Reponer o ajustar stock</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="space-y-2">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de movimiento">
                <Button type="button" variant={receiving ? 'default' : 'outline'} aria-pressed={receiving} onClick={() => setMode('receive')}>Ingreso del taller</Button>
                <PermissionGuard requires="UpdateSeller"><Button type="button" variant={receiving ? 'outline' : 'default'} aria-pressed={!receiving} onClick={() => setMode('adjust')}>Ajuste justificado</Button></PermissionGuard>
            </div>
            <p className="max-w-[65ch] text-sm text-muted-foreground">{receiving
                ? 'Suma pares nuevos de las variantes que ya existen. Entran a recepción con su QR: después imprimes las etiquetas, las pegas y escaneas cada caja en la percha donde la dejas.'
                : 'Corrige el conteo de una percha cuando hay más o menos pares de los registrados.'}</p>
        </div>
        {/* Los dos siguen montados para no perder lo escrito al cambiar. */}
        <div hidden={!receiving}><WorkshopReceipt {...common} active={active && receiving} onOpenOrder={onOpenOrder} /></div>
        <div hidden={receiving} className="max-w-3xl"><AdjustmentForm {...common} active={active && !receiving} /></div>
    </CardContent></Card>;
}

function AdjustmentForm({ shelves, active, scanInto, refresh, onMessage, onFailure }: { shelves: Shelf[]; active: boolean; scanInto: ScanInto; refresh: () => Promise<unknown>; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const choice = useVariantChoice();
    const form = useRef<HTMLFormElement>(null);
    const [shelf, setShelf] = useState<Shelf | null>(null);
    // ECOMM-202: el ajuste lleva un código de motivo; «Otro» pide una nota más larga.
    const [adjustReason, setAdjustReason] = useState<AdjustmentReason | ''>('');
    const [busy, setBusy] = useState(false);
    const scan = (code: string) => void scanInto(code, found => {
        if (!found.product) return { text: 'No se pudo cargar el producto de esa etiqueta.', error: true };
        choice.fromScan(found);
        return `Variante elegida: ${found.sku}.`;
    });
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const { variant } = choice;
        if (!variant) { onFailure(choice.product ? 'Completa las opciones del producto para saber qué variante es.' : 'Elige el producto.'); return; }
        if (!shelf) { onFailure('Elige la percha que quieres ajustar.'); return; }
        if (busy) return;
        const data = new FormData(event.currentTarget);
        setBusy(true);
        try {
            await api.mutate(adjustMutation, { input: { variantId: variant.id, shelfId: shelf.id, quantity: Number(data.get('quantity')), reason: String(data.get('reason') || '').trim(), reasonCode: adjustReason } });
            onMessage('Ajuste registrado en el kardex.');
            form.current?.reset();
            choice.choose(null); setShelf(null); setAdjustReason('');
            await refresh();
        } catch (error) { onFailure(messageOf(error)); } finally { setBusy(false); }
    }
    return <form ref={form} onSubmit={event => void submit(event)} className="space-y-4">
        <VariantPicker choice={choice} />
        {active && <CodeScanner onCode={scan} label="Elegir con una etiqueta (opcional)" hint="Apunta a la etiqueta de una caja de la misma variante" />}
        <div className="grid items-start gap-3 border-t pt-4 sm:grid-cols-2">
            <div className="min-w-0"><label className="block text-sm" htmlFor="movement-shelf">Percha</label>
                <ShelfPicker id="movement-shelf" shelves={shelves.filter(item => item.active)} value={shelf} onChoose={setShelf} /></div>
            <label className="text-sm">Diferencia de pares (+ / -)<input name="quantity" type="number" step="1" className={`${fieldClass} mt-1`} required /></label>
        </div>
        <label className="block text-sm">Motivo del ajuste<select name="reasonCode" className={`${fieldClass} mt-1`} required value={adjustReason} onChange={event => setAdjustReason(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>
        <label className="block text-sm">Nota del ajuste<input name="reason" className={`${fieldClass} mt-1`} placeholder={adjustReason === 'OTRO' ? 'Explica el motivo (al menos 15 caracteres)' : 'Qué se encontró y dónde'} minLength={adjustReason ? minimumAdjustmentNote(adjustReason) : 8} required maxLength={500} /></label>
        <Button type="submit" aria-busy={busy || undefined}>{busy ? 'Guardando…' : 'Registrar ajuste'}</Button>
    </form>;
}
