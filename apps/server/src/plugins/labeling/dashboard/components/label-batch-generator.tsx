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
}) {
    return (
        // `contain: inline-size`: la tabla de cantidades (y la lista de productos) se desplazan dentro del bloque sin ensanchar la página.
        <div className="min-w-0 space-y-4 rounded-md border p-4 [contain:inline-size]" data-label-batch>
            <div>
                <h2 className="font-medium">Generar etiquetas</h2>
                <p className="text-sm text-muted-foreground">Indica cuántos pares etiquetar por variante.</p>
            </div>
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_auto]">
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
                {!!variants?.length && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                            setQuantities(Object.fromEntries(variants.map(variant => [variant.id, variant.stockLevels.reduce((total, level) => total + level.stockOnHand, 0)])))
                        }
                    >
                        Usar stock físico
                    </Button>
                )}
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
            {!!variants?.length && (
                <div className="max-h-[32rem] overflow-auto rounded-md border">
                    <table className="w-full min-w-[720px] border-collapse text-sm">
                        <caption className="sr-only">Cantidades de etiquetas por variante y talla</caption>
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
                                    <td className="px-3 py-3 font-mono text-xs">{selectedProduct?.customFields?.codigo || '-'}</td>
                                    <th scope="row" className="px-3 py-3 text-left font-normal">{row.color}</th>
                                    <td className="px-3 py-3">{row.upper}</td>
                                    <td className="px-3 py-3">{row.sole}</td>
                                    {quantityMatrix.sizes.map(size => {
                                        const cell = row.bySize.get(size);
                                        return (
                                            <td key={size} className="p-2 text-center">
                                                {cell?.length ? (
                                                    cell.map(variant => (
                                                        <input
                                                            key={variant.id}
                                                            aria-label={`Pares para ${row.color}, ${row.upper}, ${row.sole}, talla ${size}, SKU ${variant.sku}`}
                                                            title={variant.sku}
                                                            type="number"
                                                            min="0"
                                                            max="1000"
                                                            step="1"
                                                            value={quantities[variant.id] ?? 0}
                                                            onChange={event => setQuantities(current => ({ ...current, [variant.id]: Number(event.target.value) }))}
                                                            className="mx-auto block h-9 w-20 rounded-md border bg-background px-2 text-center [&+&]:mt-1"
                                                        />
                                                    ))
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
            <Button disabled={busy || variantsFetching || !variants?.length} variant="outline" onClick={onOpenPdfPreview}>
                Vista previa del PDF
            </Button>
        </div>
    );
}
