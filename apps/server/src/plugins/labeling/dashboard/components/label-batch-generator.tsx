import { Button, usePermissions } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { PackageOpen } from 'lucide-react';
import type { LabelVariant } from '../label-renderer';
import type { ProductChoice } from '../labeling-model';

export interface QuantityMatrix {
    sizes: string[];
    rows: Array<{
        key: string;
        color: string;
        upper: string;
        sole: string;
        bySize: Map<string, LabelVariant[]>;
    }>;
}

/**
 * Bloque «Generar etiquetas». ECOMM-221: solo recibe cajas desde Bodega, en el enlace de una orden de ingreso o de una
 * reimpresión; aquí ya no se elige el producto. Las cantidades salen de Bodega y no se editan (ECOMM-208). Sin cajas,
 * dice dónde elegirlas.
 */
export function LabelBatchGenerator({
    fromWarehouse,
    product,
    labelsPerPair,
    setLabelsPerPair,
    variants,
    variantsLoading,
    variantsError,
    needsBusinessLogo,
    logoSellerId,
    setLogoSellerId,
    quantities,
    quantityMatrix,
    busy,
    variantsFetching,
    onOpenPdfPreview,
}: {
    /** Llegó con cajas elegidas en Bodega. */
    fromWarehouse: boolean;
    product: ProductChoice | null;
    labelsPerPair: number;
    setLabelsPerPair: (value: number) => void;
    variants: LabelVariant[] | undefined;
    variantsLoading: boolean;
    variantsError: unknown;
    needsBusinessLogo: boolean;
    logoSellerId: string;
    setLogoSellerId: (id: string) => void;
    quantities: Record<string, number>;
    quantityMatrix: QuantityMatrix;
    busy: boolean;
    variantsFetching: boolean;
    onOpenPdfPreview: () => void;
}) {
    const toPrint = Object.values(quantities).reduce((sum, value) => sum + (value || 0), 0);
    const admin = usePermissions().hasPermissions(['UpdateSeller']);
    if (!fromWarehouse) return (
        <section aria-labelledby="label-batch-title" className="flex flex-col items-center gap-3 rounded-md border border-dashed px-4 py-12 text-center" data-label-batch-empty>
            <PackageOpen className="size-8 text-muted-foreground" aria-hidden="true" />
            <h2 id="label-batch-title" className="text-base font-medium">Las etiquetas se generan desde Bodega</h2>
            <p className="max-w-[60ch] text-sm text-muted-foreground">En «Recepción y perchas» elige la orden de ingreso y pulsa «Generar etiquetas»: aquí llegan sus cajas con las cantidades listas.{admin ? ' Para repetir una etiqueta ya impresa, usa «Reimprimir» en «Ingresos con QR».' : ' Cada caja se imprime una vez: si se pierde una etiqueta, pide al administrador que la reimprima.'}</p>
            <div className="flex flex-wrap justify-center gap-2">
                <Button render={<Link to="/warehouse/receipts" />}>Ir a Recepción y perchas</Button>
                {/* ECOMM-223: lo ya impreso solo lo reimprime el administrador. */}
                {admin && <Button variant="outline" render={<Link to="/warehouse/receipts" search={{ pestana: 'ingresos' } as never} />}>Reimprimir etiquetas</Button>}
            </div>
        </section>
    );
    return (
        // `contain: inline-size`: la tabla de cantidades se desplaza dentro del bloque sin ensanchar la página.
        <div className="min-w-0 space-y-4 rounded-md border p-4 [contain:inline-size]" data-label-batch>
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-72">
                    <h2 className="font-medium">Generar etiquetas{product ? ` de ${product.name}` : ''}</h2>
                    <p className="text-sm text-muted-foreground">Las cajas y sus cantidades vienen de Bodega y no se editan aquí.</p>
                </div>
                <label className="block w-full text-sm sm:w-56">
                    Etiquetas por par
                    <select value={labelsPerPair} onChange={event => setLabelsPerPair(Number(event.target.value))} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                        <option value={1}>1 · caja</option>
                        <option value={2}>2 · interior (izquierdo y derecho)</option>
                    </select>
                </label>
            </div>
            {needsBusinessLogo && Boolean(variants?.[0]?.businessLogo?.candidates.length) && (
                <label className="block max-w-md text-sm">
                    Negocio para el logo
                    <select value={logoSellerId} onChange={event => setLogoSellerId(event.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                        <option value="">Seleccionar negocio…</option>
                        {variants?.[0]?.businessLogo?.candidates.map(candidate => (
                            <option key={candidate.id} value={candidate.id}>
                                {candidate.name}{candidate.hasLogo ? '' : ' · sin logo'}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            {variantsLoading && <p className="text-sm" aria-busy="true">Cargando variantes…</p>}
            {Boolean(variantsError) && (
                <p className="text-sm text-destructive" role="alert">
                    No se pudieron cargar las variantes: {variantsError instanceof Error ? variantsError.message : String(variantsError)}
                </p>
            )}
            {quantityMatrix.rows.length > 0 && (
                <div className="max-h-[32rem] overflow-auto rounded-md border" tabIndex={0} role="region" aria-label="Cajas por variante y talla">
                    <table className="w-full min-w-[720px] border-collapse text-sm">
                        <caption className="sr-only">Cajas de Bodega por variante y talla</caption>
                        <thead className="sticky top-0 z-10 bg-muted/95">
                            <tr className="border-b text-left">
                                <th scope="col" className="min-w-28 px-3 py-3 font-medium">Código</th>
                                <th scope="col" className="min-w-40 px-3 py-3 font-medium">Color(es)</th>
                                <th scope="col" className="min-w-28 px-3 py-3 font-medium">Capellada</th>
                                <th scope="col" className="min-w-24 px-3 py-3 font-medium">Suela</th>
                                {quantityMatrix.sizes.map(size => <th scope="col" key={size} className="min-w-24 px-3 py-3 text-center font-medium">{size}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {quantityMatrix.rows.map(row => (
                                <tr key={row.key} className="border-b last:border-b-0">
                                    <td className="px-3 py-3 font-mono text-xs">{product?.customFields?.codigo || '-'}</td>
                                    <th scope="row" className="px-3 py-3 text-left font-normal">{row.color}</th>
                                    <td className="px-3 py-3">{row.upper}</td>
                                    <td className="px-3 py-3">{row.sole}</td>
                                    {quantityMatrix.sizes.map(size => {
                                        const cell = row.bySize.get(size);
                                        return (
                                            <td key={size} className="p-2 text-center">
                                                {cell?.length ? (
                                                    cell.map(variant => {
                                                        const count = quantities[variant.id] ?? 0;
                                                        return <div key={variant.id} title={variant.sku} className="[&+&]:mt-1" data-box-count>
                                                            <span className={`block text-base tabular-nums ${count ? 'font-semibold' : 'text-muted-foreground'}`} aria-label={`${count} ${count === 1 ? 'etiqueta' : 'etiquetas'} para ${row.color}, ${row.upper}, ${row.sole}, talla ${size}, SKU ${variant.sku}`}>{count}</span>
                                                        </div>;
                                                    })
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || variantsFetching || !variants?.length || !toPrint} onClick={onOpenPdfPreview}>
                    Vista previa del PDF
                </Button>
                {Boolean(variants?.length) && <span className="text-sm text-muted-foreground" data-labels-to-print>{toPrint === 1 ? '1 caja' : `${toPrint} cajas`} para imprimir{labelsPerPair === 2 ? ` (${toPrint * 2} etiquetas)` : ''}.</span>}
            </div>
        </div>
    );
}
