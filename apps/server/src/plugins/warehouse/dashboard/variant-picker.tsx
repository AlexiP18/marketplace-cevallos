import { api, Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, useChannel, usePermissions, useQuery } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductSummary, ShoeThumb, type ProductInfo } from './product-info';
import { choiceProductsQuery, choiceVariantsQuery, fieldClass, type ScanLookup } from './warehouse-queries';
import { choiceSteps, chosenProductInfo, picksOf, type ChoiceGroup, type ChoiceProduct, type ChoiceVariant, type Picks, type StepKey } from './variant-choice';

const productLabel = (product: ChoiceProduct) => `${product.name}${product.customFields?.codigo ? ` (${product.customFields.codigo})` : ''}`;

/** Producto de una etiqueta leída. */
export const scannedProduct = (info: ProductInfo): ChoiceProduct => ({ id: info.productId, name: info.productName, customFields: { codigo: info.productCode }, featuredAsset: info.featuredAsset });

/** El texto buscado, cuando se deja de escribir un momento. */
function useSettled(value: string) {
    const [settled, setSettled] = useState(value);
    useEffect(() => { const timer = window.setTimeout(() => setSettled(value), 250); return () => window.clearTimeout(timer); }, [value]);
    return settled;
}

/** ECOMM-214: producto y opciones elegidas, y la variante a la que llevan. */
export function useVariantChoice() {
    const { activeChannel } = useChannel();
    const [product, setProduct] = useState<ChoiceProduct | null>(null);
    const [picks, setPicks] = useState<Picks>({});
    /** Variante de una etiqueta leída: fija las opciones cuando cargan las de su producto. */
    const [scanned, setScanned] = useState('');
    const query = useQuery({
        queryKey: ['warehouse-choice-variants', activeChannel?.id, product?.id],
        queryFn: () => api.query<{ product: { optionGroups: ChoiceGroup[] } | null; footwearVariantGrid: ChoiceVariant[] }>(choiceVariantsQuery, { productId: product!.id }),
        enabled: Boolean(product),
    });
    const groups = query.data?.product?.optionGroups ?? [];
    const variants = query.data?.footwearVariantGrid ?? [];
    const fromLabel = scanned ? variants.find(variant => variant.id === scanned) : undefined;
    const chosen = fromLabel ? picksOf(groups, fromLabel) : picks;
    const { steps, matches } = choiceSteps(groups, variants, chosen);
    const complete = Boolean(product) && steps.every(step => step.value);
    // Dos variantes con las mismas opciones no se distinguen: no se elige ninguna por el almacenista.
    const variant = complete && matches.length === 1 ? matches[0] : null;
    return {
        product, steps, matches, variant, complete, loading: query.isLoading && Boolean(product), error: query.error, empty: Boolean(query.data) && !variants.length,
        info: product && variant ? chosenProductInfo(product, variant, steps) : null,
        choose(next: ChoiceProduct | null) { setProduct(next); setPicks({}); setScanned(''); },
        pick(key: StepKey, value: string) { setPicks({ ...chosen, [key]: value }); setScanned(''); },
        fromScan(found: ScanLookup) {
            if (!found.product) return;
            setProduct(scannedProduct(found.product));
            setPicks({}); setScanned(String(found.variantId));
        },
    };
}
export type VariantChoice = ReturnType<typeof useVariantChoice>;

/** ECOMM-214: producto del almacén por código, nombre o SKU. */
export function ProductPicker({ id, product, onChoose, disabled }: { id: string; product: ChoiceProduct | null; onChoose: (product: ChoiceProduct | null) => void; disabled?: boolean }) {
    const { activeChannel } = useChannel();
    const [text, setText] = useState('');
    // Con un producto elegido, el campo lleva su nombre: no es una búsqueda.
    const search = useSettled(product && text === productLabel(product) ? '' : text.trim());
    const { data, isFetching, error } = useQuery({
        queryKey: ['warehouse-choice-products', activeChannel?.id, search],
        queryFn: () => api.query<{ products: { items: ChoiceProduct[] } }>(choiceProductsQuery, { search }),
        placeholderData: previous => previous,
    });
    return <div className="min-w-0"><label className="block text-sm" htmlFor={id}>Producto</label>
        <Combobox<ChoiceProduct> items={data?.products.items ?? []} filter={null} value={product} onValueChange={(next: ChoiceProduct | null) => onChoose(next)} disabled={disabled}
            onInputValueChange={setText} itemToStringLabel={productLabel} isItemEqualToValue={(item: ChoiceProduct, other: ChoiceProduct) => item.id === other.id} autoHighlight>
            <ComboboxInput id={id} className="mt-1 h-9 w-full" placeholder="Buscar por código o nombre…" showTrigger={false} disabled={disabled}>
                {/* El botón del SDK para limpiar no tiene nombre para el lector de pantalla ni se alcanza con el teclado. */}
                {product && <button type="button" aria-label="Quitar el producto" disabled={disabled} onClick={() => onChoose(null)}
                    className="mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"><X className="size-4" aria-hidden /></button>}
            </ComboboxInput>
            <ComboboxContent>
                <ComboboxEmpty>{error ? 'No se pudo buscar. Escribe de nuevo para intentarlo otra vez.' : isFetching ? 'Buscando…' : 'Ningún producto coincide con ese código o nombre.'}</ComboboxEmpty>
                <ComboboxList>{(item: ChoiceProduct) => <ComboboxItem key={item.id} value={item}>
                    <span className="flex min-w-0 flex-1 items-center gap-3"><ShoeThumb src={item.featuredAsset?.preview} alt="" size="sm" />
                        <span className="min-w-0"><span className="block truncate font-medium">{item.name}</span><span className="block truncate text-xs text-muted-foreground">{item.customFields?.codigo || 'Sin código'}</span></span></span>
                </ComboboxItem>}</ComboboxList>
            </ComboboxContent>
        </Combobox></div>;
}

/** Dónde se crea una variante que falta. */
export function MissingVariantHint({ productId }: { productId: string }) {
    const { hasPermissions } = usePermissions();
    return hasPermissions(['CreateProduct'])
        ? <>¿Falta una? <Link to="/products/$id/variants" params={{ id: productId } as never} className="underline underline-offset-4">Créala en «Gestionar variantes»</Link>.</>
        : <>Si falta una, pide al administrador que la cree en «Gestionar variantes».</>;
}

/** ECOMM-214: con las opciones del producto elegido, color, capellada, suela y número. */
export function VariantPicker({ choice }: { choice: VariantChoice }) {
    const { product } = choice;

    return <div className="space-y-3" data-variant-picker>
        <ProductPicker id="movement-product" product={product} onChoose={choice.choose} />
        {choice.loading && <p className="text-sm text-muted-foreground" aria-busy="true">Cargando las opciones del producto…</p>}
        {Boolean(choice.error) && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las opciones del producto. Elígelo de nuevo.</p>}
        {product && choice.steps.length > 0 && <div className="grid items-start gap-3 sm:grid-cols-2" data-variant-steps>{choice.steps.map(step => <label key={step.key} className="min-w-0 text-sm">{step.label}
            <select className={`${fieldClass} mt-1`} value={step.value} disabled={step.waiting} onChange={event => choice.pick(step.key, event.target.value)} data-step={step.key}>
                <option value="">{step.waiting ? 'Completa el paso anterior' : 'Elegir…'}</option>
                {step.options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select></label>)}</div>}
        {product && choice.empty && <p role="status" className="text-sm">Este producto todavía no tiene variantes.</p>}
        {product && choice.complete && choice.matches.length > 1 && <p role="alert" className="text-sm text-destructive">Hay {choice.matches.length} variantes con estas opciones ({choice.matches.map(variant => variant.sku).join(', ')}). Lee la etiqueta de una caja para elegir la correcta.</p>}
        {choice.info && <div className="rounded-md border bg-muted/30 p-3" data-chosen-variant><ProductSummary product={choice.info} sku={choice.info.sku} /></div>}
        {product && !choice.loading && !choice.error && <p className="text-xs text-muted-foreground">{choice.empty ? '' : 'Aparecen las combinaciones que ya tienen variante. '}<MissingVariantHint productId={product.id} /></p>}
    </div>;
}
