/** ECOMM-185: filas de precios estimados ordenadas por el precio de una columna; sin orden, como se armaron. */
export function sortPriceRows<T extends { prices: number[] }>(rows: T[], column: number | undefined, direction: 'asc' | 'desc' | undefined) {
    if (column === undefined || !direction) return rows;
    return [...rows].sort((a, b) => (direction === 'asc' ? 1 : -1) * ((a.prices[column] ?? 0) - (b.prices[column] ?? 0)));
}
