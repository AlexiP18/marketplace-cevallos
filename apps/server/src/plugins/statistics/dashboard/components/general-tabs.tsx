import { Button, TabsContent } from '@vendure/dashboard';
import type { Report } from '../statistics-model';
import { SegmentDonut } from './segment-donut';

export function GeneralStatisticsTabs({
    report,
    generalDimension,
    onGeneralDimensionChange,
    matrixValue,
    onMatrixValueChange,
}: {
    report: Report;
    generalDimension: string;
    onGeneralDimensionChange: (value: string) => void;
    matrixValue: 'sales' | 'stock';
    onMatrixValueChange: (value: 'sales' | 'stock') => void;
}) {
    return (
        <>
            <TabsContent value="productos" className="space-y-4">
                <p className="text-sm text-muted-foreground">Distribución general del catálogo, sin identificar modelos ni variantes.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                    {[
                        { label: 'Modelos con variantes', value: report.overview.modelCount },
                        { label: 'Variantes activas', value: report.overview.variantCount },
                    ].map(item => (
                        <div key={item.label} className="rounded-md border p-4">
                            <div className="text-sm text-muted-foreground">{item.label}</div>
                            <div className="mt-2 text-2xl font-semibold">{item.value.toLocaleString('es-EC')}</div>
                        </div>
                    ))}
                </div>
                <label className="text-sm">
                    Agrupar por{' '}
                    <select
                        value={generalDimension}
                        onChange={event => onGeneralDimensionChange(event.target.value)}
                        className="ml-2 h-9 rounded-md border bg-background px-2"
                    >
                        <option value="gender">Género</option>
                        <option value="type">Tipo</option>
                        <option value="style">Estilo</option>
                        <option value="upper">Capellada</option>
                        <option value="sole">Suela</option>
                    </select>
                </label>
                <SegmentDonut key={generalDimension} segments={report.segments} dimension={generalDimension} />
                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                        <caption className="sr-only">Distribución general de ventas y stock por atributo</caption>
                        <thead className="bg-muted/50 text-left">
                            <tr>
                                <th scope="col" className="p-3">Categoría</th>
                                <th scope="col" className="p-3 text-right">Pares vendidos netos</th>
                                <th scope="col" className="p-3 text-right">Stock disponible</th>
                            </tr>
                        </thead>
                        <tbody>
                            {report.segments
                                .filter(row => row.dimension === generalDimension)
                                .map(row => (
                                    <tr key={row.value} className="border-t">
                                        <td className="p-3">{row.value}</td>
                                        <td className="p-3 text-right">{row.pairCount}</td>
                                        <td className="p-3 text-right">{row.stockAvailable}</td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </TabsContent>
            <TabsContent value="matriz" className="space-y-4">
                <p className="text-sm text-muted-foreground">Pares acumulados de todos los modelos por talla y combinación de color.</p>
                <div className="flex gap-2">
                    <Button type="button" size="sm" variant={matrixValue === 'sales' ? 'default' : 'outline'} onClick={() => onMatrixValueChange('sales')}>
                        Pares vendidos netos
                    </Button>
                    <Button type="button" size="sm" variant={matrixValue === 'stock' ? 'default' : 'outline'} onClick={() => onMatrixValueChange('stock')}>
                        Stock disponible
                    </Button>
                </div>
                <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                        <caption className="sr-only">Matriz general por color y talla</caption>
                        <thead className="bg-muted/50 text-left">
                            <tr>
                                <th scope="col" className="p-3">Color</th>
                                <th scope="col" className="p-3">Talla</th>
                                <th scope="col" className="p-3 text-right">{matrixValue === 'sales' ? 'Pares vendidos netos' : 'Stock disponible'}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {report.matrix.map(row => (
                                <tr key={`${row.color}\u0000${row.size}`} className="border-t">
                                    <td className="p-3">{row.color}</td>
                                    <td className="p-3">{row.size}</td>
                                    <td className="p-3 text-right">{matrixValue === 'sales' ? row.pairCount : row.stockAvailable}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </TabsContent>
            <TabsContent value="inventario" className="space-y-4">
                <p className="text-sm text-muted-foreground">Inventario total del catálogo con control de existencias.</p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                        { label: 'Variantes con inventario', value: report.overview.trackedVariantCount },
                        { label: 'Pares físicos', value: report.overview.physicalPairs },
                        { label: 'Pares reservados', value: report.overview.allocatedPairs },
                        { label: 'Variantes agotadas', value: report.overview.depletedVariantCount },
                    ].map(item => (
                        <div key={item.label} className="rounded-md border p-4">
                            <div className="text-sm text-muted-foreground">{item.label}</div>
                            <div className="mt-2 text-2xl font-semibold">{item.value.toLocaleString('es-EC')}</div>
                        </div>
                    ))}
                </div>
                <p className="text-sm">
                    Stock disponible total: <strong>{Math.max(0, report.overview.physicalPairs - report.overview.allocatedPairs).toLocaleString('es-EC')}</strong> pares.
                </p>
            </TabsContent>
            <TabsContent value="catalogo" className="space-y-4">
                <p className="text-sm text-muted-foreground">Rotación general durante el período seleccionado.</p>
                <div className="grid gap-3 sm:grid-cols-3">
                    {[
                        { label: 'Modelos con variantes', value: report.overview.modelCount },
                        { label: 'Modelos sin ventas', value: report.overview.unsoldModelCount },
                        { label: 'Modelos con stock inmóvil', value: report.overview.stagnantModelCount },
                    ].map(item => (
                        <div key={item.label} className="rounded-md border p-4">
                            <div className="text-sm text-muted-foreground">{item.label}</div>
                            <div className="mt-2 text-2xl font-semibold">{item.value.toLocaleString('es-EC')}</div>
                        </div>
                    ))}
                </div>
            </TabsContent>
        </>
    );
}
