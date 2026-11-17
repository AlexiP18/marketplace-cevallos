/** Reglas de presentación de las reseñas (ECOMM-78). Módulo puro, probado en tests/reviews. */
export type ReviewKind = 'PRODUCT' | 'WORKSHOP';
export const REVIEW_LIMITS = {titleMax: 120, bodyMin: 10, bodyMax: 2000, pageSize: 5} as const;

/** Relleno de cada una de las 5 estrellas para un promedio, redondeado a media estrella. */
export function starFill(average: number): Array<'full' | 'half' | 'empty'> {
    const rounded = Math.round(Math.max(0, Math.min(5, Number(average) || 0)) * 2) / 2;
    return [1, 2, 3, 4, 5].map(star => (rounded >= star ? 'full' : rounded >= star - 0.5 ? 'half' : 'empty'));
}

/** Porcentaje de cada barra de la distribución (5 a 1 estrellas). */
export function distributionRows(distribution: number[]) {
    const total = distribution.reduce((sum, value) => sum + value, 0);
    return [5, 4, 3, 2, 1].map(stars => {
        const count = distribution[stars - 1] ?? 0;
        return {stars, count, percent: total ? Math.round((count / total) * 100) : 0};
    });
}

/** Validación previa en el navegador; el servidor es la autoridad. */
export function reviewFormError(rating: number, body: string, title = ''): 'rating' | 'bodyShort' | 'bodyLong' | 'titleLong' | null {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'rating';
    if (title.trim().length > REVIEW_LIMITS.titleMax) return 'titleLong';
    const length = body.trim().length;
    if (length < REVIEW_LIMITS.bodyMin) return 'bodyShort';
    if (length > REVIEW_LIMITS.bodyMax) return 'bodyLong';
    return null;
}

export function reviewTag(kind: ReviewKind, key: string) {
    return `reviews-${kind.toLowerCase()}-${key}`;
}
