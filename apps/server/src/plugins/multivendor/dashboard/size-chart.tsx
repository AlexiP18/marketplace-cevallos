import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Check, Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { checkSizeBlocks, normalizeSize, SIZE_BLOCKS, SIZE_CHART_LIMITS, sizeBlockOf, validateSizeChart, type SizeBlockId, type WorkshopSize } from '../size-chart';
import { useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';

type Chart = { sizes: WorkshopSize[]; productSizes: string[]; configured: boolean };
type Unit = 'cm' | 'mm';
type Row = { key: number; size: string; length: string; block: SizeBlockId };

const chartQuery = `query CurrentWorkshopSizeChart { currentWorkshopSizeChart { sizes { size lengthMm } productSizes configured } }`;
const saveMutation = `mutation UpdateWorkshopSizeChart($sizes: [WorkshopSizeInput!]!) { updateCurrentWorkshopSizeChart(sizes: $sizes) { configured } }`;
const resetMutation = `mutation ResetWorkshopSizeChart { resetCurrentWorkshopSizeChart { configured } }`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const cell = 'h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm';

let nextKey = 1;
const formatLength = (mm: number, unit: Unit) => (unit === 'cm' ? (mm / 10).toFixed(1) : String(mm));
/** Convierte el texto escrito (con coma o punto decimal) a milímetros enteros; NaN si no es un número. */
const toMm = (text: string, unit: Unit) => {
    const value = Number(text.trim().replace(',', '.'));
    return text.trim() && Number.isFinite(value) ? Math.round(unit === 'cm' ? value * 10 : value) : NaN;
};
const rowsFrom = (sizes: WorkshopSize[], unit: Unit): Row[] => sizes.map(entry => ({ key: nextKey++, size: entry.size, length: formatLength(entry.lengthMm, unit), block: sizeBlockOf(entry.size) }));
const equivalent = (mm: number, unit: Unit) => (Number.isNaN(mm) ? '—' : unit === 'cm' ? `${mm} mm` : `${(mm / 10).toFixed(1)} cm`);

/**
 * ECOMM-139: un bloque de la tabla (Pequeño, Mediano o Grande). Las medidas se leen como texto; «Editar» habilita los
 * campos de ese bloque y permite agregar o quitar tallas.
 */
function SizeBlock({ block, rows, unit, editing, full, onEdit, onUpdate, onRemove, onAdd }: {
    block: typeof SIZE_BLOCKS[number]; rows: Row[]; unit: Unit; editing: boolean; full: boolean;
    onEdit: (editing: boolean) => void; onUpdate: (key: number, patch: Partial<Row>) => void; onRemove: (key: number) => void; onAdd: () => void;
}) {
    return <Card data-size-block={block.id}>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">{block.label} <span className="font-normal text-muted-foreground">({block.range})</span></CardTitle>
            <Button type="button" size="sm" variant={editing ? 'default' : 'outline'} onClick={() => onEdit(!editing)} aria-pressed={editing}>
                {editing ? <><Check className="mr-1 size-4" />Listo</> : <><Pencil className="mr-1 size-4" />Editar</>}
            </Button>
        </CardHeader>
        <CardContent className="space-y-3">
            <table className="w-full table-fixed text-sm">
                <colgroup><col style={{ width: editing ? '4.5rem' : '5rem' }} /><col /><col style={{ width: '5.5rem' }} />{editing && <col style={{ width: '2.5rem' }} />}</colgroup>
                <thead><tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Número</th>
                    <th className="pb-2 font-medium">Largo del pie ({unit})</th>
                    <th className="pb-2 font-medium">Equivale a</th>
                    {editing && <th className="pb-2"><span className="sr-only">Acciones</span></th>}
                </tr></thead>
                <tbody>
                    {rows.map(row => {
                        const mm = toMm(row.length, unit);
                        return <tr key={row.key} className="border-t">
                            {editing
                                ? <>
                                    <td className="py-1.5 pr-2"><input className={cell} value={row.size} inputMode="decimal" placeholder={block.range.split('–')[0]} aria-label={`Número de calzado (${block.label})`} onChange={event => onUpdate(row.key, { size: event.target.value })} /></td>
                                    <td className="py-1.5 pr-2"><input className={cell} value={row.length} inputMode="decimal" placeholder={unit === 'cm' ? '24.5' : '245'} aria-label={`Largo del pie en ${unit}`} onChange={event => onUpdate(row.key, { length: event.target.value })} /></td>
                                </>
                                : <>
                                    <td className="py-2 pr-2 font-semibold tabular-nums">{row.size || '—'}</td>
                                    <td className="py-2 pr-2 tabular-nums">{row.length ? `${row.length} ${unit}` : '—'}</td>
                                </>}
                            <td className="py-2 pr-2 font-mono text-xs text-muted-foreground">{equivalent(mm, unit)}</td>
                            {editing && <td className="py-1.5 text-right"><Button type="button" variant="ghost" size="icon" aria-label={`Quitar el número ${row.size || 'sin número'}`} onClick={() => onRemove(row.key)}><Trash2 className="size-4" /></Button></td>}
                        </tr>;
                    })}
                    {!rows.length && <tr><td colSpan={editing ? 4 : 3} className="py-3 text-muted-foreground">Sin tallas en este rango.</td></tr>}
                </tbody>
            </table>
            {editing && <Button type="button" variant="outline" size="sm" disabled={full} onClick={onAdd}><Plus className="mr-1 size-4" />Agregar talla</Button>}
        </CardContent>
    </Card>;
}

function SizeChartForm({ chart }: { chart: Chart }) {
    const client = useQueryClient();
    const [unit, setUnit] = useState<Unit>('cm');
    const [rows, setRows] = useState<Row[]>(() => rowsFrom(chart.sizes, 'cm'));
    const [editing, setEditing] = useState<Set<SizeBlockId>>(() => new Set());
    const [busy, setBusy] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(error, setError, 'error');
    const missing = chart.productSizes.filter(size => !rows.some(row => normalizeSize(row.size) === size));
    const full = rows.length >= SIZE_CHART_LIMITS.maxEntries;

    const update = (key: number, patch: Partial<Row>) => { setRows(current => current.map(row => (row.key === key ? { ...row, ...patch } : row))); setMessage(''); };
    const setBlockEditing = (block: SizeBlockId, value: boolean) => setEditing(current => { const next = new Set(current); if (value) next.add(block); else next.delete(block); return next; });
    const switchUnit = (next: Unit) => {
        if (next === unit) return;
        // Convierte lo escrito para no perder valores al cambiar de unidad.
        setRows(current => current.map(row => { const mm = toMm(row.length, unit); return { ...row, length: Number.isNaN(mm) ? row.length : formatLength(mm, next) }; }));
        setUnit(next);
    };
    const addMissing = () => {
        setRows(current => [...current, ...missing.map(size => ({ key: nextKey++, size, length: '', block: sizeBlockOf(size) }))]);
        setEditing(current => new Set([...current, ...missing.map(sizeBlockOf)]));
    };

    async function save(event: FormEvent) {
        event.preventDefault();
        const filled = rows.filter(row => row.size.trim() || row.length.trim());
        const blockError = checkSizeBlocks(filled);
        if (blockError) { setError(blockError); return; }
        const checked = validateSizeChart(filled.map(row => ({ size: row.size, lengthMm: toMm(row.length, unit) })));
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true); setError(''); setMessage('');
        try {
            await api.mutate(saveMutation, { sizes: checked.value });
            await client.invalidateQueries({ queryKey: ['workshop-size-chart'] });
            setRows(rowsFrom(checked.value, unit));
            setEditing(new Set());
            setMessage('Tabla guardada. La tienda la muestra en unos minutos.');
        } catch (cause) { setError(reason(cause, 'No se pudo guardar la tabla.')); }
        finally { setBusy(false); }
    }

    async function reset() {
        setBusy(true); setError(''); setMessage('');
        try {
            await api.mutate(resetMutation, {});
            setConfirmReset(false);
            await client.invalidateQueries({ queryKey: ['workshop-size-chart'] });
        } catch (cause) { setError(reason(cause, 'No se pudo restablecer la tabla.')); }
        finally { setBusy(false); }
    }

    const sorted = (block: SizeBlockId) => rows.filter(row => row.block === block)
        .sort((a, b) => (Number(normalizeSize(a.size)) || Infinity) - (Number(normalizeSize(b.size)) || Infinity) || a.key - b.key);

    return <form onSubmit={event => void save(event)} className="space-y-5">
        {chart.configured
            ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200">La tienda muestra tu tabla propia a los compradores.</p>
            : <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                Estás usando la <strong>tabla de referencia general</strong>, con medidas promedio del 20 al 45. La tienda la muestra como referencia.
                Ajusta las medidas a tu horma y guarda para publicar tu tabla propia.
            </p>}
        <Card>
            <CardHeader>
                <CardTitle>Medidas por número</CardTitle>
                <CardDescription>
                    Para cada número, el largo del pie (del talón al dedo más largo) que calza bien con tu horma. Pulsa «Editar» en un
                    bloque para cambiar sus medidas o agregar tallas.
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
                <span className="text-sm">Unidad:</span>
                {(['cm', 'mm'] as const).map(option => <button key={option} type="button" aria-pressed={unit === option} onClick={() => switchUnit(option)}
                    className={`rounded-full border px-3 py-1 text-sm ${unit === option ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary'}`}>{option}</button>)}
                {missing.length > 0 && <Button type="button" variant="outline" size="sm" className="ml-auto" title={missing.join(', ')} disabled={rows.length + missing.length > SIZE_CHART_LIMITS.maxEntries} onClick={addMissing}>
                    {missing.length === 1 ? `Agregar el número ${missing[0]} de mis productos` : `Agregar ${missing.length} números de mis productos`}
                </Button>}
            </CardContent>
        </Card>
        <div className="grid gap-4 md:grid-cols-2" data-size-blocks>
            {SIZE_BLOCKS.map(block => <SizeBlock key={block.id} block={block} rows={sorted(block.id)} unit={unit} editing={editing.has(block.id)} full={full}
                onEdit={value => setBlockEditing(block.id, value)} onUpdate={update}
                onRemove={key => setRows(current => current.filter(row => row.key !== key))}
                onAdd={() => setRows(current => [...current, { key: nextKey++, size: '', length: '', block: block.id }])} />)}
        </div>
        <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : chart.configured ? 'Guardar tabla' : 'Guardar como mi tabla'}</Button>
            {chart.configured && <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmReset(true)}>Volver a la tabla de referencia</Button>}
        </div>
        <ConfirmDialog
            open={confirmReset}
            onOpenChange={setConfirmReset}
            title="Volver a la tabla de referencia"
            description="Se borrarán las medidas que guardaste para tu horma y la tienda mostrará la tabla de referencia general. Esta acción no se puede deshacer."
            confirmLabel={busy ? 'Borrando…' : 'Borrar mis medidas'}
            variant="destructive"
            busy={busy}
            onConfirm={reset}
        />
    </form>;
}

function SizeChartPage() {
    const { activeChannel } = useChannel();
    const chart = useQuery({ queryKey: ['workshop-size-chart', activeChannel?.id], queryFn: () => api.query(chartQuery) as Promise<{ currentWorkshopSizeChart: Chart }> });
    const [version, setVersion] = useState(0);
    useEffect(() => setVersion(value => value + 1), [chart.dataUpdatedAt]);
    return <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <Ruler className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Tabla de tallas</h1>
                <p className="mt-1 text-sm text-muted-foreground">Cada taller usa su propia horma: publica cuánto mide cada número para que tus compradores elijan bien.</p>
            </div>
        </header>
        {chart.isLoading ? <p>Cargando…</p> : chart.error ? <p role="alert">{reason(chart.error, 'No se pudo cargar la tabla de tallas.')}</p>
            : chart.data && <SizeChartForm key={version} chart={chart.data.currentWorkshopSizeChart} />}
    </div>;
}

export const sizeChartRoute: DashboardRouteDefinition = {
    path: '/my-size-chart',
    navMenuItem: { sectionId: 'multivendor', id: 'my-size-chart', title: 'Tabla de tallas', icon: Ruler, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: [{ label: 'Mi almacén', path: '/my-warehouse' }, { label: 'Tabla de tallas' }] }),
    component: SizeChartPage,
};
