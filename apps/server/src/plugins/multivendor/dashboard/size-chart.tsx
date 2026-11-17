import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Plus, Ruler, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { SIZE_CHART_LIMITS, normalizeSize, validateSizeChart, type WorkshopSize } from '../size-chart';

type Chart = { sizes: WorkshopSize[]; productSizes: string[]; configured: boolean };
type Unit = 'cm' | 'mm';
type Row = { key: number; size: string; length: string };

const chartQuery = `query CurrentWorkshopSizeChart { currentWorkshopSizeChart { sizes { size lengthMm } productSizes configured } }`;
const saveMutation = `mutation UpdateWorkshopSizeChart($sizes: [WorkshopSizeInput!]!) { updateCurrentWorkshopSizeChart(sizes: $sizes) { configured } }`;
const resetMutation = `mutation ResetWorkshopSizeChart { resetCurrentWorkshopSizeChart { configured } }`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const cell = 'h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm sm:px-3';

let nextKey = 1;
const formatLength = (mm: number, unit: Unit) => (unit === 'cm' ? (mm / 10).toFixed(1) : String(mm));
/** Convierte el texto escrito (con coma o punto decimal) a milímetros enteros; NaN si no es un número. */
const toMm = (text: string, unit: Unit) => {
    const value = Number(text.trim().replace(',', '.'));
    return text.trim() && Number.isFinite(value) ? Math.round(unit === 'cm' ? value * 10 : value) : NaN;
};
const rowsFrom = (sizes: WorkshopSize[], unit: Unit): Row[] => sizes.map(entry => ({ key: nextKey++, size: entry.size, length: formatLength(entry.lengthMm, unit) }));

function SizeChartForm({ chart }: { chart: Chart }) {
    const client = useQueryClient();
    const [unit, setUnit] = useState<Unit>('cm');
    const [rows, setRows] = useState<Row[]>(() => rowsFrom(chart.sizes, 'cm'));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const missing = chart.productSizes.filter(size => !rows.some(row => normalizeSize(row.size) === size));

    const update = (key: number, patch: Partial<Row>) => { setRows(current => current.map(row => (row.key === key ? { ...row, ...patch } : row))); setMessage(''); };
    const switchUnit = (next: Unit) => {
        if (next === unit) return;
        // Convierte lo escrito para no perder valores al cambiar de unidad.
        setRows(current => current.map(row => { const mm = toMm(row.length, unit); return { ...row, length: Number.isNaN(mm) ? row.length : formatLength(mm, next) }; }));
        setUnit(next);
    };

    async function save(event: FormEvent) {
        event.preventDefault();
        const entries = rows.filter(row => row.size.trim() || row.length.trim()).map(row => ({ size: row.size, lengthMm: toMm(row.length, unit) }));
        const checked = validateSizeChart(entries);
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true); setError(''); setMessage('');
        try {
            await api.mutate(saveMutation, { sizes: checked.value });
            await client.invalidateQueries({ queryKey: ['workshop-size-chart'] });
            setRows(rowsFrom(checked.value, unit));
            setMessage('Tabla guardada. La tienda la muestra en unos minutos.');
        } catch (cause) { setError(reason(cause, 'No se pudo guardar la tabla.')); }
        finally { setBusy(false); }
    }

    async function reset() {
        if (!window.confirm('¿Volver a la tabla de referencia? Se borrarán las medidas que guardaste para tu horma.')) return;
        setBusy(true); setError(''); setMessage('');
        try {
            await api.mutate(resetMutation, {});
            await client.invalidateQueries({ queryKey: ['workshop-size-chart'] });
        } catch (cause) { setError(reason(cause, 'No se pudo restablecer la tabla.')); }
        finally { setBusy(false); }
    }

    return <form onSubmit={event => void save(event)} className="space-y-5">
        {chart.configured
            ? <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">La tienda muestra tu tabla propia a los compradores.</p>
            : <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                Estás usando la <strong>tabla de referencia general</strong>, con medidas promedio del 20 al 45. La tienda la muestra como referencia.
                Ajusta las medidas a tu horma y guarda para publicar tu tabla propia.
            </p>}
        <Card>
            <CardHeader>
                <CardTitle>Medidas por número</CardTitle>
                <CardDescription>
                    Para cada número, indica el largo del pie (del talón al dedo más largo) que calza bien con tu horma.
                    Los compradores comparan esta medida con la de su pie antes de elegir el número.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm">Unidad para escribir:</span>
                    {(['cm', 'mm'] as const).map(option => <button key={option} type="button" aria-pressed={unit === option} onClick={() => switchUnit(option)}
                        className={`rounded-full border px-3 py-1 text-sm ${unit === option ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary'}`}>{option}</button>)}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full table-fixed text-sm">
                        <colgroup><col style={{ width: '4.5rem' }} /><col /><col style={{ width: '5.5rem' }} /><col style={{ width: '2.75rem' }} /></colgroup>
                        <thead><tr className="text-left text-muted-foreground">
                            <th className="pb-2 font-medium">Número</th>
                            <th className="pb-2 font-medium">Largo del pie ({unit})</th>
                            <th className="pb-2 font-medium">Equivale a</th>
                            <th className="pb-2"><span className="sr-only">Acciones</span></th>
                        </tr></thead>
                        <tbody>
                            {rows.map(row => {
                                const mm = toMm(row.length, unit);
                                return <tr key={row.key} className="border-t">
                                    <td className="py-2 pr-2"><input className={cell} value={row.size} inputMode="decimal" placeholder="38" aria-label="Número de calzado" onChange={event => update(row.key, { size: event.target.value })} /></td>
                                    <td className="py-2 pr-2"><input className={cell} value={row.length} inputMode="decimal" placeholder={unit === 'cm' ? '24.5' : '245'} aria-label={`Largo del pie en ${unit}`} onChange={event => update(row.key, { length: event.target.value })} /></td>
                                    <td className="py-2 pr-2 font-mono text-xs text-muted-foreground sm:text-sm">{Number.isNaN(mm) ? '—' : unit === 'cm' ? `${mm} mm` : `${(mm / 10).toFixed(1)} cm`}</td>
                                    <td className="py-2 text-right"><Button type="button" variant="ghost" size="icon" aria-label={`Quitar el número ${row.size || 'sin número'}`} onClick={() => setRows(current => current.filter(item => item.key !== row.key))}><Trash2 className="size-4" /></Button></td>
                                </tr>;
                            })}
                            {!rows.length && <tr><td colSpan={4} className="py-4 text-muted-foreground">Aún no hay números. Agrégalos uno a uno o carga los de tus productos.</td></tr>}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" disabled={rows.length >= SIZE_CHART_LIMITS.maxEntries} onClick={() => setRows(current => [...current, { key: nextKey++, size: '', length: '' }])}><Plus className="mr-2 size-4" />Agregar número</Button>
                    {missing.length > 0 && <Button type="button" variant="outline" title={missing.join(', ')}
                        onClick={() => setRows(current => [...current, ...missing.map(size => ({ key: nextKey++, size, length: '' }))])}>
                        {missing.length === 1 ? `Agregar el número ${missing[0]} de mis productos` : `Agregar ${missing.length} números de mis productos`}
                    </Button>}
                </div>
            </CardContent>
        </Card>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
        <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : chart.configured ? 'Guardar tabla' : 'Guardar como mi tabla'}</Button>
            {chart.configured && <Button type="button" variant="outline" disabled={busy} onClick={() => void reset()}>Volver a la tabla de referencia</Button>}
        </div>
    </form>;
}

function SizeChartPage() {
    const { activeChannel } = useChannel();
    const chart = useQuery({ queryKey: ['workshop-size-chart', activeChannel?.id], queryFn: () => api.query(chartQuery) as Promise<{ currentWorkshopSizeChart: Chart }> });
    const [version, setVersion] = useState(0);
    useEffect(() => setVersion(value => value + 1), [chart.dataUpdatedAt]);
    return <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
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
