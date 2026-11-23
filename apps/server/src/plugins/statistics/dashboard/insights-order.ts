/** ECOMM-114: orden fijo de las filas de «Perspectivas»; los bloques de otras extensiones van al final. */
export const INSIGHTS_ROW_ORDER = ['metrics-widget', 'orders-summary-widget', 'latest-orders-widget'];

export function orderInsightsWidgets(ids: Iterable<string>) {
    const all = [...ids];
    return [...INSIGHTS_ROW_ORDER.filter(id => all.includes(id)), ...all.filter(id => !INSIGHTS_ROW_ORDER.includes(id))];
}
