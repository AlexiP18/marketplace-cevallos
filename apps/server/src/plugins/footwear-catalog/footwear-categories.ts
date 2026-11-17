/**
 * Categorías de la tienda por la clasificación que el taller elige en la ficha del producto (ECOMM-80): Género,
 * Tipo y Estilo. Módulo puro: lo usan el filtro de colección y las pruebas.
 *
 * Un producto sin tipo cuenta como Adulto y uno sin género como Unisex, para que un taller que solo marcó una de
 * las dos no quede fuera de todas las categorías.
 */
export const DEFAULT_GENERO = 'Unisex';
export const DEFAULT_TIPO = 'Adulto';

/** Valores de los campos `genero`, `tipo` y `estilo` del producto (ver catalog-custom-fields.ts). */
export const FOOTWEAR_GENEROS = [
    { value: 'Hombre', label: 'Hombre' },
    { value: 'Mujer', label: 'Mujer' },
    { value: 'Unisex', label: 'Unisex' },
] as const;
export const FOOTWEAR_TIPOS = [
    { value: 'Adulto', label: 'Adulto' },
    { value: 'Teen', label: 'Teen' },
    { value: 'Nino', label: 'Niño' },
    { value: 'Infantil', label: 'Infantil' },
] as const;
export const FOOTWEAR_ESTILOS = [
    { value: 'Zapatillas', label: 'Zapatillas' },
    { value: 'Casual', label: 'Casual' },
    { value: 'Urbano', label: 'Urbano' },
    { value: 'Botas', label: 'Botas' },
    { value: 'Sandalias', label: 'Sandalias' },
    { value: 'Tacones', label: 'Tacones' },
    { value: 'Flats', label: 'Flats' },
    { value: 'Botas_Botines', label: 'Botas / Botines' },
    { value: 'Escolares', label: 'Escolares' },
    { value: 'Bebes', label: 'Bebés' },
    { value: 'Primeros_Pasos', label: 'Primeros pasos' },
] as const;

export interface FootwearCategoryArgs {
    generos?: unknown;
    tipos?: unknown;
    estilos?: unknown;
}

/** Lista limpia de un argumento: textos no vacíos, sin repetir y de largo razonable. Lo que no es lista, vacío. */
export function categoryValues(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === 'string').map(item => item.trim()).filter(item => item && item.length <= 100))];
}

/**
 * Subconsulta de los productos de una categoría. Una lista vacía no restringe; si las tres están vacías la categoría
 * incluye todo el calzado. Los nombres de parámetro llevan `suffix` para no chocar cuando el filtro se aplica varias
 * veces (la categoría y sus ancestros).
 */
export function footwearCategoryClause(args: FootwearCategoryArgs, suffix: string) {
    const conditions = ['p."deletedAt" IS NULL'];
    const params: Record<string, string[]> = {};
    const add = (key: string, values: string[], column: string, fallback?: string) => {
        if (!values.length) return;
        const name = `${suffix}_${key}`;
        params[name] = values;
        const expression = fallback ? `coalesce(nullif(btrim(p."${column}"), ''), '${fallback}')` : `p."${column}"`;
        conditions.push(`${expression} IN (:...${name})`);
    };
    add('generos', categoryValues(args.generos), 'customFieldsGenero', DEFAULT_GENERO);
    add('tipos', categoryValues(args.tipos), 'customFieldsTipo', DEFAULT_TIPO);
    add('estilos', categoryValues(args.estilos), 'customFieldsEstilo');
    return { sql: `SELECT p.id FROM product p WHERE ${conditions.join(' AND ')}`, params };
}
