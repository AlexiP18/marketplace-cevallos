import { api, Button, Card, CardContent, CardHeader, CardTitle, usePermissions } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { ADJUSTMENT_REASONS, ADJUSTMENT_REASON_LABEL, minimumAdjustmentNote, type AdjustmentReason } from '../adjustment-reasons';
import { adjustMutation, fieldClass, messageOf, serializationQuery, useWarehouseQuery, type ScanLookup, type SerializationRow, type Shelf } from './warehouse-queries';
import { WorkshopReceipt } from './workshop-receipt';

type ScanInto = (code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) => Promise<void>;
const pairsText = (count: number) => count === 1 ? '1 par' : `${count} pares`;

/**
 * ECOMM-214: «Ingreso del taller» suma pares nuevos en recepción con la tabla de combinaciones del producto (ECOMM-216).
 * ECOMM-222: nada más suma stock. Un almacén con existencias anteriores al QR puede darlas de baja aquí; los pares con QR
 * se dan de baja, se aíslan y se cuentan en «Control de pares».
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
    const { hasPermissions } = usePermissions();
    const admin = hasPermissions(['UpdateSeller']);
    const [mode, setMode] = useState<'receive' | 'writeOff'>('receive');
    const { data } = useWarehouseQuery<{ warehouseSerializationPending: SerializationRow[] }>('warehouse-serialization', serializationQuery, undefined, admin);
    const withoutQr = (data?.warehouseSerializationPending ?? []).filter(row => row.pending > 0);
    const canWriteOff = admin && withoutQr.length > 0;
    const receiving = mode === 'receive' || !canWriteOff;
    const common = { shelves, scanInto, refresh, onMessage, onFailure };
    return <Card><CardHeader><CardTitle>{canWriteOff ? 'Ingreso y baja de pares' : 'Ingreso del taller'}</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="space-y-3">
            {canWriteOff && <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de movimiento">
                <Button type="button" variant={receiving ? 'default' : 'outline'} aria-pressed={receiving} onClick={() => setMode('receive')}>Ingreso del taller</Button>
                <Button type="button" variant={receiving ? 'outline' : 'default'} aria-pressed={!receiving} onClick={() => setMode('writeOff')}>Dar de baja pares sin QR</Button>
            </div>}
            <p className="max-w-[65ch] text-sm text-muted-foreground">{receiving
                ? 'Suma pares nuevos. Entran a recepción con su QR: después imprimes las etiquetas, las pegas y escaneas cada caja en la percha donde la dejas.'
                : 'Descuenta pares de una percha que se cargaron antes de tener QR y ya no están. Si los pares existen, dales su QR en «Ingresos con QR».'}</p>
            <p className="text-sm" data-control-links>¿Falta un par, se dañó o no cuadra una percha? <Link to="/warehouse/control" className="inline-flex min-h-6 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Ábrelo en «Control de pares»</Link>.</p>
        </div>
        {/* Los dos siguen montados para no perder lo escrito al cambiar. */}
        <div hidden={!receiving}><WorkshopReceipt {...common} active={active && receiving} onOpenOrder={onOpenOrder} /></div>
        {canWriteOff && <div hidden={receiving} className="max-w-3xl"><WriteOffForm rows={withoutQr} refresh={refresh} onMessage={onMessage} onFailure={onFailure} /></div>}
    </CardContent></Card>;
}

/** ECOMM-222: baja de pares anteriores al QR. Solo ofrece las perchas y las variantes que tienen. */
function WriteOffForm({ rows, refresh, onMessage, onFailure }: { rows: SerializationRow[]; refresh: () => Promise<unknown>; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const [shelfId, setShelfId] = useState('');
    const [variantId, setVariantId] = useState('');
    const [quantity, setQuantity] = useState('');
    // ECOMM-202: la baja lleva un código de motivo; «Otro» pide una nota más larga.
    const [reasonCode, setReasonCode] = useState<AdjustmentReason | ''>('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const shelves = [...new Map(rows.map(row => [row.shelfId, row.shelfCode])).entries()];
    const inShelf = rows.filter(row => row.shelfId === shelfId);
    const row = inShelf.find(item => item.variantId === variantId);
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy || !row) return;
        setBusy(true);
        try {
            await api.mutate(adjustMutation, { input: { variantId: row.variantId, shelfId: row.shelfId, quantity: -Number(quantity), reason: reason.trim(), reasonCode } });
            onMessage(`Diste de baja ${pairsText(Number(quantity))} sin QR de ${row.sku} en ${row.shelfCode}.`);
            setVariantId(''); setQuantity(''); setReasonCode(''); setReason('');
            await refresh();
        } catch (error) { onFailure(messageOf(error)); } finally { setBusy(false); }
    }
    const field = `${fieldClass} mt-1`;
    return <form onSubmit={event => void submit(event)} className="space-y-4" data-write-off>
        <div className="grid items-start gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <label className="block min-w-0 text-sm">Percha<select className={field} required value={shelfId} onChange={event => { setShelfId(event.target.value); setVariantId(''); setQuantity(''); }}>
                <option value="">Elige la percha</option>{shelves.map(([id, code]) => <option key={id} value={id}>{code}</option>)}</select></label>
            <label className="block min-w-0 text-sm">Variante<select className={field} required disabled={!shelfId} value={variantId} onChange={event => { setVariantId(event.target.value); setQuantity(''); }}>
                <option value="">{shelfId ? 'Elige la variante' : 'Primero elige la percha'}</option>{inShelf.map(item => <option key={item.variantId} value={item.variantId}>{item.variantName} ({item.sku}) · {pairsText(item.pending)} sin QR</option>)}</select></label>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <label className="block min-w-0 text-sm">Pares a dar de baja<input type="number" min={1} max={row?.pending} step={1} className={field} required disabled={!row} value={quantity} onChange={event => setQuantity(event.target.value)} placeholder={row ? `De 1 a ${row.pending}` : ''} /></label>
            <label className="block min-w-0 text-sm">Motivo<select className={field} required value={reasonCode} onChange={event => setReasonCode(event.target.value as AdjustmentReason | '')}><option value="">Elige el motivo</option>{ADJUSTMENT_REASONS.map(code => <option key={code} value={code}>{ADJUSTMENT_REASON_LABEL[code]}</option>)}</select></label>
        </div>
        <label className="block text-sm">Nota<input className={field} value={reason} onChange={event => setReason(event.target.value)} placeholder={reasonCode === 'OTRO' ? 'Explica el motivo (al menos 15 caracteres)' : 'Qué pasó con los pares'} minLength={reasonCode ? minimumAdjustmentNote(reasonCode) : 8} required maxLength={500} /></label>
        <Button type="submit" variant="destructive" aria-busy={busy || undefined}>{busy ? 'Guardando…' : 'Dar de baja'}</Button>
    </form>;
}
