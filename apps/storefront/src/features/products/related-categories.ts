export interface RelatedCategory {
    slug: string;
    id: string;
    parent?: {id: string} | null;
}

/** Con menos productos que estos, la sección se completa con la categoría de arriba. */
export const RELATED_MIN = 4;
export const RELATED_MAX = 12;

/**
 * Categorías del producto por nivel, de la más específica a la más general (ECOMM-246). Vendure las devuelve desde la
 * más general: «Calzado», «Hombre», «Zapatillas». Un modelo puede estar en dos ramas («Hombre» y «Mujer»): las del mismo
 * nivel van juntas.
 */
export function categoryLevels(categories: readonly RelatedCategory[]): string[][] {
    const byId = new Map(categories.map(category => [category.id, category]));
    const depth = (category: RelatedCategory, seen = new Set<string>()): number => {
        const parent = category.parent ? byId.get(category.parent.id) : undefined;
        if (!parent || seen.has(category.id)) return 0;
        return 1 + depth(parent, seen.add(category.id));
    };
    const levels: string[][] = [];
    for (const category of categories) (levels[depth(category)] ??= []).push(category.slug);
    return levels.filter(Boolean).reverse();
}

/**
 * Productos relacionados: primero los de la categoría más específica y, si son pocos, los de la que la contiene. La
 * categoría general de la tienda solo se usa si no hay ninguno en las demás, porque mezcla todo el calzado.
 */
export async function collectRelated<T>(levels: string[][], currentProductId: string, load: (slug: string) => Promise<T[]>, idOf: (item: T) => string): Promise<T[]> {
    const found = new Map<string, T>();
    for (const [index, slugs] of levels.entries()) {
        const general = levels.length > 1 && index === levels.length - 1;
        if (found.size >= RELATED_MIN || (general && found.size > 0)) break;
        for (const items of await Promise.all(slugs.map(load))) {
            for (const item of items) {
                const id = idOf(item);
                if (id !== currentProductId && !found.has(id)) found.set(id, item);
            }
        }
    }
    return [...found.values()].slice(0, RELATED_MAX);
}
