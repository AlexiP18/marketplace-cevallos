/**
 * Reglas de las reseñas (ECOMM-78). Módulo puro: lo usan el servicio (autoridad) y el dashboard.
 */
export type ReviewKind = 'PRODUCT' | 'WORKSHOP';
export type ReviewStatus = 'PUBLISHED' | 'HIDDEN';

export const REVIEW_LIMITS = { titleMax: 120, bodyMin: 10, bodyMax: 2000, responseMax: 1000, reasonMax: 300, pageMax: 20 } as const;

/** Estados de un pedido de taller (o normal) que acreditan la compra para opinar. */
export const PURCHASED_ORDER_STATES = ['PaymentSettled', 'PartiallyShipped', 'Shipped', 'PartiallyDelivered', 'Delivered'] as const;

/** Quita caracteres de control; conserva párrafos solo en textos largos. */
export function cleanReviewText(value: unknown, multiline: boolean): string {
    if (typeof value !== 'string') return '';
    const text = value.replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
    const withoutControl = (multiline ? text : text.replace(/\n/g, ' ')).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '');
    return multiline
        ? withoutControl.split('\n').map(line => line.replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
        : withoutControl.replace(/\s+/g, ' ').trim();
}

export interface ReviewInput {
    rating: unknown;
    title?: unknown;
    body: unknown;
}

/** Valida y normaliza una reseña. Devuelve el valor limpio o el primer error, en español. */
export function validateReviewInput(input: ReviewInput, kind: ReviewKind): { value: { rating: number; title: string; body: string } } | { error: string } {
    const rating = Number(input.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'La calificación debe ser de 1 a 5 estrellas.' };
    const title = kind === 'PRODUCT' ? cleanReviewText(input.title ?? '', false) : '';
    if (title.length > REVIEW_LIMITS.titleMax) return { error: `El título admite hasta ${REVIEW_LIMITS.titleMax} caracteres.` };
    const body = cleanReviewText(input.body, true);
    if (body.length < REVIEW_LIMITS.bodyMin) return { error: `Cuéntanos un poco más: el comentario necesita al menos ${REVIEW_LIMITS.bodyMin} caracteres.` };
    if (body.length > REVIEW_LIMITS.bodyMax) return { error: `El comentario admite hasta ${REVIEW_LIMITS.bodyMax} caracteres.` };
    return { value: { rating, title, body } };
}

/** «María S.»: nombre y la inicial del apellido, para no publicar el nombre completo del comprador. */
export function authorDisplayName(firstName: string | null | undefined, lastName: string | null | undefined): string {
    const first = cleanReviewText(firstName ?? '', false).split(' ')[0];
    const initial = cleanReviewText(lastName ?? '', false).charAt(0);
    if (!first) return 'Cliente';
    return initial ? `${first} ${initial.toLocaleUpperCase('es')}.` : first;
}

/** Promedio con un decimal y distribución por estrellas (índice 0 = 1 estrella). */
export function summarizeRatings(rows: ReadonlyArray<{ rating: number; count: number }>) {
    const distribution = [0, 0, 0, 0, 0];
    for (const row of rows) {
        const rating = Number(row.rating);
        if (Number.isInteger(rating) && rating >= 1 && rating <= 5) distribution[rating - 1] += Number(row.count) || 0;
    }
    const count = distribution.reduce((sum, value) => sum + value, 0);
    const total = distribution.reduce((sum, value, index) => sum + value * (index + 1), 0);
    return { count, average: count ? Math.round((total / count) * 10) / 10 : 0, distribution };
}
