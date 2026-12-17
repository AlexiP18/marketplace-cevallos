import { isAllowedSize, type SizeRange } from '../../footwear-catalog/catalog-vocabulary';
import type { ShelfProduct } from './warehouse-queries';

/**
 * ECOMM-214: filtros de la tabla de productos de una percha. ECOMM-224: primero el producto, elegido de una lista con
 * los que hay en el lugar; color, capellada y suela admiten varios valores, y el número se elige por rangos.
 */
export type ShelfProductFilters = { productId: string; sizes: string[]; colors: string[]; uppers: string[]; soles: string[]; level: string; status: '' | 'picked' | 'relocation' };
export const NO_SHELF_FILTERS: ShelfProductFilters = { productId: '', sizes: [], colors: [], uppers: [], soles: [], level: '', status: '' };

export type ShelfProductChoice = { id: string; name: string; code: string; preview: string | null; boxes: number };
export type ShelfFilterOption = { id: string; name: string; hint?: string; colors?: Array<{ nombre: string; codigo: string }> };

const byName = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true });

/** Productos con cajas en el lugar, por nombre, con cuántas cajas tiene cada uno. Una caja sin ficha no entra. */
export function shelfProductChoices(rows: readonly ShelfProduct[]): ShelfProductChoice[] {
    const products = new Map<string, ShelfProductChoice>();
    for (const row of rows) {
        const product = row.product;
        if (!product?.productId) continue;
        const entry = products.get(product.productId) ?? { id: product.productId, name: product.productName || row.sku, code: product.productCode, preview: product.featuredAsset?.preview ?? null, boxes: 0 };
        entry.boxes += row.pairs;
        products.set(product.productId, entry);
    }
    return [...products.values()].sort((a, b) => byName(a.name, b.name));
}

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const choiceLabel = (product: ShelfProductChoice) => `${product.name}${product.code ? ` (${product.code})` : ''}`;
/** ECOMM-224: el buscador de productos acepta palabras sueltas del nombre o del código, sin tildes. */
export const productChoiceMatches = (product: ShelfProductChoice, query: string) => {
    const text = normalize(choiceLabel(product));
    return normalize(query).split(/\s+/).filter(Boolean).every(word => text.includes(word));
};

/** Las cajas del producto elegido, o todas. */
const ofProduct = <T extends ShelfProduct>(rows: readonly T[], productId: string) => productId ? rows.filter(row => row.product?.productId === productId) : [...rows];

/**
 * Opciones de cada filtro con lo que tienen las cajas del producto elegido (o de todo el lugar), para que ningún filtro
 * lleve por sí solo a una tabla vacía. Con rangos de talla, el número se ofrece por rango; sin ellos, talla por talla.
 */
export function shelfFilterOptions(rows: readonly ShelfProduct[], productId = '', ranges: readonly SizeRange[] = []) {
    const own = ofProduct(rows, productId);
    const values = (key: 'color' | 'capellada' | 'suela') => [...new Set(own.map(row => row.product?.attributes[key] ?? '').filter(Boolean))].sort(byName);
    const sizes = [...new Set(own.map(row => row.product?.attributes.talla ?? '').filter(Boolean))].sort(byName);
    const sizeRanges = ranges.filter(range => sizes.some(size => isAllowedSize(size, [range.value], ranges)));
    const colorCodes = (name: string) => own.find(row => row.product?.attributes.color === name && row.product.colorCodes.length)?.product?.colorCodes ?? [];
    const sizeOptions: ShelfFilterOption[] = sizeRanges.length
        ? sizeRanges.map(range => ({ id: range.value, name: range.label, hint: range.from === range.to ? `Número ${range.from}` : `Números ${range.from} a ${range.to}` }))
        : sizes.map(size => ({ id: size, name: size }));
    return {
        sizes: sizeOptions,
        byRange: sizeRanges.length > 0,
        colors: values('color').map((name): ShelfFilterOption => ({ id: name, name, colors: colorCodes(name).map(codigo => ({ nombre: name, codigo })) })),
        uppers: values('capellada').map((name): ShelfFilterOption => ({ id: name, name })),
        soles: values('suela').map((name): ShelfFilterOption => ({ id: name, name })),
        levels: [...new Set(own.flatMap(row => row.level == null ? [] : [row.level]))].sort((a, b) => a - b),
        picked: own.some(row => row.picked > 0), relocation: own.some(row => row.relocation > 0),
    };
}

/** ECOMM-224: un número entra si está en alguno de los rangos elegidos, o si es una de las tallas elegidas cuando no hay rangos. */
export function filterShelfProducts<T extends ShelfProduct>(rows: readonly T[], filters: ShelfProductFilters, ranges: readonly SizeRange[] = []) {
    const known = new Set(ranges.map(range => range.value));
    const byRange = filters.sizes.some(value => known.has(value));
    const any = (chosen: string[], value: string | undefined) => !chosen.length || chosen.includes(value ?? '');
    return ofProduct(rows, filters.productId).filter(row => {
        const attributes = row.product?.attributes;
        const size = attributes?.talla ?? '';
        if (filters.sizes.length && !(byRange ? Boolean(size) && isAllowedSize(size, filters.sizes, ranges) : filters.sizes.includes(size))) return false;
        if (!any(filters.colors, attributes?.color) || !any(filters.uppers, attributes?.capellada) || !any(filters.soles, attributes?.suela)) return false;
        if (filters.level && String(row.level) !== filters.level) return false;
        if (filters.status && !row[filters.status]) return false;
        return true;
    });
}

export const activeShelfFilters = (filters: ShelfProductFilters) => Object.values(filters).filter(value => Array.isArray(value) ? value.length > 0 : Boolean(value.trim())).length;

/** ECOMM-224: al cambiar de producto, color, capellada, suela y número se vacían: eran valores de otro producto. */
export const withProduct = (filters: ShelfProductFilters, productId: string): ShelfProductFilters => ({ ...NO_SHELF_FILTERS, level: filters.level, status: filters.status, productId });
