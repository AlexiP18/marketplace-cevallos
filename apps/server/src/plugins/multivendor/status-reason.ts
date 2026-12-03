/**
 * ECOMM-137: motivo del rechazo o de la suspensión de un taller. Módulo puro: lo usan el servicio (autoridad) y el
 * modal del dashboard. El taller lo lee en su correo y al intentar entrar, así que debe explicar qué corregir.
 */
export const STATUS_REASON_LIMITS = { min: 10, max: 1000 } as const;

/** Motivo normalizado o el error, en español. */
export function validateStatusReason(value: string | null | undefined): { value: string } | { error: string } {
    const text = (value ?? '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < STATUS_REASON_LIMITS.min) return { error: `Escribe el motivo (al menos ${STATUS_REASON_LIMITS.min} caracteres): el taller lo recibe por correo.` };
    if (text.length > STATUS_REASON_LIMITS.max) return { error: `El motivo admite hasta ${STATUS_REASON_LIMITS.max} caracteres.` };
    return { value: text };
}
