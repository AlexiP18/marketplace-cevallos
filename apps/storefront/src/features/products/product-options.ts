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
            options: group.options.filter((option) => usedOptionIds.has(option.id)),
        }))
        .filter((group) => group.options.length > 0);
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
