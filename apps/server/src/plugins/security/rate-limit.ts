import { createHash } from 'node:crypto';

/**
 * Límite de intentos (auditoría S5). La tienda llama a la API desde su servidor, así que la IP del cliente no sirve como
 * clave: se cuenta por identificador (correo, usuario o sesión) y con topes globales para los registros, que crean
 * cuentas, canales y correos. En memoria: la API corre en un solo proceso; un reinicio vacía los contadores.
 */
export type RateLimitRule = { name: string; key: (args: Record<string, any>, authorization: string) => string | null; limit: number; windowMs: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const lower = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null);
const fingerprint = (value: string) => (value ? createHash('sha256').update(value).digest('hex').slice(0, 24) : null);

export const RATE_LIMIT_RULES: Record<string, RateLimitRule[]> = {
    login: [{ name: 'login', key: args => lower(args.username), limit: 10, windowMs: 15 * MINUTE }],
    authenticate: [{ name: 'authenticate', key: args => lower(args.input?.native?.username), limit: 10, windowMs: 15 * MINUTE }],
    requestPasswordReset: [{ name: 'reset', key: args => lower(args.emailAddress), limit: 3, windowMs: HOUR }],
    registerCustomerAccount: [
        { name: 'customer', key: args => lower(args.input?.emailAddress), limit: 3, windowMs: HOUR },
        { name: 'customer-all', key: () => 'all', limit: 100, windowMs: HOUR },
    ],
    registerSeller: [
        { name: 'seller', key: args => lower(args.input?.administrator?.emailAddress), limit: 3, windowMs: HOUR },
        { name: 'seller-all-hour', key: () => 'all', limit: 20, windowMs: HOUR },
        { name: 'seller-all-day', key: () => 'all', limit: 50, windowMs: 24 * HOUR },
    ],
    // Cada sesión de comprador: los reintentos legítimos (un rechazo, otro taller) caben de sobra.
    submitActiveOrderPaymentProof: [{ name: 'proof', key: (_args, authorization) => fingerprint(authorization), limit: 20, windowMs: HOUR }],
};

export const RATE_LIMIT_MESSAGE = 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';

export class RateLimiter {
    private hits = new Map<string, number[]>();

    constructor(private maxKeys = 50_000) {}

    /** Registra un intento; `false` si ya se llegó al límite en la ventana. */
    hit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
        const recent = (this.hits.get(key) ?? []).filter(at => now - at < windowMs);
        if (recent.length >= limit) {
            this.hits.set(key, recent);
            return false;
        }
        recent.push(now);
        this.hits.delete(key);
        this.hits.set(key, recent);
        if (this.hits.size > this.maxKeys) this.prune(now);
        return true;
    }

    /** Quita las claves sin intentos recientes y, si aún sobran, las más antiguas (el Map conserva el orden de uso). */
    private prune(now: number) {
        for (const [key, times] of this.hits) if (!times.some(at => now - at < 24 * HOUR)) this.hits.delete(key);
        for (const key of this.hits.keys()) {
            if (this.hits.size <= this.maxKeys) break;
            this.hits.delete(key);
        }
    }

    /** Aplica las reglas de una operación; devuelve `false` si alguna se excede. */
    allow(field: string, args: Record<string, any>, authorization: string, now = Date.now()): boolean {
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            const key = rule.key(args, authorization);
            if (key && !this.hit(`${rule.name}:${key}`, rule.limit, rule.windowMs, now)) return false;
        }
        return true;
    }
}
