/**
 * Datos del encabezado de una categoría (ECOMM-88). Módulo puro, sin importaciones, para probarlo sin Next ni Vendure.
 */

export type CategoryKey = 'men' | 'women' | 'kids' | 'baby';

const ROOT_CATEGORIES: Readonly<Record<string, CategoryKey>> = {
    'calzado-hombre': 'men',
    'calzado-mujer': 'women',
    'calzado-ninos': 'kids',
    'calzado-infantil': 'baby',
};
const SUBCATEGORY_PREFIXES: Readonly<Record<string, CategoryKey>> = {hombre: 'men', mujer: 'women', ninos: 'kids', infantil: 'baby'};

/** Categoría principal de una colección: la propia (`calzado-hombre`) o la de sus subcategorías (`hombre-botas`). */
export function categoryKey(slug: string): CategoryKey | undefined {
    return ROOT_CATEGORIES[slug] ?? SUBCATEGORY_PREFIXES[slug.split('-')[0]];
}

/** Solo las categorías principales tienen texto de presentación propio; las demás usan su descripción. */
export function isRootCategory(slug: string) {
    return slug in ROOT_CATEGORIES;
}

/** Talla mínima y máxima entre las disponibles; ignora valores que no son números. */
export function sizeRange(sizes: readonly string[]): {min: string; max: string} | null {
    const numeric = sizes.map(size => size.trim()).filter(size => /^\d+(?:[.,]\d+)?$/.test(size))
        .sort((a, b) => Number(a.replace(',', '.')) - Number(b.replace(',', '.')));
    return numeric.length ? {min: numeric[0], max: numeric[numeric.length - 1]} : null;
}

type Child = {slug: string; name: string};
type CollectionCount = {collection: {slug: string}; count: number};

/**
 * Subcategorías con modelos, en el orden del catálogo. La búsqueda devuelve el conteo de todas las colecciones de
 * los resultados (también de otras categorías, por el calzado unisex), así que se filtra por las hijas.
 * «Hombre - Botas» se muestra como «Botas».
 */
export function subcategories(parentName: string, children: readonly Child[], counts: readonly CollectionCount[]) {
    const bySlug = new Map(counts.map(item => [item.collection.slug, item.count]));
    const prefix = `${parentName.trim().toLocaleLowerCase()} - `;
    return children.map(child => {
        const name = child.name.trim();
        const label = name.toLocaleLowerCase().startsWith(prefix) ? name.slice(prefix.length).trim() : name;
        return {slug: child.slug, label: label || name, count: bySlug.get(child.slug) ?? 0};
    }).filter(child => child.count > 0);
}

type Price = {__typename?: string; min?: number; value?: number} | null | undefined;

/** Precio más bajo de una búsqueda ordenada por precio: el mínimo de un rango o el precio único. */
export function lowestPrice(prices: readonly Price[]): number | null {
    const values = prices.map(price => price?.min ?? price?.value).filter((value): value is number => typeof value === 'number' && value >= 0);
    return values.length ? Math.min(...values) : null;
}
