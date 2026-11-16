import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import type {FaqItem, SupportContact} from './contact-links';

type SupportCenter = {buyer: FaqItem[]; seller: FaqItem[]; supportContact: SupportContact | null};
const document = parse(`query SupportCenter {
    buyer: supportFaqs(audience: BUYER) { id category question answer }
    seller: supportFaqs(audience: SELLER) { id category question answer }
    supportContact { email phone whatsapp hours }
}`) as unknown as TadaDocumentNode<SupportCenter, Record<string, never>>;

/** Preguntas publicadas y contactos de soporte (ECOMM-85). Se renuevan cada pocos minutos tras editarlas en el dashboard. */
export async function getSupportCenter(): Promise<SupportCenter> {
    'use cache';
    cacheLife('minutes');
    cacheTag('support');
    return (await query(document, {})).data;
}
