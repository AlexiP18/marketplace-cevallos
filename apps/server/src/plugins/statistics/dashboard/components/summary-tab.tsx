import { Card, CardContent, TabsContent } from '@vendure/dashboard';
import { Banknote, ChartNoAxesCombined, ChevronDown, Footprints, Minus, ShoppingBag, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo } from 'react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { averagePerOrder, change, money, movingAverage, MOVING_WINDOW, trend, type Day, type Summary, type Trend } from '../statistics-model';
import { useChartMotion } from './chart-motion';
import { KpiSparkline } from './kpi-sparkline';

const TREND_ICON: Record<Trend, typeof TrendingUp> = { up: TrendingUp, down: TrendingDown, flat: Minus };
const TREND_ICON_COLOR: Record<Trend, string> = { up: 'var(--success)', down: 'var(--destructive)', flat: 'var(--muted-foreground)' };

function range(values: Array<number | null>, format: (value: number) => string) {
    const known = values.filter((value): value is number => value !== null);
    if (!known.length) return 'Sin pedidos en el período.';
    return `Por día: mínimo ${format(Math.min(...known))}, máximo ${format(Math.max(...known))}.`;
}

export function SummaryTab({
    summary,
    currency,
    grouping,
    onGroupingChange,
    chart,
    days,
}: {
    summary: Summary;
    currency: string;
    grouping: 'day' | 'week' | 'month';
    onGroupingChange: (value: 'day' | 'week' | 'month') => void;
    chart: Day[];
    days: Day[];
}) {
    const motion = useChartMotion();
    const count = (value: number) => value.toLocaleString('es-EC');
    const cash = (value: number) => money(value, currency);
    const previousAverage = summary.previousOrderCount > 0 ? Math.round(summary.previousArticleSales / summary.previousOrderCount) : 0;
    // recharts reinicia la animación cuando cambia la referencia de los datos: las series se memorizan
    // para que un nuevo render de la página no deje los gráficos vacíos a mitad de animación.
    const series = useMemo(
        () => ({
            sales: days.map(day => day.articleSales),
            orders: days.map(day => day.orderCount),
            pairs: days.map(day => day.pairCount),
            average: averagePerOrder(days),
        }),
        [days],
    );
    const cards = [
        { key: 'sales', label: 'Ventas de artículos', icon: Banknote, value: cash(summary.articleSales), previous: change(summary.previousArticleSales, summary.articleSales), trend: trend(summary.previousArticleSales, summary.articleSales), series: series.sales, format: cash },
        { key: 'orders', label: 'Pedidos pagados', icon: ShoppingBag, value: count(summary.orderCount), previous: change(summary.previousOrderCount, summary.orderCount), trend: trend(summary.previousOrderCount, summary.orderCount), series: series.orders, format: count },
        { key: 'pairs', label: 'Pares vendidos', icon: Footprints, value: count(summary.pairCount), previous: change(summary.previousPairCount, summary.pairCount), trend: trend(summary.previousPairCount, summary.pairCount), series: series.pairs, format: count },
        { key: 'average', label: 'Promedio por pedido', icon: ChartNoAxesCombined, value: cash(summary.averageOrderValue), previous: `${change(previousAverage, summary.averageOrderValue)} · solo artículos, sin envío`, trend: trend(previousAverage, summary.averageOrderValue), series: series.average, format: cash },
    ];
    const span = MOVING_WINDOW[grouping];
    const { data, hasAverage } = useMemo(() => {
        const average = movingAverage(chart.map(period => period.articleSales), span.size);
        return { data: chart.map((period, index) => ({ ...period, movingAverage: average[index] })), hasAverage: average.some(value => value !== null) };
    }, [chart, span.size]);

    return (
        <TabsContent value="resumen" className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {cards.map(card => {
                    const TrendIcon = TREND_ICON[card.trend];
                    return (
                        <Card key={card.label} className="calzarte-metric-card relative" data-kpi-card={card.key}>
                            <CardContent>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="text-sm font-medium text-muted-foreground">{card.label}</div>
                                    <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                                        <card.icon className="size-4" aria-hidden="true" />
                                    </span>
                                </div>
                                <div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{card.value}</div>
                                <KpiSparkline values={card.series} trend={card.trend} summary={range(card.series, card.format)} />
                                <div className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                                    <TrendIcon className="mt-0.5 size-3.5 shrink-0" style={{ color: TREND_ICON_COLOR[card.trend] }} aria-hidden="true" />
                                    <span>{card.previous}</span>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
            <div className="rounded-md border p-4 text-sm">
                Reembolsos registrados para estos pedidos: <strong>{money(summary.refundedAmount, currency)}</strong> · pares asociados a reembolsos: <strong>{summary.refundedPairs}</strong>. El importe de reembolsos puede incluir envío o ajustes generales.
            </div>
            <section className="rounded-md border p-4">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-prose space-y-1">
                        <h2 className="font-medium">Evolución de ventas</h2>
                        <p className="text-xs leading-relaxed text-muted-foreground" data-moving-average-note>
                            {hasAverage
                                ? `La línea es el promedio de ${span.recent}: separa la tendencia de los altibajos de cada período.`
                                : `El promedio de ${span.label} aparece cuando el rango tiene al menos ${span.size} períodos.`}
                        </p>
                    </div>
                    <label className="text-sm">
                        Agrupar por{' '}
                        <select
                            value={grouping}
                            onChange={event => onGroupingChange(event.target.value as 'day' | 'week' | 'month')}
                            className="ml-2 h-9 rounded-md border bg-background px-2"
                        >
                            <option value="day">Día</option>
                            <option value="week">Semana</option>
                            <option value="month">Mes</option>
                        </select>
                    </label>
                </div>
                <div role="img" aria-label={`Gráfico de ventas de artículos por período con el promedio de ${span.label}`} className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={data}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="date" minTickGap={24} />
                            <YAxis tickFormatter={value => String(Math.round(Number(value) / 100))} />
                            <Tooltip
                                cursor={{ fill: 'var(--muted)' }}
                                formatter={value => money(Number(value), currency)}
                                contentStyle={{
                                    backgroundColor: 'var(--popover)',
                                    borderColor: 'var(--border)',
                                    borderRadius: '0.75rem',
                                    color: 'var(--popover-foreground)',
                                }}
                                itemStyle={{ color: 'var(--popover-foreground)' }}
                            />
                            <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                            <Bar dataKey="articleSales" name="Ventas" fill="var(--chart-1)" radius={[5, 5, 0, 0]} {...motion} />
                            {hasAverage && (
                                <Line
                                    type="monotone"
                                    dataKey="movingAverage"
                                    name={`Promedio de ${span.label}`}
                                    stroke="var(--foreground)"
                                    strokeWidth={2}
                                    dot={false}
                                    connectNulls={false}
                                    {...motion}
                                />
                            )}
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
                <details className="group mt-3 text-sm" data-sales-table>
                    <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-1 font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                        Ver los datos del gráfico
                        <ChevronDown className="size-4 transition-transform duration-150 ease-in-out group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                    </summary>
                    <div className="mt-2 max-h-80 overflow-auto rounded-md border" tabIndex={0} role="region" aria-label="Datos del gráfico de ventas">
                        <table className="w-full text-sm">
                            <caption className="sr-only">Ventas de artículos y promedio móvil por período</caption>
                            <thead className="bg-muted/50 text-left">
                                <tr>
                                    <th scope="col" className="p-2">Período</th>
                                    <th scope="col" className="p-2 text-right">Pedidos</th>
                                    <th scope="col" className="p-2 text-right">Pares</th>
                                    <th scope="col" className="p-2 text-right">Ventas</th>
                                    <th scope="col" className="p-2 text-right">Promedio de {span.label}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.map(period => (
                                    <tr key={period.date} className="border-t">
                                        <td className="p-2">{period.date}</td>
                                        <td className="p-2 text-right tabular-nums">{count(period.orderCount)}</td>
                                        <td className="p-2 text-right tabular-nums">{count(period.pairCount)}</td>
                                        <td className="p-2 text-right tabular-nums">{cash(period.articleSales)}</td>
                                        <td className="p-2 text-right tabular-nums">{period.movingAverage === null ? 'Sin datos suficientes' : cash(period.movingAverage)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </details>
            </section>
        </TabsContent>
    );
}
