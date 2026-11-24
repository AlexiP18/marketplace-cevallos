import { DateRangePicker, getDashboardWidgetRegistry, usePermissions, WidgetFiltersProvider, type DefinedDateRange } from '@vendure/dashboard';
import { useSyncExternalStore } from 'react';
import { orderInsightsWidgets } from './insights-order';

/**
 * ECOMM-114: «Perspectivas» muestra cada bloque en su propia fila y con su alto natural.
 *
 * La cuadrícula de Vendure ponía «Últimos pedidos» y «Resumen de pedidos» a media columna y con alto fijo. La tabla
 * de pedidos es más ancha que media columna: tenía su propia barra horizontal, además de la barra de la página, y
 * sus filas se salían de la tarjeta. Este bloque sustituye la cuadrícula y conserva el selector de fechas.
 */
/** El gráfico de métricas mide su tarjeta para dibujarse: necesita un alto fijo. Los demás crecen con su contenido. */
const FIXED_HEIGHTS: Record<string, number> = { 'metrics-widget': 520 };

function monthToDate(): DefinedDateRange {
    const now = new Date();
    const to = new Date(now); to.setHours(23, 59, 59, 999);
    return { from: new Date(now.getFullYear(), now.getMonth(), 1), to };
}

// El selector (barra de acciones) y las filas (bloque de la página) son extensiones separadas: comparten el rango aquí.
let range = monthToDate();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const setRange = (next: DefinedDateRange) => { range = next; listeners.forEach(listener => listener()); };
const useRange = () => useSyncExternalStore(subscribe, () => range);

export function InsightsDateRange() {
    return <DateRangePicker dateRange={useRange()} onDateRangeChange={setRange} className="mr-2" />;
}

/** Sustituye «Editar diseño»: el orden de las filas es fijo. */
export function NoLayoutEditor() {
    return null;
}

export function InsightsRows() {
    const dateRange = useRange();
    const { hasPermissions } = usePermissions();
    const registry = getDashboardWidgetRegistry();
    const widgets = orderInsightsWidgets(registry.keys())
        .map(id => registry.get(id))
        .filter(widget => widget && (!widget.requiresPermissions?.length || hasPermissions(widget.requiresPermissions)));
    if (!widgets.length) return <p className="py-16 text-center text-muted-foreground">No hay información disponible para tu perfil.</p>;
    return (
        <WidgetFiltersProvider filters={{ dateRange }}>
            <div className="flex w-full flex-col gap-4" data-insights-rows>
                {widgets.map(widget => {
                    const Widget = widget!.component;
                    const height = FIXED_HEIGHTS[widget!.id];
                    return <div key={widget!.id} className="min-w-0" style={height ? { height } : undefined}><Widget id={widget!.id} /></div>;
                })}
            </div>
        </WidgetFiltersProvider>
    );
}
