import { useId, useMemo } from 'react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import type { Trend } from '../statistics-model';
import { useChartMotion } from './chart-motion';

export const TREND_COLOR: Record<Trend, string> = {
    up: 'var(--success)',
    down: 'var(--destructive)',
    flat: 'var(--chart-1)',
};

/**
 * ECOMM-237: curva diaria de una tarjeta del Resumen. Es un apoyo visual: el lector de pantalla recibe
 * el mínimo y el máximo como texto, y la tendencia la dice el texto de la tarjeta, no el color.
 */
export function KpiSparkline({ values, trend, summary }: { values: Array<number | null>; trend: Trend; summary: string }) {
    const gradient = useId().replace(/:/g, '');
    const motion = useChartMotion();
    const data = useMemo(() => values.map((value, index) => ({ index, value })), [values]);
    const color = TREND_COLOR[trend];
    // Con pocos días con datos, la curva sola no se distingue: se marcan los puntos.
    const sparse = values.filter(value => value !== null).length <= 3;

    return (
        <div className="relative mt-3 h-12 w-full" data-kpi-sparkline={trend}>
            <span className="sr-only">{summary}</span>
            <div aria-hidden="true" className="h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 4, right: 3, bottom: 4, left: 3 }}>
                        <defs>
                            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                                <stop offset="100%" stopColor={color} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <YAxis hide domain={['dataMin', 'dataMax']} />
                        <Area
                            type="monotone"
                            dataKey="value"
                            stroke={color}
                            strokeWidth={2}
                            fill={`url(#${gradient})`}
                            connectNulls
                            dot={sparse ? { r: 2.5, fill: color, strokeWidth: 0 } : false}
                            activeDot={false}
                            {...motion}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
