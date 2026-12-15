import { createHash } from 'node:crypto';

/**
 * Límite de intentos (auditoría S5, ajustado en la revisión de la MR).
 *
 * - Inicio de sesión: cuenta solo los intentos fallidos, por usuario y origen. Así un tercero no bloquea a alguien solo
 *   con escribir su correo desde otra conexión. Un tope mayor por usuario frena un ataque repartido entre muchas IP.
 * - Registros: cuenta los intentos por correo, y los topes globales cuentan solo los registros creados. Una avalancha de
 *   datos inválidos no bloquea los registros reales.
 * - Restablecimiento y comprobantes: cuenta los intentos por correo o sesión.
 *
 * La tienda llama a la API desde su servidor, así que en esas peticiones el origen es el servidor de la tienda y el
 * límite queda efectivamente por usuario. En memoria: la API corre en un solo proceso; un reinicio vacía los contadores.
 */
export type CountOn = 'attempt' | 'failure' | 'success';
export type RateLimitRule = { name: string; key: (args: Record<string, any>, request: { authorization: string; ip: string }) => string | null; limit: number; windowMs: number; countOn: CountOn };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const lower = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null);
const fingerprint = (value: string) => (value ? createHash('sha256').update(value).digest('hex').slice(0, 24) : null);
const withIp = (value: string | null, ip: string) => (value ? `${value}|${ip || '-'}` : null);

const loginRules = (username: (args: Record<string, any>) => unknown, name: string): RateLimitRule[] => [
    { name: `${name}-ip`, key: (args, req) => withIp(lower(username(args)), req.ip), limit: 10, windowMs: 15 * MINUTE, countOn: 'failure' },
    { name, key: args => lower(username(args)), limit: 100, windowMs: HOUR, countOn: 'failure' },
];

export const RATE_LIMIT_RULES: Record<string, RateLimitRule[]> = {
    login: loginRules(args => args.username, 'login'),
    authenticate: loginRules(args => args.input?.native?.username, 'authenticate'),
    requestPasswordReset: [{ name: 'reset', key: args => lower(args.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' }],
    // ECOMM-189: pedir otro enlace de verificación. Por correo, para no inundar un buzón, y por origen, para no probar correos en masa.
    refreshCustomerVerification: [
        { name: 'verify-refresh', key: args => lower(args.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'verify-refresh-ip', key: (_args, req) => req.ip || '-', limit: 20, windowMs: HOUR, countOn: 'attempt' },
    ],
    // ECOMM-132: dashboard. Por correo y por origen, para no inundar un buzón ni probar correos en masa.
    requestAdministratorPasswordReset: [
        { name: 'admin-reset', key: args => lower(args.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'admin-reset-ip', key: (_args, req) => req.ip || '-', limit: 10, windowMs: HOUR, countOn: 'attempt' },
    ],
    resetAdministratorPassword: [{ name: 'admin-reset-token', key: (_args, req) => req.ip || '-', limit: 10, windowMs: 15 * MINUTE, countOn: 'failure' }],
    registerCustomerAccount: [
        { name: 'customer', key: args => lower(args.input?.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'customer-all', key: () => 'all', limit: 100, windowMs: HOUR, countOn: 'success' },
    ],
    registerSeller: [
        { name: 'seller', key: args => lower(args.input?.administrator?.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'seller-all-hour', key: () => 'all', limit: 20, windowMs: HOUR, countOn: 'success' },
        { name: 'seller-all-day', key: () => 'all', limit: 50, windowMs: 24 * HOUR, countOn: 'success' },
    ],
    // ECOMM-175 (auditoría B1): probar códigos de cupón. Cuenta los fallos por sesión del comprador y por origen.
    applyWorkshopCoupon: [
        { name: 'coupon', key: (_args, req) => fingerprint(req.authorization), limit: 10, windowMs: HOUR, countOn: 'failure' },
        { name: 'coupon-ip', key: (_args, req) => req.ip || '-', limit: 60, windowMs: HOUR, countOn: 'failure' },
    ],
    // Cada sesión de comprador: los reintentos legítimos (un rechazo, otro taller) caben de sobra.
    submitActiveOrderPaymentProof: [{ name: 'proof', key: (_args, req) => fingerprint(req.authorization), limit: 20, windowMs: HOUR, countOn: 'attempt' }],
    // ECOMM-228: cambiar la foto de perfil. Cada intento decodifica una imagen; 20 por hora y sesión sobran.
    updateActiveCustomerAvatar: [{ name: 'avatar', key: (_args, req) => fingerprint(req.authorization), limit: 20, windowMs: HOUR, countOn: 'attempt' }],
};

export const RATE_LIMIT_MESSAGE = 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';

/** ECOMM-192: con la espera conocida, el aviso dice cuántos minutos faltan (redondeado hacia arriba, mínimo 1). */
export function rateLimitMessage(retryAfterMs?: number | null): string {
    if (!retryAfterMs || retryAfterMs <= 0) return RATE_LIMIT_MESSAGE;
    const minutes = Math.max(1, Math.ceil(retryAfterMs / MINUTE));
    return `Demasiados intentos. Espera ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e inténtalo de nuevo.`;
}

/**
 * ECOMM-192: milisegundos hasta que una regla en su límite vuelve a tener lugar: cuando vence el intento que deja la
 * cuenta por debajo del límite. `times` son las horas de los intentos dentro de la ventana, de la más antigua a la última.
 */
export function waitForRule(times: number[], limit: number, windowMs: number, now: number): number {
    if (times.length < limit) return 0;
    const sorted = [...times].sort((a, b) => a - b);
    return Math.max(0, sorted[sorted.length - limit] + windowMs - now);
}

/** Un resultado de error de GraphQL (p. ej. `InvalidCredentialsError`) cuenta como fallo, igual que una excepción. */
export function isErrorResult(result: unknown): boolean {
    if (!result || typeof result !== 'object') return false;
    const value = result as { errorCode?: unknown; __typename?: unknown };
    return typeof value.errorCode === 'string' || (typeof value.__typename === 'string' && value.__typename.endsWith('Error'));
}

export type Reservation = { settle: (outcome: 'success' | 'failure') => void };

export class RateLimiter {
    private hits = new Map<string, number[]>();

    constructor(private maxKeys = 50_000) {}

    private recent(key: string, windowMs: number, now: number) {
        return (this.hits.get(key) ?? []).filter(at => now - at < windowMs);
    }

    /**
     * Revisa el límite y reserva un lugar en un mismo paso (revisión de la MR): Node lo ejecuta sin interrupciones, así
     * que una ráfaga de peticiones en paralelo no pasa toda antes de que se registre la primera. Devuelve `null` si alguna
     * regla ya está en su límite, o la reserva, que se confirma o se libera con `settle` al conocer el resultado.
     */
    reserve(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, now = Date.now()): Reservation | null {
        const slots: Array<{ id: string; at: number; countOn: CountOn; windowMs: number }> = [];
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            const key = rule.key(args, request);
            if (key === null) continue;
            const id = `${rule.name}:${key}`;
            if (this.recent(id, rule.windowMs, now).length >= rule.limit) return null;
            slots.push({ id, at: now, countOn: rule.countOn, windowMs: rule.windowMs });
        }
        for (const slot of slots) {
            // Revisión de la MR: se guardan solo los intentos de la ventana; así las claves globales no crecen sin fin.
            const times = [...this.recent(slot.id, slot.windowMs, now), slot.at];
            this.hits.delete(slot.id);
            this.hits.set(slot.id, times);
        }
        if (this.hits.size > this.maxKeys) this.prune(now);
        return { settle: outcome => {
            // Las reglas que cuentan solo fallos (o solo éxitos) liberan el lugar si el resultado fue el otro.
            for (const slot of slots) {
                if (slot.countOn === 'attempt' || slot.countOn === outcome) continue;
                const times = this.hits.get(slot.id);
                const index = times?.indexOf(slot.at) ?? -1;
                if (times && index >= 0) times.splice(index, 1);
            }
        } };
    }

    /** ECOMM-192: espera hasta el próximo intento admitido, en milisegundos (0 si ninguna regla está en su límite). */
    retryAfter(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, now = Date.now()): number {
        let wait = 0;
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            const key = rule.key(args, request);
            if (key === null) continue;
            wait = Math.max(wait, waitForRule(this.recent(`${rule.name}:${key}`, rule.windowMs, now), rule.limit, rule.windowMs, now));
        }
        return wait;
    }

    /** Quita las claves sin intentos recientes y, si aún sobran, las más antiguas (el Map conserva el orden de uso). */
    private prune(now: number) {
        for (const [key, times] of this.hits) if (!times.some(at => now - at < 24 * HOUR)) this.hits.delete(key);
        for (const key of this.hits.keys()) {
            if (this.hits.size <= this.maxKeys) break;
            this.hits.delete(key);
        }
    }
}
