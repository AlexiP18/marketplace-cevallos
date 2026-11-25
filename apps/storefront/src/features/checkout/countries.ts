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

/**
 * Provincias habilitadas en Vendure con sus cantones; cambian casi nunca. Un fallo o una lista vacía no se guarda en la
 * caché (revisión de la MR): sin provincias nadie podría guardar una dirección hasta que venza.
 */
async function loadEcuadorProvincesCached(locale: string): Promise<EcuadorProvince[]> {
    'use cache';
    cacheLife('days');
    cacheTag(`ecuador-provinces-${locale}`);

    const result = await query(EcuadorProvincesQuery, {}, {languageCode: locale});
    const provinces = result.data.ecuadorProvinces ?? [];
    if (!provinces.length) throw new Error('Vendure no devolvió provincias de Ecuador.');
    return provinces;
}

/** Fuera de la caché: si la consulta falla, el checkout recibe una lista vacía en esta visita y lo intenta de nuevo luego. */
export async function getEcuadorProvincesCached(locale: string): Promise<EcuadorProvince[]> {
    try {
        return await loadEcuadorProvincesCached(locale);
    } catch {
        return [];
    }
}
