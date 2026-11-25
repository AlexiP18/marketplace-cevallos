export interface SearchInputParams {
    /**
     * Compra al detal: talla, color, capellada y suela (ECOMM-80); varias tallas a la vez (ECOMM-81); estilo (ECOMM-90);
     * varias suelas a la vez (ECOMM-117).
     */
    footwear?: Partial<Record<'color' | 'capellada' | 'estilo', string>> & {tallas?: string[]; suelas?: string[]};
    term?: string;
    collectionSlug?: string;
    /** Código del canal del taller (igual a su slug); filtro propio de la búsqueda de calzado. */
    workshop?: string;
    take: number;
    skip: number;
    groupByProduct: boolean;
    sort: { name?: 'ASC' | 'DESC'; price?: 'ASC' | 'DESC' };
    facetValueFilters?: Array<{ and: string }>;
}

interface BuildSearchInputOptions {
    searchParams: { [key: string]: string | string[] | undefined };
    collectionSlug?: string;
    workshop?: string;
}

export function buildSearchInput({ searchParams, collectionSlug, workshop }: BuildSearchInputOptions): SearchInputParams {
    const page = Number(searchParams.page) || 1;
    const take = 12;
    const skip = (page - 1) * take;
    const sort = (searchParams.sort as string) || 'name-asc';
    const searchTerm = searchParams.q as string;
    const sizes = sizesFromParam(searchParams.talla);
    const soles = solesFromParam(searchParams.suela);
    // ECOMM-117: el filtro «Taller» de /search; en la página de un taller manda su propio código.
    const workshopFilter = workshop ?? (typeof searchParams.taller === 'string' && /^[a-z0-9-]{1,100}$/.test(searchParams.taller) ? searchParams.taller : undefined);

    // Extract facet value IDs from search params
    const facetValueIds = searchParams.facets
        ? Array.isArray(searchParams.facets)
            ? searchParams.facets
            : [searchParams.facets]
        : [];

    // Map sort parameter to Vendure SearchResultSortParameter
    const sortMapping: Record<string, { name?: 'ASC' | 'DESC'; price?: 'ASC' | 'DESC' }> = {
        'name-asc': { name: 'ASC' },
        'name-desc': { name: 'DESC' },
        'price-asc': { price: 'ASC' },
        'price-desc': { price: 'DESC' },
    };

    return {
        footwear: {
            ...Object.fromEntries(['color', 'capellada', 'estilo'].flatMap(key => typeof searchParams[key] === 'string' && searchParams[key] ? [[key, searchParams[key]]] : [])),
            ...(sizes.length ? {tallas: sizes} : {}),
            ...(soles.length ? {suelas: soles} : {}),
        },
        ...(searchTerm && { term: searchTerm }),
        ...(collectionSlug && { collectionSlug }),
        ...(workshopFilter && { workshop: workshopFilter }),
        take,
        skip,
        groupByProduct: true,
        sort: sortMapping[sort] || sortMapping['name-asc'],
        ...(facetValueIds.length > 0 && {
            facetValueFilters: facetValueIds.map(id => ({ and: id }))
        })
    };
}

/** Tallas elegidas: el parámetro `talla` puede repetirse (`talla=38&talla=40`). Sin vacíos ni repetidas, hasta 30. */
export function sizesFromParam(value: string | string[] | undefined): string[] {
    const list = Array.isArray(value) ? value : value ? [value] : [];
    return [...new Set(list.map(size => size.trim()).filter(size => size && size.length <= 20))].slice(0, 30);
}

/** Suelas elegidas (ECOMM-117): `suela` puede repetirse. Sin vacíos ni repetidas, hasta 10. */
export function solesFromParam(value: string | string[] | undefined): string[] {
    const list = Array.isArray(value) ? value : value ? [value] : [];
    return [...new Set(list.map(sole => sole.trim()).filter(sole => sole && sole.length <= 100))].slice(0, 10);
}

export function getCurrentPage(searchParams: { [key: string]: string | string[] | undefined }): number {
    return Number(searchParams.page) || 1;
}
