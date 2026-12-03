import { Button, TabsContent } from '@vendure/dashboard';
import {
    available,
    catalogStatus,
    coverage,
    downloadAnalysisCsv,
    downloadCsv,
    money,
    netSold,
    reorder,
    saleable,
    type CatalogRow,
    type ProductTotal,
    type Variant,
} from '../statistics-model';

export function ChannelStatisticsTabs({
    currency,
    start,
    end,
    periodDays,
    choices,
    gender,
    setGender,
    type,
    setType,
    style,
    setStyle,
    reportUpper,
    setReportUpper,
    reportSole,
    setReportSole,
    search,
    setSearch,
    filteredProducts,
    exportVariants,
    salesVariants,
    setProductId,
    matrixProducts,
    selectedProductId,
    selectedUpper,
    setUpper,
    selectedSole,
    setSole,
    upperOptions,
    soleOptions,
    matrixValue,
    setMatrixValue,
    sizes,
    colors,
    matrix,
    inventory,
    inventoryRows,
    leadDays,
    setLeadDays,
    safetyStock,
    setSafetyStock,
    inventorySearch,
    setInventorySearch,
    inventoryFilter,
    setInventoryFilter,
    catalogRows,
}: {
    currency: string;
    start: string;
    end: string;
    periodDays: number;
    choices: (field: 'gender' | 'type' | 'style' | 'upper' | 'sole') => string[];
    gender: string;
    setGender: (value: string) => void;
    type: string;
    setType: (value: string) => void;
    style: string;
    setStyle: (value: string) => void;
    reportUpper: string;
    setReportUpper: (value: string) => void;
    reportSole: string;
    setReportSole: (value: string) => void;
    search: string;
    setSearch: (value: string) => void;
    filteredProducts: ProductTotal[];
    exportVariants: Variant[];
    salesVariants: Variant[];
    setProductId: (value: string) => void;
    matrixProducts: ProductTotal[];
    selectedProductId: string;
    selectedUpper: string;
    setUpper: (value: string) => void;
    selectedSole: string;
    setSole: (value: string) => void;
    upperOptions: string[];
    soleOptions: string[];
    matrixValue: 'sales' | 'stock';
    setMatrixValue: (value: 'sales' | 'stock') => void;
    sizes: string[];
    colors: string[];
    matrix: Map<string, { sales: number; stock: number }>;
    inventory: Variant[];
    inventoryRows: Variant[];
    leadDays: number;
    setLeadDays: (value: number) => void;
    safetyStock: number;
    setSafetyStock: (value: number) => void;
    inventorySearch: string;
    setInventorySearch: (value: string) => void;
    inventoryFilter: 'all' | 'reorder' | 'zero';
    setInventoryFilter: (value: 'all' | 'reorder' | 'zero') => void;
    catalogRows: CatalogRow[];
}) {
    return (
        <>
            <TabsContent value="productos" className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    {[
                        { label: 'Género', value: gender, set: setGender, values: choices('gender') },
                        { label: 'Tipo', value: type, set: setType, values: choices('type') },
                        { label: 'Estilo', value: style, set: setStyle, values: choices('style') },
                        { label: 'Capellada', value: reportUpper, set: setReportUpper, values: choices('upper') },
                        { label: 'Suela', value: reportSole, set: setReportSole, values: choices('sole') },
                    ].map(filter => (
                        <label key={filter.label} className="text-sm">
                            {filter.label}
                            <select
                                value={filter.value}
                                onChange={event => filter.set(event.target.value)}
                                className="mt-1 block h-9 w-full rounded-md border bg-background px-2"
                            >
                                <option value="">Todos</option>
                                {filter.values.map(value => <option key={value}>{value}</option>)}
                            </select>
                        </label>
                    ))}
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <label className="text-sm">
                        Buscar modelo o código
                        <input
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            className="mt-1 block h-9 w-64 rounded-md border bg-background px-3"
                        />
                    </label>
                    <Button type="button" variant="outline" onClick={() => downloadCsv(exportVariants, start, end, currency)}>
                        Descargar reporte CSV
                    </Button>
                </div>
                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full min-w-[700px] text-sm">
                        <caption className="sr-only">Ventas y stock disponible por producto</caption>
                        <thead className="bg-muted/50 text-left">
                            <tr>
                                <th scope="col" className="p-3">Código</th>
                                <th scope="col" className="p-3">Producto</th>
                                <th scope="col" className="p-3 text-right">Pares</th>
                                <th scope="col" className="p-3 text-right">Reembolsados</th>
                                <th scope="col" className="p-3 text-right">Ventas de artículos</th>
                                <th scope="col" className="p-3 text-right">Stock disponible</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredProducts.map(product => (
                                <tr key={product.id} className="border-t">
                                    <td className="p-3">{product.code || '-'}</td>
                                    <td className="p-3">
                                        <button type="button" onClick={() => setProductId(product.id)} className="text-left text-primary underline-offset-2 hover:underline">
                                            {product.name}
                                        </button>
                                    </td>
                                    <td className="p-3 text-right">{product.pairCount}</td>
                                    <td className="p-3 text-right">{product.refundedPairs}</td>
                                    <td className="p-3 text-right">{money(product.articleSales, currency)}</td>
                                    <td className="p-3 text-right">{product.available}</td>
                                </tr>
                            ))}
                            {!filteredProducts.length && (
                                <tr>
                                    <td colSpan={6} className="p-6 text-center text-muted-foreground">Sin ventas en este período.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {!!salesVariants.length && (
                    <section className="space-y-2">
                        <h2 className="font-medium">Variantes de {salesVariants[0].productName}</h2>
                        <div className="overflow-x-auto rounded-md border">
                            <table className="w-full min-w-[900px] text-sm">
                                <caption className="sr-only">Detalle de variantes del modelo seleccionado</caption>
                                <thead className="bg-muted/50 text-left">
                                    <tr>
                                        <th scope="col" className="p-3">SKU</th>
                                        <th scope="col" className="p-3">Color</th>
                                        <th scope="col" className="p-3">Talla</th>
                                        <th scope="col" className="p-3">Capellada</th>
                                        <th scope="col" className="p-3">Suela</th>
                                        <th scope="col" className="p-3 text-right">Pares</th>
                                        <th scope="col" className="p-3 text-right">Reembolsados</th>
                                        <th scope="col" className="p-3 text-right">Ventas</th>
                                        <th scope="col" className="p-3 text-right">Stock</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {salesVariants.map(row => (
                                        <tr key={row.variantId} className="border-t">
                                            <td className="p-3">{row.sku}</td>
                                            <td className="p-3">{row.color || '-'}</td>
                                            <td className="p-3">{row.size || '-'}</td>
                                            <td className="p-3">{row.upper || '-'}</td>
                                            <td className="p-3">{row.sole || '-'}</td>
                                            <td className="p-3 text-right">{row.pairCount}</td>
                                            <td className="p-3 text-right">{row.refundedPairs}</td>
                                            <td className="p-3 text-right">{money(row.articleSales, currency)}</td>
                                            <td className="p-3 text-right">{available(row)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}
                <p className="text-xs text-muted-foreground">
                    El stock es actual; los datos de producto, color y materiales reflejan la configuración actual del catálogo. El CSV incluye todas las variantes del canal, también las que no tuvieron ventas.
                </p>
            </TabsContent>
            <TabsContent value="matriz" className="space-y-4">
                {matrixProducts.length ? (
                    <>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <label className="text-sm">
                                Producto
                                <select
                                    value={selectedProductId}
                                    onChange={event => {
                                        setProductId(event.target.value);
                                        setUpper('');
                                        setSole('');
                                    }}
                                    className="mt-1 block h-9 w-full rounded-md border bg-background px-2"
                                >
                                    {matrixProducts.map(product => (
                                        <option key={product.id} value={product.id}>
                                            {product.code ? `${product.code} · ` : ''}{product.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="text-sm">
                                Capellada
                                <select value={selectedUpper} onChange={event => setUpper(event.target.value)} className="mt-1 block h-9 w-full rounded-md border bg-background px-2">
                                    <option value="">Todas</option>
                                    {upperOptions.map(value => <option key={value}>{value}</option>)}
                                </select>
                            </label>
                            <label className="text-sm">
                                Suela
                                <select value={selectedSole} onChange={event => setSole(event.target.value)} className="mt-1 block h-9 w-full rounded-md border bg-background px-2">
                                    <option value="">Todas</option>
                                    {soleOptions.map(value => <option key={value}>{value}</option>)}
                                </select>
                            </label>
                        </div>
                        <div className="flex gap-2">
                            <Button type="button" size="sm" variant={matrixValue === 'sales' ? 'default' : 'outline'} onClick={() => setMatrixValue('sales')}>
                                Pares vendidos netos
                            </Button>
                            <Button type="button" size="sm" variant={matrixValue === 'stock' ? 'default' : 'outline'} onClick={() => setMatrixValue('stock')}>
                                Stock disponible
                            </Button>
                        </div>
                        <div className="overflow-x-auto rounded-md border">
                            <table className="w-full min-w-[500px] text-sm">
                                <caption className="sr-only">Matriz de ventas y stock por color y talla</caption>
                                <thead className="bg-muted/50">
                                    <tr>
                                        <th scope="col" className="p-3 text-left">Color / Talla</th>
                                        {sizes.map(size => <th scope="col" key={size} className="p-3 text-center">{size}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {colors.map(color => (
                                        <tr key={color} className="border-t">
                                            <th scope="row" className="p-3 text-left font-medium">{color}</th>
                                            {sizes.map(size => {
                                                const cell = matrix.get(`${color}\u0000${size}`);
                                                return <td key={size} className="p-3 text-center">{cell ? cell[matrixValue] : '-'}</td>;
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Las celdas suman las variantes de capellada y suela seleccionadas. Pares vendidos netos = vendidos menos unidades asociadas a reembolsos. El stock corresponde al inventario actual.
                        </p>
                    </>
                ) : (
                    <p className="rounded-md border p-6 text-sm text-muted-foreground">No hay productos activos con variantes en este canal.</p>
                )}
            </TabsContent>
            <TabsContent value="inventario" className="space-y-4">
                <p className="text-sm text-muted-foreground">
                    Stock físico y reservado actuales de todas las variantes con control de inventario. La demanda usa pares vendidos menos reembolsados en el período seleccionado.
                </p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                        { label: 'Variantes con inventario', value: inventory.length },
                        { label: 'Pares físicos', value: inventory.reduce((sum, row) => sum + row.stockOnHand, 0) },
                        { label: 'Pares reservados', value: inventory.reduce((sum, row) => sum + row.stockAllocated, 0) },
                        { label: 'Variantes agotadas', value: inventory.filter(row => available(row) === 0).length },
                    ].map(item => (
                        <div key={item.label} className="rounded-md border p-4">
                            <div className="text-sm text-muted-foreground">{item.label}</div>
                            <div className="mt-2 text-2xl font-semibold">{item.value.toLocaleString('es-EC')}</div>
                        </div>
                    ))}
                </div>
                <div className="calzarte-filter-panel flex flex-wrap items-end gap-3 rounded-md border p-4">
                    <label className="text-sm">
                        Plazo de reposición (días)
                        <input
                            aria-label="Plazo de reposición en días"
                            type="number"
                            min="0"
                            max="365"
                            step="1"
                            value={leadDays}
                            onChange={event => setLeadDays(Math.min(365, Math.max(0, Number(event.target.value) || 0)))}
                            className="mt-1 block h-9 w-44 rounded-md border bg-background px-2"
                        />
                    </label>
                    <label className="text-sm">
                        Reserva por variante (pares)
                        <input
                            aria-label="Reserva de seguridad por variante"
                            type="number"
                            min="0"
                            max="100000"
                            step="1"
                            value={safetyStock}
                            onChange={event => setSafetyStock(Math.min(100000, Math.max(0, Number(event.target.value) || 0)))}
                            className="mt-1 block h-9 w-44 rounded-md border bg-background px-2"
                        />
                    </label>
                    <label className="text-sm">
                        Buscar producto, código o SKU
                        <input value={inventorySearch} onChange={event => setInventorySearch(event.target.value)} className="mt-1 block h-9 w-56 rounded-md border bg-background px-2" />
                    </label>
                    <label className="text-sm">
                        Mostrar
                        <select value={inventoryFilter} onChange={event => setInventoryFilter(event.target.value as 'all' | 'reorder' | 'zero')} className="mt-1 block h-9 rounded-md border bg-background px-2">
                            <option value="all">Todas</option>
                            <option value="reorder">Con reposición sugerida</option>
                            <option value="zero">Agotadas</option>
                        </select>
                    </label>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            downloadAnalysisCsv(
                                `inventario-reposicion-${start}-${end}.csv`,
                                ['Código', 'Producto', 'SKU', 'Color', 'Talla', 'Capellada', 'Suela', 'Vendido neto', 'Físico', 'Reservado', 'Libre', 'Vendible', 'Cobertura días', 'Reponer pares'],
                                inventoryRows.map(row => [
                                    row.productCode,
                                    row.productName,
                                    row.sku,
                                    row.color,
                                    row.size,
                                    row.upper,
                                    row.sole,
                                    netSold(row),
                                    row.stockOnHand,
                                    row.stockAllocated,
                                    available(row),
                                    saleable(row),
                                    coverage(available(row), netSold(row), periodDays) ?? 'Sin demanda',
                                    reorder(row, periodDays, leadDays, safetyStock),
                                ]),
                            )
                        }
                    >
                        Descargar CSV
                    </Button>
                </div>
                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full min-w-[1200px] text-sm">
                        <caption className="sr-only">Existencias actuales y reposición sugerida por variante</caption>
                        <thead className="bg-muted/50 text-left">
                            <tr>
                                <th scope="col" className="p-3">Código / producto</th>
                                <th scope="col" className="p-3">SKU</th>
                                <th scope="col" className="p-3">Color</th>
                                <th scope="col" className="p-3">Talla</th>
                                <th scope="col" className="p-3">Capellada / suela</th>
                                <th scope="col" className="p-3 text-right">Vendido neto</th>
                                <th scope="col" className="p-3 text-right">Físico</th>
                                <th scope="col" className="p-3 text-right">Reservado</th>
                                <th scope="col" className="p-3 text-right">Libre</th>
                                <th scope="col" className="p-3 text-right">Vendible</th>
                                <th scope="col" className="p-3 text-right">Cobertura</th>
                                <th scope="col" className="p-3 text-right">Reponer</th>
                            </tr>
                        </thead>
                        <tbody>
                            {inventoryRows.map(row => (
                                <tr key={row.variantId} className="border-t">
                                    <td className="p-3">
                                        <div className="font-medium">{row.productCode || '-'}</div>
                                        {row.productName}
                                    </td>
                                    <td className="p-3">{row.sku}</td>
                                    <td className="p-3">{row.color || '-'}</td>
                                    <td className="p-3">{row.size || '-'}</td>
                                    <td className="p-3">{row.upper || '-'} / {row.sole || '-'}</td>
                                    <td className="p-3 text-right">{netSold(row)}</td>
                                    <td className="p-3 text-right">{row.stockOnHand}</td>
                                    <td className="p-3 text-right">{row.stockAllocated}</td>
                                    <td className="p-3 text-right">{available(row)}</td>
                                    <td className="p-3 text-right">{saleable(row)}</td>
                                    <td className="p-3 text-right">{coverage(available(row), netSold(row), periodDays) ?? '-'}</td>
                                    <td className="p-3 text-right font-medium">{reorder(row, periodDays, leadDays, safetyStock)}</td>
                                </tr>
                            ))}
                            {!inventoryRows.length && (
                                <tr>
                                    <td colSpan={12} className="p-6 text-center text-muted-foreground">No hay variantes para este filtro.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <p className="text-xs text-muted-foreground">
                    Libre = físico menos reservado. Vendible descuenta además el umbral de agotamiento de Vendure. Reponer = máximo entre cero y demanda diaria neta × plazo, redondeada hacia arriba, más reserva, menos stock libre. Sin ventas netas en el período no se sugiere reposición. Es una sugerencia basada en ventas recientes; no crea compras.
                </p>
            </TabsContent>
            <TabsContent value="catalogo" className="space-y-4">
                <p className="text-sm text-muted-foreground">
                    Análisis por modelo del catálogo actual del canal. «Sin ventas» significa sin pares vendidos netos durante las fechas elegidas.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                    {[
                        { label: 'Modelos con variantes', value: catalogRows.length },
                        { label: 'Modelos sin ventas', value: catalogRows.filter(row => row.sold === 0).length },
                        { label: 'Modelos con stock inmóvil', value: catalogRows.filter(row => row.tracked > 0 && row.sold === 0 && row.stock > 0).length },
                    ].map(item => (
                        <div key={item.label} className="rounded-md border p-4">
                            <div className="text-sm text-muted-foreground">{item.label}</div>
                            <div className="mt-2 text-2xl font-semibold">{item.value.toLocaleString('es-EC')}</div>
                        </div>
                    ))}
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                        downloadAnalysisCsv(
                            `catalogo-rotacion-${start}-${end}.csv`,
                            ['Código', 'Modelo', 'Variantes', 'Variantes sin ventas', 'Vendido neto', 'Stock disponible', 'Cobertura días', 'Diagnóstico'],
                            catalogRows.map(row => [
                                row.code,
                                row.name,
                                row.variants,
                                row.withoutSales,
                                row.sold,
                                row.tracked ? row.stock : 'No controlado',
                                row.tracked ? coverage(row.stock, row.sold, periodDays) ?? 'Sin demanda' : 'No controlado',
                                catalogStatus(row.sold, row.stock, row.tracked, periodDays),
                            ]),
                        )
                    }
                >
                    Descargar CSV
                </Button>
                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full min-w-[750px] text-sm">
                        <caption className="sr-only">Rotación de modelos del catálogo</caption>
                        <thead className="bg-muted/50 text-left">
                            <tr>
                                <th scope="col" className="p-3">Código</th>
                                <th scope="col" className="p-3">Modelo</th>
                                <th scope="col" className="p-3 text-right">Variantes</th>
                                <th scope="col" className="p-3 text-right">Sin ventas</th>
                                <th scope="col" className="p-3 text-right">Vendido neto</th>
                                <th scope="col" className="p-3 text-right">Stock disponible</th>
                                <th scope="col" className="p-3 text-right">Cobertura</th>
                                <th scope="col" className="p-3">Diagnóstico</th>
                            </tr>
                        </thead>
                        <tbody>
                            {catalogRows.map(row => (
                                <tr key={row.id} className="border-t">
                                    <td className="p-3">{row.code || '-'}</td>
                                    <td className="p-3">{row.name}</td>
                                    <td className="p-3 text-right">{row.variants}</td>
                                    <td className="p-3 text-right">{row.withoutSales}</td>
                                    <td className="p-3 text-right">{row.sold}</td>
                                    <td className="p-3 text-right">{row.tracked ? row.stock : '-'}</td>
                                    <td className="p-3 text-right">{row.tracked ? coverage(row.stock, row.sold, periodDays) ?? '-' : '-'}</td>
                                    <td className="p-3">{catalogStatus(row.sold, row.stock, row.tracked, periodDays)}</td>
                                </tr>
                            ))}
                            {!catalogRows.length && (
                                <tr>
                                    <td colSpan={8} className="p-6 text-center text-muted-foreground">No hay modelos con variantes en este canal.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <p className="text-xs text-muted-foreground">
                    Cobertura = stock disponible ÷ venta diaria neta promedio. Se marca «rotación lenta» cuando supera el doble del período analizado; es una señal operativa, no rotación contable, porque no hay existencias históricas promedio.
                </p>
            </TabsContent>
        </>
    );
}
