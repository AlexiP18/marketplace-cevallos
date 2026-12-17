import { generateWorkerFile } from '../../shared/dashboard/file-jobs';
import { api, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Tabs, TabsList, TabsTrigger, useAuth, useChannel, useQuery } from '@vendure/dashboard';
import { FileDown, Sheet } from 'lucide-react';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatisticsReportPdf } from '../../shared/dashboard/statistics-report-pdf';
import { downloadPdf, renderPdfBlob } from '../../shared/dashboard/pdf/render-pdf';
import { ChannelStatisticsTabs } from './components/channel-tabs';
import { GeneralStatisticsTabs } from './components/general-tabs';
import { SummaryTab } from './components/summary-tab';
import {
    available,
    buildStatisticsReportDocument,
    DAY_MS,
    dayKey,
    netSold,
    periodKey,
    reorder,
    startOfDay,
    STATISTICS_QUERY,
    type CatalogRow,
    type Day,
    type ProductTotal,
    type Report,
    type ReportTab,
} from './statistics-model';

export function StatisticsPage() {
    const { activeChannel } = useChannel();
    const { channels } = useAuth();
    const generalOnly = isSuperadmin(channels);
    const [start, setStart] = useState(() => dayKey(new Date(Date.now() - 29 * DAY_MS)));
    const [end, setEnd] = useState(() => dayKey(new Date()));
    const [grouping, setGrouping] = useState<'day' | 'week' | 'month'>('day');
    const [productId, setProductId] = useState('');
    const [upper, setUpper] = useState('');
    const [sole, setSole] = useState('');
    const [matrixValue, setMatrixValue] = useState<'sales' | 'stock'>('sales');
    const [generalDimension, setGeneralDimension] = useState('gender');
    const [search, setSearch] = useState('');
    const [gender, setGender] = useState('');
    const [type, setType] = useState('');
    const [style, setStyle] = useState('');
    const [reportUpper, setReportUpper] = useState('');
    const [reportSole, setReportSole] = useState('');
    const [leadDays, setLeadDays] = useState(14);
    const [safetyStock, setSafetyStock] = useState(5);
    const [inventorySearch, setInventorySearch] = useState('');
    const [inventoryFilter, setInventoryFilter] = useState<'all' | 'reorder' | 'zero'>('all');
    const [activeTab, setActiveTab] = useState<ReportTab>('resumen');
    // Informe con pdfcn sobre Forme (ECOMM-86): el PDF se genera en el navegador y se previsualiza antes de descargarlo.
    const [pdfPreview, setPdfPreview] = useState<{ blob: Blob; url: string; filename: string; title: string } | null>(null);
    const [pdfBusy, setPdfBusy] = useState(false);
    const previewFrame = useRef<HTMLIFrameElement>(null);
    const [pdfError, setPdfError] = useState('');
    const [excelBusy, setExcelBusy] = useState(false);
    useEffect(() => () => { if (pdfPreview) URL.revokeObjectURL(pdfPreview.url); }, [pdfPreview]);

    const startDate = startOfDay(start);
    const endDate = new Date(startOfDay(end).getTime() + DAY_MS);
    const valid = Number.isFinite(startDate.getTime()) && Number.isFinite(endDate.getTime()) && endDate > startDate && endDate.getTime() - startDate.getTime() <= 366 * DAY_MS;
    const statistics = useQuery({
        queryKey: ['footwear-statistics', activeChannel?.id, start, end],
        queryFn: async () => (await api.query<{ footwearStatistics: Report }>(STATISTICS_QUERY, { input: { startDate: startDate.toISOString(), endDate: endDate.toISOString() } })).footwearStatistics,
        enabled: valid && Boolean(activeChannel?.id),
    });

    const report = statistics.data;
    const currency = report?.summary.currencyCode || 'USD';
    const periodDays = valid ? Math.max(1, (endDate.getTime() - startDate.getTime()) / DAY_MS) : 1;

    const chart = useMemo(() => {
        const grouped = new Map<string, Day>();
        for (const day of report?.days || []) {
            const date = periodKey(day.date, grouping);
            const current = grouped.get(date) || { date, orderCount: 0, pairCount: 0, articleSales: 0 };
            current.orderCount += day.orderCount;
            current.pairCount += day.pairCount;
            current.articleSales += day.articleSales;
            grouped.set(date, current);
        }
        return [...grouped.values()];
    }, [report, grouping]);

    const allVariants = report?.variants || [];
    const choices = (field: 'gender' | 'type' | 'style' | 'upper' | 'sole') =>
        [...new Set(allVariants.map(row => row[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    const reportVariants = allVariants.filter(
        row =>
            (!gender || row.gender === gender) &&
            (!type || row.type === type) &&
            (!style || row.style === style) &&
            (!reportUpper || row.upper === reportUpper) &&
            (!reportSole || row.sole === reportSole),
    );
    const products = useMemo(() => {
        const grouped = new Map<string, ProductTotal>();
        for (const row of reportVariants) {
            const product = grouped.get(row.productId) || { id: row.productId, name: row.productName, code: row.productCode, pairCount: 0, refundedPairs: 0, articleSales: 0, available: 0 };
            product.pairCount += row.pairCount;
            product.refundedPairs += row.refundedPairs;
            product.articleSales += row.articleSales;
            product.available += available(row);
            grouped.set(row.productId, product);
        }
        return [...grouped.values()].sort((a, b) => b.articleSales - a.articleSales);
    }, [report, gender, type, style, reportUpper, reportSole]);

    const activeProductIds = new Set(reportVariants.filter(row => row.inCatalog).map(row => row.productId));
    const matrixProducts = products.filter(product => activeProductIds.has(product.id));
    const selectedProductId = matrixProducts.some(product => product.id === productId) ? productId : matrixProducts[0]?.id || '';
    const productVariants = reportVariants.filter(row => row.inCatalog && row.productId === selectedProductId);
    const upperOptions = [...new Set(productVariants.map(row => row.upper).filter(Boolean))].sort();
    const soleOptions = [...new Set(productVariants.map(row => row.sole).filter(Boolean))].sort();
    const selectedUpper = upperOptions.includes(upper) ? upper : '';
    const selectedSole = soleOptions.includes(sole) ? sole : '';
    const filteredVariants = productVariants.filter(row => (!selectedUpper || row.upper === selectedUpper) && (!selectedSole || row.sole === selectedSole));
    const sizes = [...new Set(filteredVariants.map(row => row.size).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    const colors = [...new Set(filteredVariants.map(row => row.color || 'Sin color'))].sort((a, b) => a.localeCompare(b, 'es'));
    const matrix = new Map<string, { sales: number; stock: number }>();
    for (const row of filteredVariants) {
        const key = `${row.color || 'Sin color'}\u0000${row.size}`;
        const cell = matrix.get(key) || { sales: 0, stock: 0 };
        cell.sales += Math.max(0, row.pairCount - row.refundedPairs);
        cell.stock += available(row);
        matrix.set(key, cell);
    }

    const filteredProducts = products.filter(product => product.pairCount > 0 && `${product.name} ${product.code}`.toLowerCase().includes(search.toLowerCase()));
    const exportVariants = reportVariants.filter(row => `${row.productName} ${row.productCode}`.toLowerCase().includes(search.toLowerCase()));
    const selectedSalesProductId = filteredProducts.some(product => product.id === productId) ? productId : filteredProducts[0]?.id || '';
    const salesVariants = reportVariants.filter(row => row.productId === selectedSalesProductId && row.pairCount > 0);
    const inventory = allVariants.filter(row => row.inCatalog && row.tracksInventory);
    const inventoryRows = inventory
        .filter(row => {
            const matches = `${row.productName} ${row.productCode} ${row.sku} ${row.color} ${row.size}`.toLowerCase().includes(inventorySearch.toLowerCase());
            return matches && (inventoryFilter === 'all' || (inventoryFilter === 'reorder' && reorder(row, periodDays, leadDays, safetyStock) > 0) || (inventoryFilter === 'zero' && available(row) === 0));
        })
        .sort((a, b) => reorder(b, periodDays, leadDays, safetyStock) - reorder(a, periodDays, leadDays, safetyStock) || a.productName.localeCompare(b.productName, 'es'));

    const catalog = new Map<string, CatalogRow>();
    for (const row of allVariants.filter(row => row.inCatalog)) {
        const item = catalog.get(row.productId) || { id: row.productId, code: row.productCode, name: row.productName, variants: 0, tracked: 0, withoutSales: 0, sold: 0, stock: 0 };
        item.variants++;
        item.withoutSales += netSold(row) === 0 ? 1 : 0;
        item.sold += netSold(row);
        if (row.tracksInventory) {
            item.tracked++;
            item.stock += available(row);
        }
        catalog.set(row.productId, item);
    }
    const catalogRows = [...catalog.values()].sort((a, b) => a.sold - b.sold || b.stock - a.stock);

    async function generateReport() {
        if (!report || !valid || statistics.isFetching) return;
        try {
            const document = buildStatisticsReportDocument({
                activeTab,
                report,
                currency,
                channelLabel: activeChannel?.code || String(activeChannel?.id || ''),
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
            });
            setPdfBusy(true);
            const blob = await renderPdfBlob(<StatisticsReportPdf report={document} />);
            setPdfPreview({ blob, url: URL.createObjectURL(blob), filename: `estadisticas-${activeTab}-${start}-${end}.pdf`, title: document.title });
            setPdfError('');
        } catch (error) {
            setPdfError(`No se pudo generar el informe: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setPdfBusy(false);
        }
    }

    async function exportExcel() {
        setExcelBusy(true);
        setPdfError('');
        try {
            const output = await generateWorkerFile('report', { startDate: startDate.toISOString(), endDate: endDate.toISOString() });
            const url = URL.createObjectURL(output.blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = output.result.name;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (error) {
            setPdfError(error instanceof Error ? error.message : 'No se pudo crear el Excel.');
        } finally {
            setExcelBusy(false);
        }
    }

    /** Imprime desde la vista previa; si el navegador no lo permite, abre el PDF en otra pestaña para imprimirlo. */
    function printReport() {
        if (!pdfPreview) return;
        try {
            const frame = previewFrame.current?.contentWindow;
            if (!frame) throw new Error('Sin vista previa');
            frame.focus();
            frame.print();
        } catch {
            const tab = window.open(pdfPreview.url, '_blank');
            if (!tab) setPdfError('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para imprimir.');
        }
    }

    return <div className="cevallos-statistics space-y-6 p-4 md:p-6">
        <div className="calzarte-page-intro max-w-3xl space-y-2"><p className="text-xs font-semibold uppercase tracking-widest text-primary">Ventas y demanda</p><h1 className="text-3xl font-semibold">Estadísticas de calzado</h1><p className="text-sm leading-relaxed text-muted-foreground">Pedidos pagados del canal activo, en su moneda. Ventas de artículos con descuentos e impuestos, sin envío y antes de reembolsos.</p></div>
        <div className="calzarte-filter-panel flex flex-wrap items-end gap-3 rounded-md border p-4">
            <label className="text-sm">Desde<input type="date" value={start} onChange={event => setStart(event.target.value)} className="mt-1 block h-9 rounded-md border bg-background px-2" /></label>
            <label className="text-sm">Hasta<input type="date" value={end} onChange={event => setEnd(event.target.value)} className="mt-1 block h-9 rounded-md border bg-background px-2" /></label>
            <span className="pb-2 text-xs text-muted-foreground">Fechas de Ecuador (UTC-5) · máximo 366 días</span>
        </div>
        {!valid && <p className="text-sm text-destructive">Selecciona un rango válido de hasta 366 días.</p>}
        {statistics.isLoading && <p className="text-sm">Cargando estadísticas…</p>}
        {statistics.error && <p className="text-sm text-destructive">No se pudieron cargar las estadísticas: {String(statistics.error)}</p>}
        {report && valid && <Tabs value={activeTab} onValueChange={value => setActiveTab(value as ReportTab)} className="space-y-4">
            <TabsList className="h-auto flex-wrap"><TabsTrigger value="resumen">Resumen</TabsTrigger><TabsTrigger value="productos">Productos y variantes</TabsTrigger><TabsTrigger value="matriz">Tallas y colores</TabsTrigger><TabsTrigger value="inventario">Inventario y reposición</TabsTrigger><TabsTrigger value="catalogo">Catálogo y rotación</TabsTrigger></TabsList>
            <div className="calzarte-report-actions flex flex-wrap items-center gap-3"><Button type="button" onClick={() => void generateReport()} disabled={statistics.isFetching || pdfBusy}><FileDown className="size-4" aria-hidden="true" />{pdfBusy ? 'Generando informe…' : 'Generar informe PDF'}</Button><span className="text-xs text-muted-foreground">El PDF incluye la pestaña y filtros actuales.</span><Button type="button" variant="outline" onClick={() => void exportExcel()} disabled={excelBusy || statistics.isFetching}><Sheet className="size-4" aria-hidden="true" />{excelBusy ? 'Generando Excel en el Worker…' : 'Descargar Excel del período'}</Button></div>
            {pdfError && <p className="text-sm text-destructive" role="alert">{pdfError}</p>}
            <SummaryTab summary={report.summary} currency={currency} grouping={grouping} onGroupingChange={setGrouping} chart={chart} days={report.days} />
            {generalOnly && <GeneralStatisticsTabs report={report} generalDimension={generalDimension} onGeneralDimensionChange={setGeneralDimension} matrixValue={matrixValue} onMatrixValueChange={setMatrixValue} />}
            {!generalOnly && (
                <ChannelStatisticsTabs
                    currency={currency}
                    start={start}
                    end={end}
                    periodDays={periodDays}
                    choices={choices}
                    gender={gender}
                    setGender={setGender}
                    type={type}
                    setType={setType}
                    style={style}
                    setStyle={setStyle}
                    reportUpper={reportUpper}
                    setReportUpper={setReportUpper}
                    reportSole={reportSole}
                    setReportSole={setReportSole}
                    search={search}
                    setSearch={setSearch}
                    filteredProducts={filteredProducts}
                    exportVariants={exportVariants}
                    salesVariants={salesVariants}
                    setProductId={setProductId}
                    matrixProducts={matrixProducts}
                    selectedProductId={selectedProductId}
                    selectedUpper={selectedUpper}
                    setUpper={setUpper}
                    selectedSole={selectedSole}
                    setSole={setSole}
                    upperOptions={upperOptions}
                    soleOptions={soleOptions}
                    matrixValue={matrixValue}
                    setMatrixValue={setMatrixValue}
                    sizes={sizes}
                    colors={colors}
                    matrix={matrix}
                    inventory={inventory}
                    inventoryRows={inventoryRows}
                    leadDays={leadDays}
                    setLeadDays={setLeadDays}
                    safetyStock={safetyStock}
                    setSafetyStock={setSafetyStock}
                    inventorySearch={inventorySearch}
                    setInventorySearch={setInventorySearch}
                    inventoryFilter={inventoryFilter}
                    setInventoryFilter={setInventoryFilter}
                    catalogRows={catalogRows}
                />
            )}
        </Tabs>}
        <Dialog open={Boolean(pdfPreview)} onOpenChange={open => { if (!open) setPdfPreview(null); }}>
            <DialogContent className="flex h-[90vh] w-[95vw] max-w-6xl flex-col">
                <DialogHeader><DialogTitle>{pdfPreview?.title}</DialogTitle><DialogDescription>Vista previa del informe generado. Puedes descargarlo o enviarlo a impresión.</DialogDescription></DialogHeader>
                {pdfPreview && <iframe ref={previewFrame} className="min-h-0 w-full flex-1 rounded-md border" src={pdfPreview.url} title={`Vista previa: ${pdfPreview.title}`} />}
                <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => pdfPreview && downloadPdf(pdfPreview.blob, pdfPreview.filename)} disabled={!pdfPreview}>Descargar PDF</Button><Button type="button" onClick={printReport} disabled={!pdfPreview}>Imprimir</Button></div>
            </DialogContent>
        </Dialog>
    </div>;
}
