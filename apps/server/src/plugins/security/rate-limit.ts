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
    registerCustomerAccount: [
        { name: 'customer', key: args => lower(args.input?.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'customer-all', key: () => 'all', limit: 100, windowMs: HOUR, countOn: 'success' },
    ],
    registerSeller: [
        { name: 'seller', key: args => lower(args.input?.administrator?.emailAddress), limit: 3, windowMs: HOUR, countOn: 'attempt' },
        { name: 'seller-all-hour', key: () => 'all', limit: 20, windowMs: HOUR, countOn: 'success' },
        { name: 'seller-all-day', key: () => 'all', limit: 50, windowMs: 24 * HOUR, countOn: 'success' },
    ],
    // Cada sesión de comprador: los reintentos legítimos (un rechazo, otro taller) caben de sobra.
    submitActiveOrderPaymentProof: [{ name: 'proof', key: (_args, req) => fingerprint(req.authorization), limit: 20, windowMs: HOUR, countOn: 'attempt' }],
};

export const RATE_LIMIT_MESSAGE = 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';

/** Un resultado de error de GraphQL (p. ej. `InvalidCredentialsError`) cuenta como fallo, igual que una excepción. */
export function isErrorResult(result: unknown): boolean {
    if (!result || typeof result !== 'object') return false;
    const value = result as { errorCode?: unknown; __typename?: unknown };
    return typeof value.errorCode === 'string' || (typeof value.__typename === 'string' && value.__typename.endsWith('Error'));
}

export class RateLimiter {
    private hits = new Map<string, number[]>();

    constructor(private maxKeys = 50_000) {}

    private recent(key: string, windowMs: number, now: number) {
        return (this.hits.get(key) ?? []).filter(at => now - at < windowMs);
    }

    /** Las claves de la operación que ya llegaron a su límite: si hay alguna, la petición se rechaza antes de ejecutarse. */
    blocked(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, now = Date.now()): boolean {
        return (RATE_LIMIT_RULES[field] ?? []).some(rule => {
            const key = rule.key(args, request);
            return key !== null && this.recent(`${rule.name}:${key}`, rule.windowMs, now).length >= rule.limit;
        });
    }

    /** Registra el resultado de la operación en las reglas que cuentan ese resultado. */
    record(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, outcome: 'success' | 'failure', now = Date.now()) {
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            if (rule.countOn !== 'attempt' && rule.countOn !== outcome) continue;
            const key = rule.key(args, request);
            if (key === null) continue;
            const id = `${rule.name}:${key}`;
            const times = [...this.recent(id, rule.windowMs, now), now];
            this.hits.delete(id);
            this.hits.set(id, times);
        }
        if (this.hits.size > this.maxKeys) this.prune(now);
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
