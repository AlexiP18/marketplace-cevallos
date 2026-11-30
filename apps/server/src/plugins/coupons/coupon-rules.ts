/**
 * ECOMM-157: cupones de descuento de un taller. Módulo puro: lo usan el servicio (autoridad) y el dashboard.
 * Cada cupón es una promoción de Vendure con la acción `products_percentage_discount` sobre las variantes del taller.
 */
export const COUPON_LIMITS = { percentMin: 1, percentMax: 90, codeMin: 4, codeMax: 30, productsMax: 50, usesMax: 10000 } as const;
export const COUPON_ACTION = 'products_percentage_discount';

export type CouponInput = { code: string; percent: number; productIds: string[]; endsAt?: string | null; usageLimit?: number | null; perCustomerUsageLimit?: number | null };

/** Código en mayúsculas, solo letras, números y guiones. */
export function normalizeCouponCode(value: string | null | undefined): string {
    return (value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

/** Datos del cupón normalizados, o el primer error en español. */
export function validateCoupon(input: CouponInput, now = new Date()): { value: Required<Omit<CouponInput, 'endsAt'>> & { endsAt: Date | null } } | { error: string } {
    const code = normalizeCouponCode(input.code);
    if (!new RegExp(`^[A-Z0-9][A-Z0-9-]{${COUPON_LIMITS.codeMin - 1},${COUPON_LIMITS.codeMax - 1}}$`).test(code)) {
        return { error: `El código lleva de ${COUPON_LIMITS.codeMin} a ${COUPON_LIMITS.codeMax} letras, números o guiones (por ejemplo, FERIA-10).` };
    }
    const percent = Number(input.percent);
    if (!Number.isInteger(percent) || percent < COUPON_LIMITS.percentMin || percent > COUPON_LIMITS.percentMax) {
        return { error: `El descuento va de ${COUPON_LIMITS.percentMin} % a ${COUPON_LIMITS.percentMax} %, en números enteros.` };
    }
    const productIds = [...new Set((input.productIds ?? []).map(String).filter(id => /^\d+$/.test(id)))];
    if (!productIds.length) return { error: 'Elige al menos un producto al que se aplica el cupón.' };
    if (productIds.length > COUPON_LIMITS.productsMax) return { error: `Un cupón admite hasta ${COUPON_LIMITS.productsMax} productos.` };
    let endsAt: Date | null = null;
    if (input.endsAt) {
        endsAt = new Date(input.endsAt);
        if (Number.isNaN(endsAt.getTime()) || endsAt <= now) return { error: 'La fecha de vencimiento debe ser futura.' };
    }
    const limit = (value: number | null | undefined, label: string) => {
        if (value == null || value === 0) return { ok: null as number | null };
        const number = Number(value);
        return Number.isInteger(number) && number >= 1 && number <= COUPON_LIMITS.usesMax ? { ok: number } : { error: `${label} va de 1 a ${COUPON_LIMITS.usesMax} (o vacío para sin límite).` };
    };
    const usage = limit(input.usageLimit, 'El número de usos');
    if ('error' in usage) return { error: usage.error! };
    const perCustomer = limit(input.perCustomerUsageLimit, 'Los usos por cliente');
    if ('error' in perCustomer) return { error: perCustomer.error! };
    return { value: { code, percent, productIds, endsAt, usageLimit: usage.ok as number, perCustomerUsageLimit: perCustomer.ok as number } };
}

/** Porcentaje y variantes de la acción guardada en la promoción. */
export function couponAction(actions: Array<{ code: string; args: Array<{ name: string; value: string }> }> | null | undefined): { percent: number; variantIds: string[] } | null {
    const action = actions?.find(item => item.code === COUPON_ACTION);
    if (!action) return null;
    const percent = Number(action.args.find(arg => arg.name === 'discount')?.value);
    let variantIds: string[] = [];
    try { variantIds = (JSON.parse(action.args.find(arg => arg.name === 'productVariantIds')?.value ?? '[]') as unknown[]).map(String); } catch { variantIds = []; }
    return { percent, variantIds };
}

/** Mensaje en español de los errores de Vendure al validar un cupón. */
export function couponErrorMessage(errorCode: string | undefined): string {
    if (errorCode === 'COUPON_CODE_EXPIRED_ERROR') return 'El cupón ya venció.';
    if (errorCode === 'COUPON_CODE_LIMIT_ERROR') return 'El cupón ya alcanzó su límite de usos.';
    return 'El cupón no es válido.';
}
