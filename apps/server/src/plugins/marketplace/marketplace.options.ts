import type { ConnectionOptions } from 'bullmq';
import type { CredentialsCipher } from '../payments/credentials-cipher';

export const MARKETPLACE_OPTIONS = Symbol('MARKETPLACE_OPTIONS');
export type MarketplaceOptions = {
    /** Conexión bloqueante para Workers y QueueEvents (BullMQ exige maxRetriesPerRequest: null). */
    redis: ConnectionOptions;
    /** Conexión de productores (API) con fallo rápido; si falta se usa `redis`. */
    redisProducer?: ConnectionOptions; privateFiles: string; apiOrigin: string; queuePrefix: string; reservationTtlMinutes: number; workerRole?: 'all'|'admission'|'general';
    /** Cifrado de credenciales de pago de los talleres; sin él, el PayPal por taller queda deshabilitado. */
    paymentCredentials?: CredentialsCipher;
    /** Solo pruebas: sustituye fetch para hablar con PayPal. */
    fetch?: typeof fetch };
