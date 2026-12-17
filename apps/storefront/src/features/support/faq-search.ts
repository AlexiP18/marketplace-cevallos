import type {FaqItem} from './contact-links';
import {foldText} from '../../lib/text-match.mjs';

/** Búsqueda de las preguntas frecuentes (ECOMM-213). Módulo puro, probado en tests/support. */
export type FaqAudience = 'buyer' | 'seller';
export interface AudienceFaq extends FaqItem { audience: FaqAudience }

/** Tema de un público: «Pagos» de compradores y «Pagos» de talleres son dos temas. */
export const topicOf = (faq: AudienceFaq) => `${faq.audience}:${faq.category}`;

export function searchFaqs(faqs: readonly AudienceFaq[], query: string, topic: string | null): AudienceFaq[] {
    const term = foldText(query.trim());
    return faqs.filter(faq => (!topic || topicOf(faq) === topic) && (!term || foldText(faq.question).includes(term) || foldText(faq.answer).includes(term)));
}
