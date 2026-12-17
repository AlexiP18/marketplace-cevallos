import { Button } from '@vendure/dashboard';
import { Eye, EyeOff } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { DIMENSION_LABELS, percentOf, segmentSlices, type Segment } from '../statistics-model';
import { useChartMotion } from './chart-motion';

const SLICE_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
const OTHERS_COLOR = 'var(--muted-foreground)';

/**
 * ECOMM-237: pares vendidos por categoría en una dona. Cada fila de la leyenda dice la cantidad y el
 * porcentaje, y al pulsarla la categoría sale o vuelve al total; el color no es la única pista.
 */
export function SegmentDonut({ segments, dimension }: { segments: Segment[]; dimension: string }) {
    const motion = useChartMotion();
    const [hidden, setHidden] = useState<string[]>([]);
    const [highlighted, setHighlighted] = useState<string | null>(null);
    const slices = useMemo(
        () =>
            segmentSlices(segments, dimension).map((slice, index) => ({
                ...slice,
                color: slice.others ? OTHERS_COLOR : SLICE_COLORS[index % SLICE_COLORS.length],
            })),
        [segments, dimension],
    );
    // Misma referencia entre renders: recharts reinicia la animación cuando cambian los datos.
    const visible = useMemo(() => slices.filter(slice => !hidden.includes(slice.key)), [slices, hidden]);
    const total = visible.reduce((sum, slice) => sum + slice.pairCount, 0);
    const emphasis = highlighted && visible.some(slice => slice.key === highlighted) ? highlighted : null;
    const dimensionLabel = DIMENSION_LABELS[dimension] ?? dimension;

    if (!slices.length) {
        return (
            <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground" data-segment-donut="empty">
                No hay pares vendidos en este período para repartir por {dimensionLabel}. Amplía el rango de fechas para ver la distribución.
            </div>
        );
    }

    const toggle = (key: string) => setHidden(current => (current.includes(key) ? current.filter(item => item !== key) : [...current, key]));

    return (
        <section className="grid items-center gap-6 rounded-md border p-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]" data-segment-donut={dimension} aria-labelledby="segment-donut-title">
            <h2 id="segment-donut-title" className="font-medium md:col-span-2">Pares vendidos por {dimensionLabel}</h2>
            <div className="relative mx-auto aspect-square w-full max-w-60">
                <div aria-hidden="true" className="h-full w-full">
                    {total > 0 && (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={visible}
                                    dataKey="pairCount"
                                    nameKey="label"
                                    rootTabIndex={-1}
                                    innerRadius="62%"
                                    outerRadius="96%"
                                    paddingAngle={visible.length > 1 ? 1.5 : 0}
                                    stroke="var(--background)"
                                    strokeWidth={2}
                                    {...motion}
                                >
                                    {visible.map(slice => (
                                        <Cell key={slice.key} fill={slice.color} fillOpacity={emphasis && emphasis !== slice.key ? 0.35 : 1} />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" data-segment-total>
                    <span className="text-2xl font-semibold tabular-nums">{total.toLocaleString('es-EC')}</span>
                    <span className="text-xs text-muted-foreground">{total === 1 ? 'par' : 'pares'}{hidden.length ? ' visibles' : ''}</span>
                </div>
            </div>
            <div className="min-w-0 space-y-2">
                <p className="text-xs text-muted-foreground" id="segment-donut-help">
                    Pulsa una categoría para sacarla del total o volver a sumarla.
                </p>
                <ul className="grid gap-2" aria-describedby="segment-donut-help">
                    {slices.map(slice => {
                        const shown = !hidden.includes(slice.key);
                        const Icon = shown ? Eye : EyeOff;
                        const detail = shown
                            ? `${slice.pairCount.toLocaleString('es-EC')} de ${total.toLocaleString('es-EC')} pares (${percentOf(slice.pairCount, total)} %)`
                            : `${slice.pairCount.toLocaleString('es-EC')} pares, fuera del total`;
                        return (
                            <li key={slice.key}>
                                <button
                                    type="button"
                                    aria-pressed={shown}
                                    onClick={() => toggle(slice.key)}
                                    onMouseEnter={() => setHighlighted(slice.key)}
                                    onMouseLeave={() => setHighlighted(null)}
                                    onFocus={() => setHighlighted(slice.key)}
                                    onBlur={() => setHighlighted(null)}
                                    className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                                    data-segment-slice={slice.label}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="size-3 shrink-0 rounded-full border-2"
                                        style={{ borderColor: slice.color, backgroundColor: shown ? slice.color : 'transparent' }}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className={`block [overflow-wrap:anywhere] ${shown ? 'font-medium' : 'text-muted-foreground line-through'}`}>
                                            {slice.label}
                                            {slice.others > 0 && <span className="font-normal text-muted-foreground"> ({slice.others} categorías)</span>}
                                        </span>
                                        <span className="block text-xs tabular-nums text-muted-foreground">{detail}</span>
                                    </span>
                                    <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                </button>
                            </li>
                        );
                    })}
                </ul>
                {hidden.length > 0 && (
                    <Button type="button" variant="outline" size="sm" className="min-h-9" onClick={() => setHidden([])}>
                        Mostrar todas
                    </Button>
                )}
                {total === 0 && <p className="text-sm text-muted-foreground" role="status">Todas las categorías están fuera del total. Pulsa una para volver a verla.</p>}
            </div>
        </section>
    );
}
