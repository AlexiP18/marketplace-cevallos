import { randomUUID } from 'node:crypto';
import { Logger } from '@vendure/core';
import { RATE_LIMIT_RULES, RateLimiter, waitForRule, type CountOn, type Reservation } from './rate-limit';

/** Lo mínimo de un cliente de Redis (ioredis) que usa el límite. */
export type RateLimitRedis = {
    eval(script: string, keys: number, ...args: Array<string | number>): Promise<unknown>;
    zrem(key: string, member: string): Promise<unknown>;
};

/**
 * Revisa todas las reglas y, si ninguna está en su límite, registra el intento en todas: en un solo paso, sin que otra
 * petición se cuele entre la revisión y el registro. Cada regla es un sorted set con la hora de cada intento.
 * ARGV: hora actual, id del intento y, por cada clave, su ventana (ms) y su límite.
 */
const RESERVE_SCRIPT = `
local now = tonumber(ARGV[1])
for i, key in ipairs(KEYS) do
  local window = tonumber(ARGV[1 + i * 2])
  local limit = tonumber(ARGV[2 + i * 2])
  redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
  if redis.call('ZCARD', key) >= limit then return 0 end
end
for i, key in ipairs(KEYS) do
  redis.call('ZADD', key, now, ARGV[2])
  redis.call('PEXPIRE', key, tonumber(ARGV[1 + i * 2]))
end
return 1`;

/**
 * ECOMM-192: horas de los intentos vigentes de cada clave, para calcular la espera cuando el límite rechaza. Solo lee.
 * ARGV: hora actual y, por cada clave, su ventana (ms). Devuelve una lista de listas de horas.
 */
const RECENT_SCRIPT = `
local now = tonumber(ARGV[1])
local result = {}
for i, key in ipairs(KEYS) do
  local window = tonumber(ARGV[1 + i])
  result[i] = redis.call('ZRANGEBYSCORE', key, '(' .. (now - window), '+inf', 'WITHSCORES')
end
return result`;

/**
 * ECOMM-176 (auditoría N3): límite de intentos guardado en Redis, compartido por todos los procesos de la API y que no se
 * pierde al reiniciar. Mismas reglas que el límite en memoria (`RATE_LIMIT_RULES`). Si Redis no responde, se usa el
 * límite en memoria para no dejar la API sin protección ni caída.
 */
export class RedisRateLimiter {
    private fallback = new RateLimiter();
    private warned = false;

    constructor(private redis: RateLimitRedis, private prefix: string) {}

    async reserve(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, now = Date.now()): Promise<Reservation | null> {
        const slots: Array<{ key: string; countOn: CountOn; windowMs: number; limit: number }> = [];
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            const key = rule.key(args, request);
            if (key !== null) slots.push({ key: `${this.prefix}:rate-limit:${rule.name}:${key}`, countOn: rule.countOn, windowMs: rule.windowMs, limit: rule.limit });
        }
        if (!slots.length) return { settle: () => undefined };
        const member = `${now}:${randomUUID()}`;
        try {
            const allowed = await this.redis.eval(RESERVE_SCRIPT, slots.length, ...slots.map(slot => slot.key), now, member, ...slots.flatMap(slot => [slot.windowMs, slot.limit]));
            if (Number(allowed) !== 1) return null;
        } catch (error) {
            if (!this.warned) {
                this.warned = true;
                Logger.warn(`Límite de intentos sin Redis (se usa el de memoria): ${error instanceof Error ? error.message : String(error)}`, 'RateLimit');
            }
            return this.fallback.reserve(field, args, request, now);
        }
        this.warned = false;
        return { settle: outcome => {
            // Las reglas que cuentan solo fallos (o solo éxitos) liberan el lugar si el resultado fue el otro.
            for (const slot of slots) {
                if (slot.countOn === 'attempt' || slot.countOn === outcome) continue;
                void Promise.resolve(this.redis.zrem(slot.key, member)).catch(() => undefined);
            }
        } };
    }
    /** ECOMM-192: espera hasta el próximo intento admitido, en milisegundos. Si Redis no responde, usa el de memoria. */
    async retryAfter(field: string, args: Record<string, any>, request: { authorization: string; ip: string }, now = Date.now()): Promise<number> {
        const slots: Array<{ key: string; windowMs: number; limit: number }> = [];
        for (const rule of RATE_LIMIT_RULES[field] ?? []) {
            const key = rule.key(args, request);
            if (key !== null) slots.push({ key: `${this.prefix}:rate-limit:${rule.name}:${key}`, windowMs: rule.windowMs, limit: rule.limit });
        }
        if (!slots.length) return 0;
        try {
            const lists = await this.redis.eval(RECENT_SCRIPT, slots.length, ...slots.map(slot => slot.key), now, ...slots.map(slot => slot.windowMs));
            if (!Array.isArray(lists)) return 0;
            return slots.reduce((wait, slot, index) => {
                const flat = Array.isArray(lists[index]) ? (lists[index] as unknown[]) : [];
                const times = flat.filter((_, position) => position % 2 === 1).map(Number);
                return Math.max(wait, waitForRule(times, slot.limit, slot.windowMs, now));
            }, 0);
        } catch {
            return this.fallback.retryAfter(field, args, request, now);
        }
    }
}
