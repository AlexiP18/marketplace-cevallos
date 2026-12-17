import type { ResultOf } from 'gql.tada';
import type {GetProductDetailQuery} from './graphql';

type ProductDetail = NonNullable<ResultOf<typeof GetProductDetailQuery>['product']>;

/**
 * Vendure 3.6 made ProductOptionGroup/ProductOption shared and channel-aware
 * (vendure#4469): a product's `optionGroups` now returns every option in the
 * (possibly shared) group, including options for which this product has no
 * variant. Rendering those directly produces "phantom" option buttons with no
 * price, no stock status, and a permanently disabled add-to-cart.
 *
 * This returns the option groups reduced to the options actually used by one of
 * the product's variants, dropping any group left with no options.
 */
export function getDisplayOptionGroups(product: ProductDetail): ProductDetail['optionGroups'] {
    const usedOptionIds = new Set(
        product.variants.flatMap((variant) => variant.options.map((option) => option.id)),
    );

    return product.optionGroups
        .map((group) => ({
            ...group,
            options: sortSizeOptions(group.code, group.options.filter((option) => usedOptionIds.has(option.id))),
        }))
        .filter((group) => group.options.length > 0);
}

/**
 * Tallas de menor a mayor (ECOMM-117): Vendure las devuelve en el orden en que se crearon (43, 42…). El código del
 * grupo es el de `isSizeOptionGroup` en `size-guide.ts`; «38,5» se ordena como 38.5.
 */
export function sortSizeOptions<T extends {name: string}>(groupCode: string, options: T[]): T[] {
    if (!/^calzado-talla(-|$)/.test(groupCode)) return options;
    const value = (name: string) => Number.parseFloat(name.trim().replace(',', '.'));
    return [...options].sort((a, b) => {
        const [x, y] = [value(a.name), value(b.name)];
        if (Number.isNaN(x) || Number.isNaN(y)) return a.name.localeCompare(b.name, 'es', {numeric: true});
        return x - y;
    });
}

/** Lo mínimo de una variante para calcular qué opciones se pueden elegir (ECOMM-112). */
export interface SelectableVariant {
    stockLevel: string;
    options: Array<{id: string}>;
}

/**
 * Opciones que se pueden elegir en la ficha según el inventario (ECOMM-112).
 *
 * Una opción se puede elegir si alguna variante con existencias la contiene y además coincide con lo ya elegido en
 * las demás características. La selección de su propia característica no cuenta: así se puede cambiar de talla sin
 * quitar antes la que estaba elegida. `stockLevel` es el que publica la Shop API (inventario menos asignaciones);
 * el backend vuelve a validar las existencias al añadir al carrito.
 */
export function getSelectableOptionIds(
    variants: SelectableVariant[],
    optionGroups: Array<{id: string; options: Array<{id: string}>}>,
    selectedOptions: Record<string, string>,
): Set<string> {
    const inStock = variants
        .filter(variant => variant.stockLevel !== 'OUT_OF_STOCK')
        .map(variant => new Set(variant.options.map(option => option.id)));
    const selectable = new Set<string>();
    for (const group of optionGroups) {
        const others = Object.entries(selectedOptions)
            .filter(([groupId]) => groupId !== group.id)
            .map(([, optionId]) => optionId);
        for (const option of group.options) {
            if (inStock.some(ids => ids.has(option.id) && others.every(id => ids.has(id)))) selectable.add(option.id);
        }
    }
    return selectable;
}

/**
 * Elegir una opción o, si ya estaba elegida, quitarla (ECOMM-153). Al quitarla, las opciones de las otras
 * características que había desactivado por falta de existencias vuelven a poder elegirse.
 */
export function toggleOption(selectedOptions: Record<string, string>, groupId: string, optionId: string): Record<string, string> {
    if (selectedOptions[groupId] === optionId) {
        const next = {...selectedOptions};
        delete next[groupId];
        return next;
    }
    return {...selectedOptions, [groupId]: optionId};
}

/**
 * ECOMM-171: reemplaza el `stockLevel` guardado en caché por el consultado al momento. Una variante que ya no aparece
 * en la consulta (se quitó de la tienda) se marca agotada; sin consulta se deja lo que había y no se conoce el número de pares.
 */
export function withLiveStock<T extends {id: string; stockLevel: string}>(variants: T[], live: Array<{id: string; stockLevel: string; saleableQuantity?: number | null}> | null | undefined): Array<T & {saleableQuantity?: number | null}> {
    if (!live) return variants;
    const levels = new Map(live.map(variant => [String(variant.id), variant]));
    // ECOMM-225: con los pares vendibles, la ficha limita el contador de cantidad.
    return variants.map(variant => {
        const found = levels.get(String(variant.id));
        return {...variant, stockLevel: found?.stockLevel ?? 'OUT_OF_STOCK', saleableQuantity: found ? found.saleableQuantity ?? null : 0};
    });
}
