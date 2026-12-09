import { Button, Card, CardContent, CardHeader, CardTitle } from '@vendure/dashboard';
import { useState } from 'react';
import { CodeScanner } from '../../shared/dashboard/code-scanner';
import {
    actorsQuery,
    fieldClass,
    kardexQuery,
    lookupScan,
    messageOf,
    useWarehouseQuery,
    type KardexEntry,
} from './warehouse-queries';
import { ADJUSTMENT_REASON_LABEL, isAdjustmentReason } from '../adjustment-reasons';

/** ECOMM-202: nota del movimiento, con el código de motivo de un ajuste delante. */
function kardexReason(row: { reason?: string; reasonCode?: string | null }) {
    const code = isAdjustmentReason(row.reasonCode) ? ADJUSTMENT_REASON_LABEL[row.reasonCode] : '';
    const text = [code, row.reason].filter(Boolean).join(': ');
    return text ? ` · ${text}` : '';
}

const KARDEX_TYPE_LABELS: Record<string, string> = {
    ADJUSTMENT: 'Ajuste',
    ALLOCATION: 'Reserva',
    RELEASE: 'Liberación',
    SALE: 'Venta',
    CANCELLATION: 'Cancelación',
};

export function KardexView() {
    const [filter, setFilter] = useState({ sku: '', type: '', from: '', to: '', userId: '', skip: 0, take: 30 });
    const [scanError, setScanError] = useState('');
    async function scanSku(code: string) {
        setScanError('');
        try { const found = await lookupScan(code); setFilter(current => ({ ...current, sku: found.sku, skip: 0 })); } catch (error) { setScanError(messageOf(error)); }
    }
    const { data, error } = useWarehouseQuery<{ warehouseKardex: { totalItems: number; items: KardexEntry[] } }>('warehouse-kardex', kardexQuery, { filter: Object.fromEntries(Object.entries(filter).filter(([key, value]) => value || key === 'skip' || key === 'take')) });
    const { data: actors } = useWarehouseQuery<{ warehouseKardexActors: Array<{ id: string; name: string }> }>('warehouse-kardex-actors', actorsQuery);
    const totalItems = data?.warehouseKardex.totalItems || 0;
    return <div className="mx-auto max-w-7xl space-y-5 p-6"><div><h1 className="text-2xl font-semibold">Kardex de existencias</h1><p className="text-sm text-muted-foreground">Movimientos cronológicos de Vendure, sin edición ni eliminación desde esta bitácora.</p></div>
        <Card><CardHeader><CardTitle>Filtros</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm">SKU o código del modelo<input className={fieldClass} value={filter.sku} onChange={event => setFilter({ ...filter, sku: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Movimiento<select className={fieldClass} value={filter.type} onChange={event => setFilter({ ...filter, type: event.target.value, skip: 0 })}><option value="">Todos</option>{Object.entries(KARDEX_TYPE_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></label>
            <label className="text-sm">Desde<input type="date" className={fieldClass} value={filter.from} onChange={event => setFilter({ ...filter, from: event.target.value, skip: 0 })} /></label>
            <label className="text-sm">Hasta<input type="date" className={fieldClass} value={filter.to} onChange={event => setFilter({ ...filter, to: event.target.value, skip: 0 })} /></label>
            <div className="sm:col-span-2 lg:col-span-5"><CodeScanner onCode={code => void scanSku(code)} label="Filtrar escaneando una etiqueta" />{scanError && <p role="alert" className="mt-1 text-sm text-destructive">{scanError}</p>}</div>
            <label className="text-sm">Usuario<select className={fieldClass} value={filter.userId} onChange={event => setFilter({ ...filter, userId: event.target.value, skip: 0 })}><option value="">Todos</option>{actors?.warehouseKardexActors.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}</select></label>
        </CardContent></Card>
        {error && <p role="alert" className="text-destructive">No se pudo cargar el kardex. Revisa los filtros y el canal activo.</p>}
        <Card><CardHeader><CardTitle>Movimientos ({totalItems})</CardTitle></CardHeader><CardContent>{/* ECOMM-104: en el celular, una tarjeta por movimiento; la tabla de 8 columnas no cabe. */}<ul className="space-y-2 md:hidden">{data?.warehouseKardex.items.map(row => <li key={row.id} className="rounded-md border p-3 text-sm"><div className="flex items-start justify-between gap-3"><p className="font-medium">{row.operation || KARDEX_TYPE_LABELS[row.type] || row.type}</p><p className={`shrink-0 text-base font-semibold ${row.quantity < 0 ? 'text-destructive' : ''}`}>{row.quantity} {Math.abs(row.quantity) === 1 ? 'par' : 'pares'}</p></div><p className="break-all">{row.modelCode || '-'} / {row.sku}</p><p className="text-muted-foreground">Ubicación {row.locationCode} · Físico {row.onHandAfter} · Reservado {row.allocatedAfter}</p><p className="text-xs text-muted-foreground">{new Date(row.createdAt).toLocaleString('es-EC')} · {row.actorName || 'Sistema'}{kardexReason(row)}</p></li>)}</ul><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[850px] text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-2">Fecha</th><th className="p-2">Modelo / SKU</th><th className="p-2">Ubicación</th><th className="p-2">Tipo</th><th className="p-2 text-right">Cantidad</th><th className="p-2 text-right">Físico</th><th className="p-2 text-right">Reservado</th><th className="p-2">Usuario / motivo</th></tr></thead><tbody>{data?.warehouseKardex.items.map(row => <tr key={row.id} className="border-t"><td className="whitespace-nowrap p-2">{new Date(row.createdAt).toLocaleString('es-EC')}</td><td className="p-2">{row.modelCode || '-'} / {row.sku}</td><td className="p-2">{row.locationCode}</td><td className="p-2">{row.operation || KARDEX_TYPE_LABELS[row.type] || row.type}</td><td className="p-2 text-right">{row.quantity}</td><td className="p-2 text-right">{row.onHandAfter}</td><td className="p-2 text-right">{row.allocatedAfter}</td><td className="p-2">{row.actorName || 'Sistema'}{kardexReason(row)}</td></tr>)}</tbody></table></div><div className="mt-4 flex items-center justify-end gap-3"><Button variant="outline" disabled={filter.skip === 0} onClick={() => setFilter({ ...filter, skip: Math.max(0, filter.skip - filter.take) })}>Anterior</Button><span className="text-sm">{totalItems === 0 ? '0 de 0' : `${filter.skip + 1}-${Math.min(filter.skip + filter.take, totalItems)}`}</span><Button variant="outline" disabled={filter.skip + filter.take >= totalItems} onClick={() => setFilter({ ...filter, skip: filter.skip + filter.take })}>Siguiente</Button></div></CardContent></Card>
    </div>;
}
