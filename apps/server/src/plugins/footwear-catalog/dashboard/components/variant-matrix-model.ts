import { api, useQuery } from '@vendure/dashboard';
import { graphql } from '@/gql';
import type { ResultOf } from 'gql.tada';
import type { SavedChoice } from '../../../shared/variant-grid';

export const variantMatrixDocument = graphql(`
    query FootwearVariantMatrix($productId: ID, $options: ProductVariantListOptions) {
        productVariants(productId: $productId, options: $options) {
            totalItems
            items {
                id
                sku
                priceWithTax
                currencyCode
                customFields { codigo colores { nombre codigo } }
                product { id name customFields { codigo } }
                featuredAsset { id preview }
                options {
                    id
                    code
                    name
                    group { id code name }
                    customFields { colores { nombre codigo } }
                }
                stockLevels { stockOnHand stockAllocated stockLocationId }
            }
        }
    }
`);

export const colorOptionsDocument = graphql(`
    query FootwearColorOptions($id: ID!) {
        product(id: $id) {
            name
            customFields {
                codigo rangoTallas capellada suela precioBase margenGanancia
                ajustesRangoTalla { rangoTalla ajuste factorMaterial }
                ajustesCapellada { capellada ajuste }
                ajustesSuela { suela ajuste }
                extrasPrecio { nombre ajuste }
                combinacionesColores { primarioNombre primarioCodigo secundarioNombre secundarioCodigo terciarioNombre terciarioCodigo nombre rangosTalla }
            }
            optionGroups {
                id
                code
                name
                options { id code name }
            }
        }
    }
`);

export const createColorOptionDocument = graphql(`
    mutation CreateFootwearColorOption($input: CreateProductOptionInput!) {
        createProductOption(input: $input) { id }
    }
`);

export const deleteColorOptionDocument = graphql(`
    mutation DeleteFootwearOption($id: ID!) {
        deleteProductOption(id: $id) { result message }
    }
`);

export const createColorGroupDocument = graphql(`
    mutation CreateFootwearColorGroup($input: CreateProductOptionGroupInput!) {
        createProductOptionGroup(input: $input) { id }
    }
`);

export const addColorGroupDocument = graphql(`
    mutation AddFootwearColorGroup($productId: ID!, $optionGroupId: ID!) {
        addOptionGroupToProduct(productId: $productId, optionGroupId: $optionGroupId) { id }
    }
`);

export const createFootwearVariantDocument = graphql(`
    mutation CreateFootwearVariant($input: [CreateProductVariantInput!]!) {
        createProductVariants(input: $input) { id }
    }
`);

export const deleteFootwearVariantsDocument = graphql(`
    mutation DeleteFootwearVariants($ids: [ID!]!) {
        deleteProductVariants(ids: $ids) {
            result
            message
        }
    }
`);

export type Variant = ResultOf<typeof variantMatrixDocument>['productVariants']['items'][number];
export type VariantOptionKind = 'color' | 'size' | 'capellada' | 'suela';
export { stockSplit, stockTitle, type StockSplit } from '../../../shared/variant-grid';
export type Color = { nombre: string; codigo: string };
export type PendingVariant = {
    id: string;
    code: string;
    colors: Color[];
    colorOptionId: string;
    optionIds: string[];
    size: string;
    upper: string;
    sole: string;
    price: number;
    sku: string;
    name: string;
};

export const shelvesQuery = `query FootwearShelfLocations { warehouseShelves { stockLocationId active } }`;

/**
 * Ubicaciones de las perchas activas del canal. Solo el stock en percha se vende; si la consulta
 * no está disponible (por ejemplo, un rol sin acceso a Bodega) se devuelve null y se muestra el total.
 */
export function useShelfLocations() {
    const { data } = useQuery({
        queryKey: ['footwear-shelf-locations'],
        queryFn: async () => {
            try {
                const result = await api.query(shelvesQuery) as { warehouseShelves: Array<{ stockLocationId: string; active: boolean }> };
                return new Set(result.warehouseShelves.filter(shelf => shelf.active).map(shelf => String(shelf.stockLocationId)));
            } catch {
                return null;
            }
        },
    });
    return data ?? null;
}

export function optionGroupMatches(code: string, kind: VariantOptionKind) {
    const normalized = code.toLowerCase();
    if (kind === 'color') return ['calzado-color', 'color', 'colour'].includes(normalized) || normalized.startsWith('calzado-color-');
    if (kind === 'size') return ['calzado-talla', 'talla', 'size'].includes(normalized) || normalized.startsWith('calzado-talla-');
    return normalized === `calzado-${kind}` || normalized === kind || normalized.startsWith(`calzado-${kind}-`);
}

export async function fetchVariants(productId?: string) {
    const variants: Variant[] = [];
    let skip = 0;
    const take = 100;
    do {
        const result = await api.query(variantMatrixDocument, { productId, options: { skip, take } });
        variants.push(...result.productVariants.items);
        skip += result.productVariants.items.length;
        if (skip >= result.productVariants.totalItems || result.productVariants.items.length === 0) break;
    } while (true);
    return variants;
}

export type GridVariantData = { id: string; sku: string; optionIds: string[]; stockLevels: Array<{ stockLocationId: string; stockOnHand: number; stockAllocated: number }> };
const variantGridQuery = `query FootwearVariantGrid($productId: ID!) { footwearVariantGrid(productId: $productId) { id sku optionIds stockLevels { stockLocationId stockOnHand stockAllocated } } }`;

/** ECOMM-212: variantes de «Gestionar variantes» con lo que usa la tabla (opciones y stock), en una sola consulta. */
export function useVariantGrid(productId?: string) {
    return useQuery({
        queryKey: ['footwear-variant-grid', productId],
        queryFn: () => api.query<{ footwearVariantGrid: GridVariantData[] }>(variantGridQuery, { productId }).then(result => result.footwearVariantGrid),
        enabled: Boolean(productId),
    });
}

const choiceFields = 'colors uppers soles ranges excluded';
const combinationChoiceQuery = `query FootwearCombinationChoice($productId: ID!) { footwearCombinationChoice(productId: $productId) { ${choiceFields} } }`;
export const saveCombinationChoiceMutation = `mutation SaveFootwearCombinationChoice($input: SaveFootwearCombinationChoiceInput!) { saveFootwearCombinationChoice(input: $input) { ${choiceFields} } }`;
export const combinationChoiceKey = (productId?: string) => ['footwear-combination-choice', productId];

/** ECOMM-220: combinaciones que el almacén guardó para el producto; `null` si todavía no elige. */
export function useCombinationChoice(productId?: string) {
    return useQuery({
        queryKey: combinationChoiceKey(productId),
        queryFn: () => api.query<{ footwearCombinationChoice: SavedChoice | null }>(combinationChoiceQuery, { productId }).then(result => result.footwearCombinationChoice),
        enabled: Boolean(productId),
    });
}

export function optionOf(variant: Variant, kind: VariantOptionKind) {
    return variant.options.find(option => optionGroupMatches(option.group.code, kind));
}

export function variantRowKey(variant: Variant) {
    return [variant.product.id, optionOf(variant, 'color')?.id ?? colorLabel(variant), optionOf(variant, 'capellada')?.id ?? '', optionOf(variant, 'suela')?.id ?? ''].join(':');
}

export function priceLabel(variants: Variant[]) {
    const prices = variants.map(variant => variant.priceWithTax);
    const currency = variants[0]?.currencyCode || 'USD';
    const format = (price: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(price / 100);
    return Math.min(...prices) === Math.max(...prices)
        ? format(prices[0])
        : `${format(Math.min(...prices))} a ${format(Math.max(...prices))}`;
}

export function colorsOf(variant: Variant) {
    const option = optionOf(variant, 'color');
    const colors = option?.customFields?.colores?.filter(color => color?.nombre)
        ?? variant.customFields?.colores?.filter(color => color?.nombre) ?? [];
    return colors.length ? colors : (option?.name ?? 'Sin color').split(/\s*\/\s*/).map(nombre => ({ nombre, codigo: null }));
}

export function colorLabel(variant: Variant) {
    return colorsOf(variant).map(color => color.nombre).join(' / ');
}

export function colorCodeLabel(variant: Variant) {
    return colorsOf(variant).map(color => color.codigo).filter(Boolean).join(' / ') || '-';
}

export function validatedColors(colors: Color[]) {
    const values = colors.map(color => ({ nombre: color.nombre.trim(), codigo: color.codigo.trim() }));
    if (!values[0].nombre || !values[0].codigo || values.slice(1).some(color => Boolean(color.nombre) !== Boolean(color.codigo))) {
        throw new Error('El color primario y su código son obligatorios; cada color adicional necesita su código.');
    }
    if (values[2]?.nombre && !values[1]?.nombre) {
        throw new Error('Indica el color secundario antes del terciario.');
    }
    const selected = values.filter(color => color.nombre);
    if (new Set(selected.map(color => color.nombre.toLocaleLowerCase('es'))).size !== selected.length) {
        throw new Error('No repitas un color dentro de la combinación.');
    }
    return selected;
}

export function colorOptionName(colors: Color[]) {
    return colors.map(color => color.nombre).join(' / ');
}

export function colorOptionCode(colors: Color[]) {
    return colors.map(color => color.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-');
}

export function colorsFromCombination(combination: {
    primarioNombre?: string | null;
    primarioCodigo?: string | null;
    secundarioNombre?: string | null;
    secundarioCodigo?: string | null;
    terciarioNombre?: string | null;
    terciarioCodigo?: string | null;
}): Color[] {
    return [
        { nombre: combination.primarioNombre ?? '', codigo: combination.primarioCodigo ?? '' },
        { nombre: combination.secundarioNombre ?? '', codigo: combination.secundarioCodigo ?? '' },
        { nombre: combination.terciarioNombre ?? '', codigo: combination.terciarioCodigo ?? '' },
    ].filter(color => color.nombre || color.codigo);
}

/** ECOMM-195: texto de una combinación en las listas: su nombre, si tiene, y los colores («Clásico (Negro / Blanco)»). */
export function combinationOptionLabel(combination: Parameters<typeof colorsFromCombination>[0] & { nombre?: unknown }): string {
    const colors = colorsFromCombination(combination).map(color => color.nombre).filter(Boolean).join(' / ');
    const name = typeof combination.nombre === 'string' ? combination.nombre.trim() : '';
    return name ? `${name} (${colors})` : colors;
}

// ECOMM-186: los rangos de talla son los del taller (comunes con su desde/hasta, más los propios); ver catalog-vocabulary.ts.
export { isAllowedSize, rangeForSize, sizesFromRanges } from '../../catalog-vocabulary';
