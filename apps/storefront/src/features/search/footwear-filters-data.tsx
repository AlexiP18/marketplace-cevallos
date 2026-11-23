import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {getRouteLocale} from '@/platform/i18n/server';
import {FootwearFilters} from './footwear-filters';
import type {FootwearFilterValues} from './footwear-filter-options';
import {getWorkshops} from '@/features/seller/workshops/data';

type Scope = {collectionSlug?: string; workshop?: string};
const document = parse(`query FootwearFilters($collectionSlug: String, $workshop: String) {
    footwearFilterValues(collectionSlug: $collectionSlug, workshop: $workshop) { talla capellada suela estilos colors { value name hex } }
}`) as unknown as TadaDocumentNode<{footwearFilterValues: FootwearFilterValues}, {collectionSlug: string | null; workshop: string | null}>;

/**
 * Valores del bloque para la categoría o el taller que se está viendo (ECOMM-80); sin ellos, los de toda la tienda.
 * Fuera de la página de un taller se ofrece también el filtro «Taller» (ECOMM-117).
 */
export async function FootwearFiltersData({collectionSlug, workshop}: Scope = {}) {
    const locale = await getRouteLocale();
    const [result, workshops] = await Promise.all([
        query(document, {collectionSlug: collectionSlug ?? null, workshop: workshop ?? null}, {languageCode: locale, fetch: {cache: 'no-store'}}),
        workshop ? Promise.resolve(null) : getWorkshops(locale).catch(() => null),
    ]);
    return <FootwearFilters values={result.data.footwearFilterValues}
                            workshops={workshops?.map(item => ({slug: item.slug, name: item.businessName})).sort((a, b) => a.name.localeCompare(b.name, 'es'))}/>;
}
