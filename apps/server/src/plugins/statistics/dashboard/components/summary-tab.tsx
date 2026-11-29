import { Card, CardContent, TabsContent } from '@vendure/dashboard';
import { Banknote, ChartNoAxesCombined, Footprints, ShoppingBag } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { change, money, type Day, type Summary } from '../statistics-model';

export function SummaryTab({
    summary,
    currency,
    grouping,
    onGroupingChange,
    chart,
}: {
    summary: Summary;
    currency: string;
    grouping: 'day' | 'week' | 'month';
    onGroupingChange: (value: 'day' | 'week' | 'month') => void;
    chart: Day[];
}) {
    const cards = [
        { label: 'Ventas de artículos', icon: Banknote, value: money(summary.articleSales, currency), previous: change(summary.previousArticleSales, summary.articleSales) },
        { label: 'Pedidos pagados', icon: ShoppingBag, value: summary.orderCount.toLocaleString('es-EC'), previous: change(summary.previousOrderCount, summary.orderCount) },
        { label: 'Pares vendidos', icon: Footprints, value: summary.pairCount.toLocaleString('es-EC'), previous: change(summary.previousPairCount, summary.pairCount) },
        { label: 'Promedio por pedido', icon: ChartNoAxesCombined, value: money(summary.averageOrderValue, currency), previous: 'Solo artículos, sin envío' },
    ];

    return (
        <TabsContent value="resumen" className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {cards.map(card => (
                    <Card key={card.label} className="calzarte-metric-card">
                        <CardContent>
                            <div className="flex items-start justify-between gap-3">
                                <div className="text-sm font-medium text-muted-foreground">{card.label}</div>
                                <span className="rounded-lg bg-accent p-2 text-accent-foreground">
                                    <card.icon className="size-4" aria-hidden="true" />
                                </span>
                            </div>
                            <div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{card.value}</div>
                            <div className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.previous}</div>
                        </CardContent>
                    </Card>
                ))}
            </div>
            <div className="rounded-md border p-4 text-sm">
                Reembolsos registrados para estos pedidos: <strong>{money(summary.refundedAmount, currency)}</strong> · pares asociados a reembolsos: <strong>{summary.refundedPairs}</strong>. El importe de reembolsos puede incluir envío o ajustes generales.
            </div>
            <section className="rounded-md border p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-medium">Evolución de ventas</h2>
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
                <div role="img" aria-label="Gráfico de ventas de artículos por período" className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chart}>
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
                            <Bar dataKey="articleSales" name="Ventas" fill="var(--chart-1)" radius={[5, 5, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </section>
        </TabsContent>
    );
}
