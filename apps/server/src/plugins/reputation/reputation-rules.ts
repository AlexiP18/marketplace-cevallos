/**
 * ECOMM-152: reputación del marketplace. Módulo puro: lo usan el servicio (autoridad), la API y el dashboard.
 *
 * - Un taller recibe strikes del GAD Cevallos (superadministrador). Con el tercero queda bloqueado y solo el GAD
 *   Cevallos le restituye el acceso.
 * - Un cliente recibe strikes de los talleres, por un pedido de ese taller. Pueden venir del mismo taller o de varios;
 *   el total siempre es 3 y con el tercero su cuenta queda bloqueada.
 */
export const MAX_STRIKES = 3;

export type StrikeTarget = 'SELLER' | 'CUSTOMER';
/** ACTIVE cuenta; ANNULLED fue un error (lo anuló el taller o el GAD); RESOLVED quedó atrás al restituir el acceso. */
export type StrikeStatus = 'ACTIVE' | 'ANNULLED' | 'RESOLVED';

export const STRIKE_TARGETS: readonly StrikeTarget[] = ['SELLER', 'CUSTOMER'];
export const STRIKE_STATUSES: readonly StrikeStatus[] = ['ACTIVE', 'ANNULLED', 'RESOLVED'];

/** Motivos por los que el GAD Cevallos registra un strike a un taller. */
export const SELLER_STRIKE_CATEGORIES = {
    PEDIDO_NO_ENTREGADO: 'Pedido no entregado o entregado fuera de plazo',
    PRODUCTO_DISTINTO: 'Producto distinto al publicado o defectuoso',
    COBRO_INDEBIDO: 'Cobro indebido o precio distinto al publicado',
    TRATO_INADECUADO: 'Trato inadecuado al comprador',
    INCUMPLIMIENTO_NORMAS: 'Incumplimiento de las normas del marketplace',
    OTRO: 'Otro motivo',
} as const;

/** Motivos por los que un taller registra un strike a un cliente. */
export const CUSTOMER_STRIKE_CATEGORIES = {
    NO_PAGO: 'Reservó y no pagó el pedido',
    COMPROBANTE_FALSO: 'Comprobante de pago falso o adulterado',
    NO_RETIRO: 'No recibió o no retiró el pedido',
    TRATO_INADECUADO: 'Trato inadecuado al taller',
    OTRO: 'Otro motivo',
} as const;

const CATEGORIES: Record<StrikeTarget, Record<string, string>> = { SELLER: SELLER_STRIKE_CATEGORIES, CUSTOMER: CUSTOMER_STRIKE_CATEGORIES };

export function strikeCategories(target: StrikeTarget): Array<{ code: string; label: string }> {
    return Object.entries(CATEGORIES[target]).map(([code, label]) => ({ code, label }));
}

export function strikeCategoryLabel(target: StrikeTarget, code: string): string {
    return CATEGORIES[target]?.[code] ?? code;
}

export function isStrikeCategory(target: StrikeTarget, code: unknown): code is string {
    return typeof code === 'string' && Object.prototype.hasOwnProperty.call(CATEGORIES[target] ?? {}, code);
}

export const STRIKE_TEXT_LIMITS = { min: 10, max: 1000 } as const;

/**
 * Motivo de un strike, de su anulación o de la restitución, normalizado, o el error en español. El taller o el cliente
 * lo leen, así que debe explicar qué pasó.
 */
export function validateStrikeText(value: string | null | undefined, what = 'el motivo'): { value: string } | { error: string } {
    const text = (value ?? '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < STRIKE_TEXT_LIMITS.min) return { error: `Escribe ${what} (al menos ${STRIKE_TEXT_LIMITS.min} caracteres).` };
    if (text.length > STRIKE_TEXT_LIMITS.max) return { error: `El texto admite hasta ${STRIKE_TEXT_LIMITS.max} caracteres.` };
    return { value: text };
}

export interface ReputationLevel {
    active: number;
    max: number;
    remaining: number;
    blocked: boolean;
}

/** Nivel de reputación a partir de los strikes activos. */
export function reputationLevel(active: number): ReputationLevel {
    const count = Math.max(0, Math.floor(Number(active) || 0));
    return { active: count, max: MAX_STRIKES, remaining: Math.max(0, MAX_STRIKES - count), blocked: count >= MAX_STRIKES };
}

/**
 * Motivo del bloqueo de un taller, para su perfil y su correo: lista los strikes y le indica que se acerque al GAD
 * Cevallos.
 */
export function sellerBlockReason(strikes: Array<{ category: string; reason: string }>): string {
    const lines = strikes.map((strike, index) => `${index + 1}. ${strikeCategoryLabel('SELLER', strike.category)}: ${strike.reason}`);
    return [
        `Tu taller acumuló ${MAX_STRIKES} strikes y perdió el acceso al panel:`,
        ...lines,
        'Acércate al GAD Cevallos para aclarar los problemas. El GAD Cevallos decide si restituye el acceso.',
    ].join('\n');
}

/** Código que la estrategia de inicio de sesión de la tienda devuelve a un cliente bloqueado. */
export const CUSTOMER_BLOCKED_CODE = 'CUSTOMER_BLOCKED';
export const CUSTOMER_BLOCKED_MESSAGE = 'Tu cuenta acumuló 3 strikes y está bloqueada. Acércate al GAD Cevallos para revisar tu caso.';
