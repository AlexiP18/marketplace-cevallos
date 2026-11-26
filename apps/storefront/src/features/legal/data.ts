import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import type {LegalDocument} from './types';

const FIELDS = 'code version title acceptLabel hash pages';
const SellerLegalDocumentsQuery = parse(`query SellerLegalDocuments{sellerLegalDocuments{${FIELDS}}}`) as unknown as TadaDocumentNode<{sellerLegalDocuments: LegalDocument[]}, Record<string, never>>;
const LegalDocumentQuery = parse(`query LegalDocument($code:String!){legalDocument(code:$code){${FIELDS}}}`) as unknown as TadaDocumentNode<{legalDocument: LegalDocument | null}, {code: string}>;

/**
 * Documentos que se aceptan al registrar un taller (ECOMM-134). Sin ellos el registro no se puede completar: la página
 * lo indica, y el resultado vacío caduca en segundos para no fijar una caída de la API.
 */
export async function getSellerLegalDocuments(): Promise<LegalDocument[]> {
    'use cache';
    cacheLife('hours');
    cacheTag('legal-documents');
    try {
        return (await query(SellerLegalDocumentsQuery, {})).data.sellerLegalDocuments;
    } catch {
        cacheLife('seconds');
        return [];
    }
}

/** Un documento público, por ejemplo la política de tratamiento de datos personales. */
export async function getLegalDocument(code: string): Promise<LegalDocument | null> {
    'use cache';
    cacheLife('hours');
    cacheTag('legal-documents');
    try {
        return (await query(LegalDocumentQuery, {code})).data.legalDocument;
    } catch {
        cacheLife('seconds');
        return null;
    }
}
