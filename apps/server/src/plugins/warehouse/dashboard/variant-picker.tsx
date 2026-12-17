import { api, Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, useChannel, usePermissions, useQuery } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ShoeThumb, type ProductInfo } from './product-info';
import { choiceProductsQuery } from './warehouse-queries';
import type { ChoiceProduct } from './variant-choice';

const productLabel = (product: ChoiceProduct) => `${product.name}${product.customFields?.codigo ? ` (${product.customFields.codigo})` : ''}`;

/** Producto de una etiqueta leída. */
export const scannedProduct = (info: ProductInfo): ChoiceProduct => ({ id: info.productId, name: info.productName, customFields: { codigo: info.productCode }, featuredAsset: info.featuredAsset });

/** El texto buscado, cuando se deja de escribir un momento. */
function useSettled(value: string) {
    const [settled, setSettled] = useState(value);
    useEffect(() => { const timer = window.setTimeout(() => setSettled(value), 250); return () => window.clearTimeout(timer); }, [value]);
    return settled;
}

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

/** Dónde se crea una variante que falta o se registra el primer ingreso de una talla (ECOMM-222). */
export function MissingVariantHint({ productId }: { productId: string }) {
    const { hasPermissions } = usePermissions();
    return hasPermissions(['CreateProduct'])
        ? <>¿Falta una talla? Registra su primer ingreso en <Link to="/products/$id/variants" params={{ id: productId } as never} className="underline underline-offset-4">Gestionar variantes</Link>.</>
        : <>Si falta una talla, pide al administrador que registre su primer ingreso en «Gestionar variantes».</>;
}
