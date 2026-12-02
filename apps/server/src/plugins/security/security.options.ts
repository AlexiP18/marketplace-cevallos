export const SECURITY_OPTIONS = Symbol('SECURITY_OPTIONS');
/** ECOMM-176 (auditoría N3): Redis para el límite de intentos; `prefix` separa las claves de cada entorno. */
export type RateLimitRedisOptions = { host: string; port: number; password?: string; prefix: string };
export type SecurityOptions = { secret: string; production: boolean; publicOrigin?: string; rateLimitRedis?: RateLimitRedisOptions };
