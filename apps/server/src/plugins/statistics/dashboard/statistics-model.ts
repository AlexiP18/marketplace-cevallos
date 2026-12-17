import type { StatisticsReportDocument } from '../../shared/dashboard/statistics-report-pdf';

export type Summary = {
    currencyCode: string;
    orderCount: number;
    pairCount: number;
    refundedPairs: number;
    articleSales: number;
    refundedAmount: number;
    averageOrderValue: number;
    previousOrderCount: number;
    previousPairCount: number;
    previousArticleSales: number;
};
export type Day = { date: string; orderCount: number; pairCount: number; articleSales: number };
export type Variant = {
    variantId: string;
    productId: string;
    productName: string;
    productCode: string;
    sku: string;
    color: string;
    size: string;
    upper: string;
    sole: string;
    gender: string;
    type: string;
    style: string;
    pairCount: number;
    refundedPairs: number;
    articleSales: number;
    stockOnHand: number;
    stockAllocated: number;
    tracksInventory: boolean;
    outOfStockThreshold: number;
    inCatalog: boolean;
};
export type Overview = {
    modelCount: number;
    variantCount: number;
    unsoldModelCount: number;
    stagnantModelCount: number;
    trackedVariantCount: number;
    physicalPairs: number;
    allocatedPairs: number;
    depletedVariantCount: number;
};
export type Segment = { dimension: string; value: string; pairCount: number; stockAvailable: number };
export type MatrixCell = { color: string; size: string; pairCount: number; stockAvailable: number };
export type Report = { summary: Summary; days: Day[]; overview: Overview; segments: Segment[]; matrix: MatrixCell[]; variants: Variant[] };
export type ProductTotal = { id: string; name: string; code: string; pairCount: number; refundedPairs: number; articleSales: number; available: number };
export type ReportTab = 'resumen' | 'productos' | 'matriz' | 'inventario' | 'catalogo';
export type CatalogRow = { id: string; code: string; name: string; variants: number; tracked: number; withoutSales: number; sold: number; stock: number };

export const REPORT_TITLES: Record<ReportTab, string> = {
    resumen: 'Resumen de ventas',
    productos: 'Productos y variantes',
    matriz: 'Tallas y colores',
    inventario: 'Inventario y reposición',
    catalogo: 'Catálogo y rotación',
};

export const DIMENSION_LABELS: Record<string, string> = {
    gender: 'género',
    type: 'tipo',
    style: 'estilo',
    upper: 'capellada',
    sole: 'suela',
};

export const STATISTICS_QUERY = `query FootwearStatistics($input: FootwearStatisticsInput!) {
    footwearStatistics(input: $input) {
        summary { currencyCode orderCount pairCount refundedPairs articleSales refundedAmount averageOrderValue previousOrderCount previousPairCount previousArticleSales }
        days { date orderCount pairCount articleSales }
        overview { modelCount variantCount unsoldModelCount stagnantModelCount trackedVariantCount physicalPairs allocatedPairs depletedVariantCount }
        segments { dimension value pairCount stockAvailable }
        matrix { color size pairCount stockAvailable }
        variants { variantId productId productName productCode sku color size upper sole gender type style pairCount refundedPairs articleSales stockOnHand stockAllocated tracksInventory outOfStockThreshold inCatalog }
    }
}`;

export const DAY_MS = 86_400_000;
const businessDate = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' });

export function dayKey(value: Date) {
    const parts = Object.fromEntries(businessDate.formatToParts(value).map(part => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
}

export function startOfDay(value: string) {
    return new Date(`${value}T00:00:00-05:00`);
}

export function money(cents: number, currency: string) {
    return new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(cents / 100);
}

export function available(row: Variant) {
    return Math.max(0, row.stockOnHand - row.stockAllocated);
}

export function saleable(row: Variant) {
    return Math.max(0, row.stockOnHand - row.stockAllocated - row.outOfStockThreshold);
}

export function netSold(row: Variant) {
    return Math.max(0, row.pairCount - row.refundedPairs);
}

export function coverage(stock: number, sold: number, days: number) {
    return sold > 0 ? Math.round(stock * days / sold) : null;
}

export function reorder(row: Variant, days: number, leadDays: number, safetyStock: number) {
    if (netSold(row) === 0) return 0;
    return Math.max(0, Math.ceil(netSold(row) * leadDays / days) + safetyStock - available(row));
}

export function change(previous: number, current: number) {
    if (previous === 0) return current === 0 ? 'Sin variación' : 'Nuevo en este período';
    const percent = Math.round((current - previous) / previous * 100);
    return `${percent > 0 ? '+' : ''}${percent}% frente al período anterior`;
}

/** ECOMM-237: períodos que suma el promedio móvil de «Evolución de ventas» según la agrupación. */
export const MOVING_WINDOW: Record<'day' | 'week' | 'month', { size: number; label: string; recent: string }> = {
    day: { size: 7, label: '7 días', recent: 'los últimos 7 días' },
    week: { size: 4, label: '4 semanas', recent: 'las últimas 4 semanas' },
    month: { size: 3, label: '3 meses', recent: 'los últimos 3 meses' },
};

/** Promedio de los últimos `size` valores; null hasta juntar la ventana completa. */
export function movingAverage(values: number[], size: number): Array<number | null> {
    let sum = 0;
    return values.map((value, index) => {
        sum += value;
        if (index >= size) sum -= values[index - size];
        return index + 1 >= size ? Math.round(sum / size) : null;
    });
}

export type Trend = 'up' | 'down' | 'flat';

/** Sentido de la cifra frente al período anterior; acompaña al texto de `change`, nunca lo reemplaza. */
export function trend(previous: number, current: number): Trend {
    if (current > previous) return 'up';
    if (current < previous) return 'down';
    return 'flat';
}

/** Promedio por pedido de cada día; null en los días sin pedidos para no dibujar caídas a cero. */
export function averagePerOrder(days: Day[]) {
    return days.map(day => (day.orderCount > 0 ? Math.round(day.articleSales / day.orderCount) : null));
}

export type Slice = { key: string; label: string; pairCount: number; others: number };

/** Las `limit` categorías con más pares vendidos y el resto sumado en «Otros». */
export function segmentSlices(segments: Segment[], dimension: string, limit = 5): Slice[] {
    const rows = segments
        .filter(row => row.dimension === dimension && row.pairCount > 0)
        .sort((a, b) => b.pairCount - a.pairCount || a.value.localeCompare(b.value, 'es'));
    const slices: Slice[] = rows.slice(0, limit).map(row => ({ key: row.value, label: row.value || 'Sin dato', pairCount: row.pairCount, others: 0 }));
    const rest = rows.slice(limit);
    if (rest.length) slices.push({ key: '\u0000otros', label: 'Otros', pairCount: rest.reduce((sum, row) => sum + row.pairCount, 0), others: rest.length });
    return slices;
}

export function percentOf(part: number, total: number) {
    return total > 0 ? Math.round(part / total * 100) : 0;
}

export function periodKey(date: string, grouping: 'day' | 'week' | 'month') {
    if (grouping === 'day') return date;
    if (grouping === 'month') return date.slice(0, 7);
    const first = new Date(`${date}T12:00:00Z`);
    first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7);
    return first.toISOString().slice(0, 10);
}

export function csvCell(value: string | number) {
    const text = String(value);
    const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(rows: Variant[], start: string, end: string, currency: string) {
    const columns = ['Desde', 'Hasta', 'Moneda', 'Código', 'Producto', 'SKU', 'Color', 'Talla', 'Capellada', 'Suela', 'Género', 'Tipo', 'Estilo', 'Pares vendidos', 'Pares reembolsados', 'Venta artículos', 'Stock disponible'];
    const records = rows.map(row => [start, end, currency, row.productCode, row.productName, row.sku, row.color, row.size, row.upper, row.sole, row.gender, row.type, row.style, row.pairCount, row.refundedPairs, (row.articleSales / 100).toFixed(2), available(row)]);
    const csv = `\uFEFF${[columns, ...records].map(record => record.map(csvCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ventas-calzado-${start}-${end}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadAnalysisCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
    const csv = `\uFEFF${[headers, ...rows].map(record => record.map(csvCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function catalogStatus(sold: number, stock: number, tracked: number, periodDays: number) {
    if (tracked === 0) return 'Inventario no controlado';
    if (sold === 0) return stock > 0 ? 'Sin ventas; stock inmóvil' : 'Sin ventas ni stock';
    if (stock === 0) return 'Sin stock';
    return coverage(stock, sold, periodDays)! >= periodDays * 2 ? 'Rotación lenta' : 'Con ventas';
}

export function buildStatisticsReportDocument(params: {
    activeTab: ReportTab;
    report: Report;
    currency: string;
    channelLabel: string;
    start: string;
    end: string;
    generalOnly: boolean;
    grouping: 'day' | 'week' | 'month';
    chart: Day[];
    generalDimension: string;
    filteredProducts: ProductTotal[];
    exportVariants: Variant[];
    gender: string;
    type: string;
    style: string;
    reportUpper: string;
    reportSole: string;
    search: string;
    matrixValue: 'sales' | 'stock';
    matrixProducts: ProductTotal[];
    selectedProductId: string;
    selectedUpper: string;
    selectedSole: string;
    filteredVariants: Variant[];
    leadDays: number;
    safetyStock: number;
    inventoryRows: Variant[];
    inventoryFilter: 'all' | 'reorder' | 'zero';
    inventorySearch: string;
    periodDays: number;
    catalogRows: CatalogRow[];
}): StatisticsReportDocument {
    const {
        activeTab,
        report,
        currency,
        channelLabel,
        start,
        end,
        generalOnly,
        grouping,
        chart,
        generalDimension,
        filteredProducts,
        exportVariants,
        gender,
        type,
        style,
        reportUpper,
        reportSole,
        search,
        matrixValue,
        matrixProducts,
        selectedProductId,
        selectedUpper,
        selectedSole,
        filteredVariants,
        leadDays,
        safetyStock,
        inventoryRows,
        inventoryFilter,
        inventorySearch,
        periodDays,
        catalogRows,
    } = params;

    const document: StatisticsReportDocument = {
        title: REPORT_TITLES[activeTab],
        channel: channelLabel,
        period: `${start} al ${end}`,
        scope: generalOnly ? 'General' : 'Canal y filtros actuales',
        sections: [],
    };

    if (activeTab === 'resumen') {
        document.metrics = [
            ['Ventas de artículos', money(report.summary.articleSales, currency)],
            ['Pedidos pagados', report.summary.orderCount],
            ['Pares vendidos', report.summary.pairCount],
            ['Promedio por pedido', money(report.summary.averageOrderValue, currency)],
            ['Reembolsos', money(report.summary.refundedAmount, currency)],
        ];
        document.sections.push({
            title: `Evolución por ${grouping === 'day' ? 'día' : grouping === 'week' ? 'semana' : 'mes'}`,
            columns: ['Período', 'Pedidos', 'Pares', 'Ventas de artículos'],
            rows: chart.map(day => [day.date, day.orderCount, day.pairCount, money(day.articleSales, currency)]),
        });
        document.note = 'Ventas de artículos con descuentos e impuestos; no incluyen envío y se muestran antes de restar reembolsos.';
        return document;
    }

    if (activeTab === 'productos') {
        if (generalOnly) {
            document.metrics = [['Modelos con variantes', report.overview.modelCount], ['Variantes activas', report.overview.variantCount]];
            document.sections.push({
                title: `Distribución por ${DIMENSION_LABELS[generalDimension]}`,
                columns: ['Categoría', 'Pares vendidos netos', 'Stock disponible'],
                rows: report.segments.filter(row => row.dimension === generalDimension).map(row => [row.value, row.pairCount, row.stockAvailable]),
            });
        } else {
            document.sections.push({
                title: 'Ventas por producto',
                columns: ['Código', 'Producto', 'Pares', 'Reembolsados', 'Ventas de artículos', 'Stock disponible'],
                rows: filteredProducts.map(row => [row.code, row.name, row.pairCount, row.refundedPairs, money(row.articleSales, currency), row.available]),
            });
            document.sections.push({
                title: 'Detalle de variantes',
                columns: ['Código', 'Producto', 'SKU', 'Color', 'Talla', 'Capellada', 'Suela', 'Pares netos', 'Ventas', 'Stock'],
                rows: exportVariants.map(row => [row.productCode, row.productName, row.sku, row.color, row.size, row.upper, row.sole, netSold(row), money(row.articleSales, currency), available(row)]),
            });
            document.note = `Filtros: género ${gender || 'todos'}, tipo ${type || 'todos'}, estilo ${style || 'todos'}, capellada ${reportUpper || 'todas'}, suela ${reportSole || 'todas'}, búsqueda ${search || 'todas'}.`;
        }
        return document;
    }

    if (activeTab === 'matriz') {
        document.note = `Métrica: ${matrixValue === 'sales' ? 'pares vendidos netos' : 'stock disponible'}.`;
        if (generalOnly) {
            document.sections.push({
                title: 'Todas las variantes',
                columns: ['Color', 'Talla', 'Cantidad'],
                rows: report.matrix.map(row => [row.color, row.size, matrixValue === 'sales' ? row.pairCount : row.stockAvailable]),
            });
        } else {
            document.note += ` Producto: ${matrixProducts.find(row => row.id === selectedProductId)?.name || 'Sin seleccionar'}. Capellada: ${selectedUpper || 'todas'}. Suela: ${selectedSole || 'todas'}.`;
            document.sections.push({
                title: 'Variantes seleccionadas',
                columns: ['Color', 'Talla', 'Cantidad'],
                rows: filteredVariants.map(row => [row.color, row.size, matrixValue === 'sales' ? netSold(row) : available(row)]),
            });
        }
        return document;
    }

    if (activeTab === 'inventario') {
        if (generalOnly) {
            document.metrics = [
                ['Variantes con inventario', report.overview.trackedVariantCount],
                ['Pares físicos', report.overview.physicalPairs],
                ['Pares reservados', report.overview.allocatedPairs],
                ['Variantes agotadas', report.overview.depletedVariantCount],
            ];
            document.sections.push({
                title: 'Stock por talla',
                columns: ['Talla', 'Pares vendidos netos', 'Stock disponible'],
                rows: report.segments.filter(row => row.dimension === 'size').map(row => [row.value, row.pairCount, row.stockAvailable]),
            });
        } else {
            document.metrics = [['Plazo de reposición (días)', leadDays], ['Reserva por variante (pares)', safetyStock]];
            document.sections.push({
                title: 'Existencias y reposición',
                columns: ['Código', 'Producto', 'SKU', 'Color', 'Talla', 'Físico', 'Reservado', 'Disponible', 'Reponer'],
                rows: inventoryRows.map(row => [row.productCode, row.productName, row.sku, row.color, row.size, row.stockOnHand, row.stockAllocated, available(row), reorder(row, periodDays, leadDays, safetyStock)]),
            });
        }
        document.note = generalOnly
            ? 'Las existencias son actuales. La demanda corresponde al período seleccionado.'
            : `Las existencias son actuales. La demanda corresponde al período seleccionado. Mostrar: ${inventoryFilter}. Búsqueda: ${inventorySearch || 'todas'}.`;
        return document;
    }

    if (generalOnly) {
        document.metrics = [
            ['Modelos con variantes', report.overview.modelCount],
            ['Modelos sin ventas', report.overview.unsoldModelCount],
            ['Modelos con stock inmóvil', report.overview.stagnantModelCount],
        ];
        document.sections.push({
            title: 'Rotación por tipo',
            columns: ['Tipo', 'Pares vendidos netos', 'Stock disponible'],
            rows: report.segments.filter(row => row.dimension === 'type').map(row => [row.value, row.pairCount, row.stockAvailable]),
        });
    } else {
        document.sections.push({
            title: 'Rotación por modelo',
            columns: ['Código', 'Modelo', 'Variantes', 'Sin ventas', 'Vendido neto', 'Stock', 'Cobertura días', 'Diagnóstico'],
            rows: catalogRows.map(row => [
                row.code,
                row.name,
                row.variants,
                row.withoutSales,
                row.sold,
                row.tracked ? row.stock : 'No controlado',
                row.tracked ? coverage(row.stock, row.sold, periodDays) ?? 'Sin demanda' : 'No controlado',
                catalogStatus(row.sold, row.stock, row.tracked, periodDays),
            ]),
        });
    }
    document.note = 'La rotación se estima con las ventas del período y las existencias actuales.';
    return document;
}
