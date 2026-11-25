import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {GetAvailableCountriesQuery} from './graphql';

export async function getAvailableCountriesCached(locale: string) {
    'use cache';
    cacheLife('max');
    cacheTag(`countries-${locale}`);

    const result = await query(GetAvailableCountriesQuery, undefined, {languageCode: locale});
    return result.data.availableCountries || [];
}

/** Provincia de Ecuador con sus cantones (ECOMM-122). */
export interface EcuadorProvince {
    code: string;
    name: string;
    cities: string[];
}

// La introspección base de Vendure no incluye la extensión del plugin marketplace.
const EcuadorProvincesQuery = parse('query EcuadorProvinces { ecuadorProvinces { code name cities } }') as unknown as TadaDocumentNode<{ecuadorProvinces: EcuadorProvince[]}, Record<string, never>>;

/** Provincias habilitadas en Vendure con sus cantones; cambian casi nunca. */
export async function getEcuadorProvincesCached(locale: string): Promise<EcuadorProvince[]> {
    'use cache';
    cacheLife('days');
    cacheTag(`ecuador-provinces-${locale}`);

    try {
        const result = await query(EcuadorProvincesQuery, {}, {languageCode: locale});
        return result.data.ecuadorProvinces ?? [];
    } catch {
        return [];
    }
}
