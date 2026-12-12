import { Button } from '@vendure/dashboard';
import type { Dispatch, RefObject, SetStateAction } from 'react';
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

/** ECOMM-208: cajas de Bodega de una variante con etiqueta vigente. */
export type PairStock = { variantId: string; boxes: number; unprinted: number };
export type PrintMode = 'unprinted' | 'all';
export const pairStockQuery = `query LabelPairStock($productId: ID!) { labelPairStock(productId: $productId) { variantId boxes unprinted } }`;

/**
 * Bloque «Generar etiquetas». ECOMM-208: imprime las etiquetas de las cajas registradas en Bodega; las cantidades salen
 * de Bodega y no se editan (antes se escribían y el PDF creaba códigos sin caja). Se elige imprimir solo las cajas que
 * nunca se imprimieron o todas, y qué combinaciones entran. Con un ingreso (`reprinting`) muestra sus cajas.
 */
export function LabelBatchGenerator({
    productPicker,
    productPickerOpen,
    setProductPickerOpen,
    productChoices,
    activeProductIndex,
    setActiveProductIndex,
    productSearch,
    setProductSearch,
    selectedProduct,
    setSelectedProduct,
    productId,
    setProductId,
    setLogoSellerId,
    setQuantities,
    productsLoading,
    productsError,
    onRefetchProducts,
    onSelectProduct,
    labelsPerPair,
    setLabelsPerPair,
    variants,
    variantsLoading,
    variantsError,
    needsBusinessLogo,
    logoSellerId,
    quantities,
    quantityMatrix,
    busy,
    variantsFetching,
    onOpenPdfPreview,
    reprinting,
    pairStock,
    pairStockLoading,
    pairStockError,
    printMode,
    setPrintMode,
    excludedRows,
    toggleRow,
}: {
    productPicker: RefObject<HTMLDivElement | null>;
    productPickerOpen: boolean;
    setProductPickerOpen: (open: boolean) => void;
    productChoices: ProductChoice[];
    activeProductIndex: number;
    setActiveProductIndex: Dispatch<SetStateAction<number>>;
    productSearch: string;
    setProductSearch: (value: string) => void;
    selectedProduct: ProductChoice | null;
    setSelectedProduct: (product: ProductChoice | null) => void;
    productId: string;
    setProductId: (id: string) => void;
    setLogoSellerId: (id: string) => void;
    setQuantities: Dispatch<SetStateAction<Record<string, number>>>;
    productsLoading: boolean;
    productsError: unknown;
    onRefetchProducts: () => void;
    onSelectProduct: (product: ProductChoice) => void;
    labelsPerPair: number;
    setLabelsPerPair: (value: number) => void;
    variants: LabelVariant[] | undefined;
    variantsLoading: boolean;
    variantsError: unknown;
    needsBusinessLogo: boolean;
    logoSellerId: string;
    quantities: Record<string, number>;
    quantityMatrix: QuantityMatrix;
    busy: boolean;
    variantsFetching: boolean;
    onOpenPdfPreview: () => void;
    reprinting: boolean;
    pairStock: Map<string, PairStock> | undefined;
    pairStockLoading: boolean;
    pairStockError: unknown;
    printMode: PrintMode;
    setPrintMode: (mode: PrintMode) => void;
    excludedRows: Set<string>;
    toggleRow: (key: string) => void;
}) {
    const totals = [...(pairStock?.values() ?? [])].reduce((sum, entry) => ({ boxes: sum.boxes + entry.boxes, unprinted: sum.unprinted + entry.unprinted }), { boxes: 0, unprinted: 0 });
    const toPrint = Object.values(quantities).reduce((sum, value) => sum + (value || 0), 0);
    const noBoxes = !reprinting && pairStock !== undefined && totals.boxes === 0;
    return (
        // `contain: inline-size`: la tabla de cantidades (y la lista de productos) se desplazan dentro del bloque sin ensanchar la página.
        <div className="min-w-0 space-y-4 rounded-md border p-4 [contain:inline-size]" data-label-batch>
            <div>
                <h2 className="font-medium">Generar etiquetas</h2>
                <p className="text-sm text-muted-foreground">{reprinting
                    ? 'Solo las variantes del ingreso de Bodega elegido. Las cantidades salen de Bodega y no se editan.'
                    : 'Imprime las etiquetas de las cajas registradas en Bodega; la tabla muestra las variantes que tienen cajas. Las cantidades salen de Bodega y no se editan: para sumar cajas, registra su ingreso en Gestionar variantes o en Recepción y perchas.'}</p>
            </div>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
                <div ref={productPicker} className="relative min-w-0 text-sm">
                    <label htmlFor="label-product-search">Buscar producto</label>
                    <input
                        id="label-product-search"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={productPickerOpen}
                        aria-controls="label-product-options"
                        aria-activedescendant={productPickerOpen && productChoices[activeProductIndex] ? `label-product-option-${productChoices[activeProductIndex].id}` : undefined}
                        value={productSearch}
                        onFocus={event => {
                            setProductPickerOpen(true);
                            onRefetchProducts();
                            if (selectedProduct) event.currentTarget.select();
                        }}
                        onBlur={event => {
                            if (!productPicker.current?.contains(event.relatedTarget as Node)) setProductPickerOpen(false);
                        }}
                        onChange={event => {
                            setProductSearch(event.target.value);
                            setProductPickerOpen(true);
                            setActiveProductIndex(0);
                            setProductId('');
                            setLogoSellerId('');
                            setSelectedProduct(null);
                            setQuantities({});
                        }}
                        onKeyDown={event => {
                            const choices = productChoices;
                            if (event.key === 'ArrowDown') {
                                event.preventDefault();
                                setProductPickerOpen(true);
                                setActiveProductIndex(index => Math.min(index + 1, Math.max(0, choices.length - 1)));
                            }
                            if (event.key === 'ArrowUp') {
                                event.preventDefault();
                                setProductPickerOpen(true);
                                setActiveProductIndex(index => Math.max(index - 1, 0));
                            }
                            if (event.key === 'Enter' && productPickerOpen && choices[activeProductIndex]) {
                                event.preventDefault();
                                onSelectProduct(choices[activeProductIndex]);
                            }
                            if (event.key === 'Escape') setProductPickerOpen(false);
                        }}
                        className="mt-1 h-9 w-full rounded-md border bg-background px-2"
                        placeholder="Nombre o código del calzado"
                        autoComplete="off"
                    />
                    {productPickerOpen && (
                        <div id="label-product-options" role="listbox" className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-background p-1 shadow-lg">
                            {productsLoading && <p className="p-2 text-muted-foreground">Buscando productos…</p>}
                            {!productsLoading && !productChoices.length && <p className="p-2 text-muted-foreground">No hay productos coincidentes.</p>}
                            {productChoices.map((product, index) => (
                                <button
                                    id={`label-product-option-${product.id}`}
                                    key={product.id}
                                    role="option"
                                    aria-selected={product.id === productId}
                                    type="button"
                                    onMouseDown={event => event.preventDefault()}
                                    onClick={() => onSelectProduct(product)}
                                    className={`block w-full rounded px-2 py-2 text-left hover:bg-muted ${index === activeProductIndex ? 'bg-muted' : ''}`}
                                >
                                    <span className="block font-medium">{product.name}</span>
                                    {product.customFields?.codigo && <span className="text-xs text-muted-foreground">{product.customFields.codigo}</span>}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <label className="block text-sm">
                    Etiquetas por par
                    <select value={labelsPerPair} onChange={event => setLabelsPerPair(Number(event.target.value))} className="mt-1 h-9 w-full rounded-md border bg-background px-2">
                        <option value={1}>1 · caja</option>
                        <option value={2}>2 · interior (izquierdo y derecho)</option>
                    </select>
                </label>
            </div>
            {!reprinting && Boolean(productId) && pairStock && totals.boxes > 0 && (
                <fieldset className="space-y-2 text-sm" data-print-mode>
                    <legend className="font-medium">Cajas a imprimir</legend>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                        {([['unprinted', `Solo las que nunca se imprimieron (${totals.unprinted})`], ['all', `Todas las cajas en Bodega (${totals.boxes})`]] as const).map(([mode, text]) => (
                            <label key={mode} className="inline-flex min-h-6 items-center gap-2">
                                <input type="radio" name="label-print-mode" value={mode} checked={printMode === mode} onChange={() => setPrintMode(mode)} className="size-4 accent-primary" />
                                {text}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            {pairStockLoading && <p className="text-sm">Cargando cajas de Bodega…</p>}
            {Boolean(pairStockError) && <p className="text-sm text-destructive" role="alert">No se pudieron cargar las cajas de Bodega: {pairStockError instanceof Error ? pairStockError.message : String(pairStockError)}</p>}
            {noBoxes && <p className="rounded-md border bg-muted/40 p-3 text-sm" data-no-boxes>Este producto no tiene cajas en Bodega. Registra su ingreso en <strong>Gestionar variantes</strong> (en la ficha del producto) o en <strong>Bodega › Recepción y perchas</strong>, y vuelve para imprimir sus etiquetas.</p>}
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
            {Boolean(productsError) && (
                <p className="text-sm text-destructive">
                    No se pudieron cargar los productos: {productsError instanceof Error ? productsError.message : String(productsError)}
                </p>
            )}
            {variantsLoading && <p className="text-sm">Cargando variantes…</p>}
            {Boolean(variantsError) && (
                <p className="text-sm text-destructive">
                    No se pudieron cargar las variantes: {variantsError instanceof Error ? variantsError.message : String(variantsError)}
                </p>
            )}
            {quantityMatrix.rows.length > 0 && (
                <div className="max-h-[32rem] overflow-auto rounded-md border">
                    <table className="w-full min-w-[720px] border-collapse text-sm">
                        <caption className="sr-only">Cajas de Bodega por variante y talla</caption>
                        <thead className="sticky top-0 z-10 bg-muted/95">
                            <tr className="border-b text-left">
                                {!reprinting && <th scope="col" className="w-12 px-3 py-3 font-medium"><span className="sr-only">Imprimir</span></th>}
                                <th scope="col" className="min-w-28 px-3 py-3 font-medium">Código</th>
                                <th scope="col" className="min-w-40 px-3 py-3 font-medium">Color(es)</th>
                                <th scope="col" className="min-w-28 px-3 py-3 font-medium">Capellada</th>
                                <th scope="col" className="min-w-24 px-3 py-3 font-medium">Suela</th>
                                {quantityMatrix.sizes.map(size => <th scope="col" key={size} className="min-w-24 px-3 py-3 text-center font-medium">{size}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {quantityMatrix.rows.map(row => (
                                <tr key={row.key} className={`border-b last:border-b-0 ${excludedRows.has(row.key) ? 'text-muted-foreground' : ''}`}>
                                    {!reprinting && <td className="px-3 py-3">
                                        <input type="checkbox" checked={!excludedRows.has(row.key)} onChange={() => toggleRow(row.key)} aria-label={`Imprimir ${row.color}, ${row.upper}, ${row.sole}`} className="size-4 accent-primary" />
                                    </td>}
                                    <td className="px-3 py-3 font-mono text-xs">{selectedProduct?.customFields?.codigo || '-'}</td>
                                    <th scope="row" className="px-3 py-3 text-left font-normal">{row.color}</th>
                                    <td className="px-3 py-3">{row.upper}</td>
                                    <td className="px-3 py-3">{row.sole}</td>
                                    {quantityMatrix.sizes.map(size => {
                                        const cell = row.bySize.get(size);
                                        return (
                                            <td key={size} className="p-2 text-center">
                                                {cell?.length ? (
                                                    cell.map(variant => {
                                                        const stock = pairStock?.get(String(variant.id));
                                                        const count = quantities[variant.id] ?? 0;
                                                        return <div key={variant.id} title={variant.sku} className="[&+&]:mt-1" data-box-count>
                                                            <span className={`block text-base tabular-nums ${count ? 'font-semibold' : 'text-muted-foreground'}`} aria-label={`${count} ${count === 1 ? 'etiqueta' : 'etiquetas'} para ${row.color}, ${row.upper}, ${row.sole}, talla ${size}, SKU ${variant.sku}`}>{count}</span>
                                                            {!reprinting && stock && <span className="block text-xs text-muted-foreground">{stock.boxes} en Bodega{stock.boxes - stock.unprinted ? ` · ${stock.boxes - stock.unprinted} ya ${stock.boxes - stock.unprinted === 1 ? 'impresa' : 'impresas'}` : ''}</span>}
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
                <Button disabled={busy || variantsFetching || !variants?.length || !toPrint} variant="outline" onClick={onOpenPdfPreview}>
                    Vista previa del PDF
                </Button>
                {Boolean(variants?.length) && <span className="text-sm text-muted-foreground" data-labels-to-print>{toPrint === 1 ? '1 caja' : `${toPrint} cajas`} para imprimir{labelsPerPair === 2 ? ` (${toPrint * 2} etiquetas)` : ''}.</span>}
            </div>
        </div>
    );
}
