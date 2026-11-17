import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {getRouteLocale} from '@/platform/i18n/server';
import {FootwearFilters} from './footwear-filters';
import type {FootwearFilterValues} from './footwear-filter-options';

type Scope = {collectionSlug?: string; workshop?: string};
const document = parse(`query FootwearFilters($collectionSlug: String, $workshop: String) {
    footwearFilterValues(collectionSlug: $collectionSlug, workshop: $workshop) { talla capellada suela estilos colors { value name hex } }
}`) as unknown as TadaDocumentNode<{footwearFilterValues: FootwearFilterValues}, {collectionSlug: string | null; workshop: string | null}>;

/** Valores del bloque para la categoría o el taller que se está viendo (ECOMM-80); sin ellos, los de toda la tienda. */
export async function FootwearFiltersData({collectionSlug, workshop}: Scope = {}) {
    const result = await query(document, {collectionSlug: collectionSlug ?? null, workshop: workshop ?? null},
        {languageCode: await getRouteLocale(), fetch: {cache: 'no-store'}});
    return <FootwearFilters values={result.data.footwearFilterValues}/>;
}
