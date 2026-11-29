import { api, useQuery } from '@vendure/dashboard';
import { graphql } from '@/gql';
import type { ResultOf } from 'gql.tada';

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
                ajustesRangoTalla { rangoTalla ajuste }
                ajustesCapellada { capellada ajuste }
                ajustesSuela { suela ajuste }
                extrasPrecio { nombre ajuste }
                combinacionesColores { primarioNombre primarioCodigo secundarioNombre secundarioCodigo terciarioNombre terciarioCodigo }
            }
            variants { id sku options { id } }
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
export type StockSplit = { sellable: number; unlocated: number; total: number };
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

/** Pares libres en percha (se venden) frente a pares fuera de percha (no se venden). */
export function stockSplit(levels: Array<{ stockOnHand: number; stockAllocated: number; stockLocationId: string }>, shelves: Set<string> | null): StockSplit {
    const total = levels.reduce((sum, level) => sum + level.stockOnHand, 0);
    if (!shelves) return { sellable: total, unlocated: 0, total };
    let sellable = 0;
    let unlocated = 0;
    for (const level of levels) {
        if (shelves.has(String(level.stockLocationId))) sellable += Math.max(0, level.stockOnHand - level.stockAllocated);
        else unlocated += level.stockOnHand;
    }
    return { sellable, unlocated, total };
}

export function stockTitle(sku: string, split: StockSplit) {
    return split.unlocated > 0
        ? `${sku}: ${split.sellable} pares en percha se venden; ${split.unlocated} sin ubicar no se venden hasta ubicarlos en Bodega → Recepción y perchas.`
        : `${sku}: ${split.sellable} pares en percha`;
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

const sizeRanges: Record<string, readonly [number, number]> = {
    Pequeno_21_26: [21, 26],
    Mediano_27_36: [27, 36],
    Grande_37_45: [37, 45],
};

export function isAllowedSize(optionName: string, ranges: readonly string[]) {
    if (!ranges.length) return true;
    const size = Number(optionName.replace(',', '.'));
    return Number.isFinite(size) && ranges.some(range => {
        const limits = sizeRanges[range];
        return limits !== undefined && size >= limits[0] && size <= limits[1];
    });
}

export function rangeForSize(optionName: string) {
    const size = Number(optionName.replace(',', '.'));
    return Object.entries(sizeRanges).find(([, limits]) => size >= limits[0] && size <= limits[1])?.[0];
}

export function sizesFromRanges(ranges: readonly string[]) {
    return [...new Set(ranges.flatMap(range => {
        const limits = sizeRanges[range];
        return limits ? Array.from({ length: limits[1] - limits[0] + 1 }, (_, index) => String(limits[0] + index)) : [];
    }))].sort((a, b) => Number(a) - Number(b));
}
