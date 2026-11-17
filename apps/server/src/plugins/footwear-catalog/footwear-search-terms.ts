/**
 * Término del buscador de la tienda (ECOMM-94). Módulo puro: lo usan la búsqueda de calzado y las pruebas.
 *
 * Cada palabra debe aparecer en el texto de búsqueda del producto (nombre, variante, SKU, código del modelo, estilo,
 * tipo, género y descripción), sin distinguir mayúsculas ni tildes. Las palabras se comparan como subcadenas, así que
 * «bota» encuentra «Botas» y «ox10» encuentra el código «OX-10» (el texto incluye el código sin guiones).
 */

export const MAX_SEARCH_WORDS = 8;
const MAX_WORD_LENGTH = 50;
const ACCENTS = 'ÁÉÍÓÚÜÑáéíóúüñ';
const PLAIN = 'AEIOUUNaeiouun';

/** Igual que la función SQL `footwear_normalize`: sin tildes ni eñe, en minúsculas y sin espacios en los extremos. */
export function normalizeSearchText(value: string): string {
    return value.normalize('NFC').replace(/[ÁÉÍÓÚÜÑáéíóúüñ]/g, letter => PLAIN[ACCENTS.indexOf(letter)]).toLowerCase().trim();
}

/** Plural simple del español: «escolares» → «escolar», «zapatillas» → «zapatilla», «niños» → «nino». */
export function singular(word: string): string {
    if (word.length >= 5 && word.endsWith('es')) return word.slice(0, -2);
    if (word.length >= 4 && word.endsWith('s')) return word.slice(0, -1);
    return word;
}

/**
 * Palabras para el filtro, ya normalizadas, en singular y con los comodines de LIKE escapados. Se ignoran las palabras
 * de una sola letra; sin palabras útiles el término no filtra.
 */
export function searchWords(term: string | null | undefined): string[] {
    if (!term) return [];
    const words = normalizeSearchText(term).replace(/["'()|&!:]/g, ' ').split(/\s+/).filter(word => word.length >= 2);
    return [...new Set(words.slice(0, MAX_SEARCH_WORDS).map(word => singular(word.slice(0, MAX_WORD_LENGTH)).replace(/[\\%_]/g, char => `\\${char}`)))];
}

/** Sinónimos del tipo del producto; sin tipo cuenta como Adulto, igual que en las categorías (ECOMM-80). */
const TYPE_WORDS = `CASE coalesce(product."customFieldsTipo",'Adulto')
    WHEN 'Nino' THEN 'nino ninos nina ninas kids'
    WHEN 'Infantil' THEN 'infantil bebe bebes'
    WHEN 'Teen' THEN 'teen juvenil adolescente'
    ELSE 'adulto adultos' END`;

/** Sinónimos del género; Unisex (o sin género) cuenta para hombre y para mujer, igual que en las categorías. */
const GENDER_WORDS = `CASE coalesce(product."customFieldsGenero",'Unisex')
    WHEN 'Hombre' THEN 'hombre caballero'
    WHEN 'Mujer' THEN 'mujer dama'
    ELSE 'unisex hombre caballero mujer dama' END`;

/** Texto de búsqueda de cada fila del índice; necesita los alias `si` (índice) y `product`. */
export const SEARCH_DOCUMENT = `footwear_normalize(concat_ws(' ',
    si.productName, si.productVariantName, si.sku, replace(si.sku,'-',''),
    product."customFieldsCodigo", replace(coalesce(product."customFieldsCodigo",''),'-',''),
    replace(coalesce(product."customFieldsEstilo",''),'_',' '), ${TYPE_WORDS}, ${GENDER_WORDS}, si.description))`;

/** Condición SQL y parámetros: cada palabra debe aparecer en el texto de búsqueda. */
export function searchCondition(words: readonly string[]): { sql: string; params: Record<string, string> } {
    return {
        sql: words.map((_, index) => `${SEARCH_DOCUMENT} LIKE :searchWord${index} ESCAPE '\\'`).join(' AND '),
        params: Object.fromEntries(words.map((word, index) => [`searchWord${index}`, `%${word}%`])),
    };
}
