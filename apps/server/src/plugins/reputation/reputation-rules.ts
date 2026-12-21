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
    PAGO_RECHAZADO: 'Rechazó un pago válido del comprador',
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
/** ECOMM-173: el GAD Cevallos suspendió la cuenta al decidir un reporte. */
export const CUSTOMER_SUSPENDED_CODE = 'CUSTOMER_SUSPENDED';
export const CUSTOMER_BLOCKED_MESSAGE = 'Tu cuenta acumuló 3 strikes y está bloqueada. Acércate al GAD Cevallos para revisar tu caso.';

// ---------- Casos que decide el GAD Cevallos (ECOMM-173) ----------

/** REPORT: un taller reporta a un cliente al rechazar su pago. CLAIM: un cliente reclama a un taller. */
export type CaseKind = 'REPORT' | 'CLAIM';
export type CaseStatus = 'OPEN' | 'DECIDED';
export type CaseDecision = 'KEEP_STRIKE' | 'SUSPEND_ACCOUNT' | 'ANNUL_STRIKE' | 'SELLER_STRIKE' | 'DISMISS';

/** Decisiones del GAD Cevallos según el tipo de caso. */
export const CASE_DECISIONS: Record<CaseKind, Record<string, string>> = {
    REPORT: {
        KEEP_STRIKE: 'Mantener el strike del taller',
        SUSPEND_ACCOUNT: 'Suspender la cuenta del cliente',
        ANNUL_STRIKE: 'Anular el strike: el cliente no tuvo la culpa',
    },
    CLAIM: {
        SELLER_STRIKE: 'Dar la razón al cliente y registrar un strike al taller',
        DISMISS: 'Desestimar el reclamo',
    },
};

export function isCaseDecision(kind: CaseKind, decision: unknown): decision is CaseDecision {
    return typeof decision === 'string' && Object.prototype.hasOwnProperty.call(CASE_DECISIONS[kind] ?? {}, decision);
}

/** Motivos del reclamo de un cliente a un taller. */
export const CLAIM_CATEGORIES = {
    PAGO_RECHAZADO: 'El taller rechazó un pago válido',
    STRIKE_INJUSTO: 'El strike del taller es injusto',
    PEDIDO_NO_ENTREGADO: 'No recibí el pedido o llegó fuera de plazo',
    PRODUCTO_DISTINTO: 'El producto es distinto al publicado o defectuoso',
    COBRO_INDEBIDO: 'Cobro indebido o precio distinto al publicado',
    TRATO_INADECUADO: 'Trato inadecuado',
    OTRO: 'Otro motivo',
} as const;

export function isClaimCategory(code: unknown): code is keyof typeof CLAIM_CATEGORIES {
    return typeof code === 'string' && Object.prototype.hasOwnProperty.call(CLAIM_CATEGORIES, code);
}

export function claimCategoryLabel(code: string): string {
    return (CLAIM_CATEGORIES as Record<string, string>)[code] ?? code;
}

/** Motivo del strike al taller cuando el GAD Cevallos da la razón al cliente. */
export function sellerCategoryForClaim(code: string): keyof typeof SELLER_STRIKE_CATEGORIES {
    switch (code) {
        case 'PAGO_RECHAZADO': case 'STRIKE_INJUSTO': return 'PAGO_RECHAZADO';
        case 'PEDIDO_NO_ENTREGADO': case 'PRODUCTO_DISTINTO': case 'COBRO_INDEBIDO': case 'TRATO_INADECUADO': return code;
        default: return 'OTRO';
    }
}

/** Un cliente queda bloqueado con 3 strikes vigentes o si el GAD Cevallos suspendió su cuenta. */
export function customerIsBlocked(activeStrikes: number, suspended: boolean): boolean {
    return suspended || reputationLevel(activeStrikes).blocked;
}

export const CUSTOMER_SUSPENDED_MESSAGE = 'El GAD Cevallos suspendió tu cuenta mientras revisa un reporte. Acércate al GAD Cevallos para revisar tu caso.';

/** ECOMM-246: línea de un pedido como la guarda la base; `quantity` ya incluye los pares cancelados. */
export type CaseLineRow = { quantity: number; listPrice: number; listPriceIncludesTax: boolean; taxLines: Array<{ taxRate: number }> | null; adjustments: Array<{ type: string; amount: number }> | null };

const gross = (price: number, includesTax: boolean, taxLines: CaseLineRow['taxLines']) =>
    includesTax ? price : Math.round(price * (1 + (taxLines ?? []).reduce((sum, line) => sum + line.taxRate, 0) / 100));

/**
 * Importes de un pedido tal como se compró. Al liberar la reserva, Vendure deja el pedido en 0 (cantidades, envío y
 * total); los precios de lista y los descuentos se conservan, así que con ellos se vuelve a armar. `total` es el que se
 * guardó al revisar el comprobante o el del pedido vigente; sin él, se calcula.
 */
export function caseOrderAmounts(lines: CaseLineRow[], shippingLines: Array<Pick<CaseLineRow, 'listPrice' | 'listPriceIncludesTax' | 'taxLines'>>, total: number | null) {
    const priced = lines.map(line => {
        const unitPrice = gross(line.listPrice, line.listPriceIncludesTax, line.taxLines);
        return { unitPrice, total: unitPrice * line.quantity };
    });
    const subtotal = priced.reduce((sum, line) => sum + line.total, 0);
    const shipping = shippingLines.reduce((sum, line) => sum + gross(line.listPrice, line.listPriceIncludesTax, line.taxLines), 0);
    const promotions = lines.flatMap(line => line.adjustments ?? []).filter(item => item.type === 'PROMOTION').reduce((sum, item) => sum + item.amount, 0);
    const paid = total ?? Math.max(0, subtotal + shipping + promotions);
    return { lines: priced, subtotal, shipping, discount: Math.max(0, subtotal + shipping - paid), total: paid };
}
