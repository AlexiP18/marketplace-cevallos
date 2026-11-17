import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';

// La introspección base de Vendure no incluye las extensiones públicas del plugin multivendor.
const FinancialInstitutionNamesQuery = parse('query FinancialInstitutionNames{financialInstitutionNames}') as unknown as TadaDocumentNode<{financialInstitutionNames: string[]}, Record<string, never>>;

/**
 * Instituciones financieras activas del marketplace para el registro de talleres (ECOMM-95): solo nombres, sin sesión.
 * El servidor vuelve a exigir una institución activa al registrar.
 */
export async function getFinancialInstitutionNames(): Promise<string[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('financial-institutions');
    try {
        return (await query(FinancialInstitutionNamesQuery, {})).data.financialInstitutionNames;
    } catch {
        // Sin la lista, el selector indica que no se pudo cargar. El resultado vacío caduca en segundos para no
        // fijar una caída de la API durante horas (por ejemplo, si el servidor se reinicia durante el build).
        cacheLife('seconds');
        return [];
    }
}
