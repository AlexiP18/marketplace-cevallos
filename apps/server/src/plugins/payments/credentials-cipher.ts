import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Cifrado simétrico (AES-256-GCM) de credenciales de pago en reposo. La clave llega desde
 * `vendure-config.ts` (PAYMENT_CREDENTIALS_KEY); nunca se guarda junto a los datos.
 */
export class CredentialsCipher {
    private readonly key: Buffer;

    constructor(key: Buffer) {
        if (key.length !== 32) throw new Error('La clave de credenciales de pago debe tener 32 bytes.');
        this.key = key;
    }

    /** Acepta la clave en base64 (44 caracteres) o hexadecimal (64 caracteres). */
    static fromSetting(value: string) {
        const text = value.trim();
        const key = /^[0-9a-f]{64}$/i.test(text) ? Buffer.from(text, 'hex') : Buffer.from(text, 'base64');
        return new CredentialsCipher(key);
    }

    /** Solo para desarrollo: clave fija derivada de un texto, para no exigir configuración local. */
    static forDevelopment() {
        return new CredentialsCipher(createHash('sha256').update('vendure-prueba-dev-only-payment-credentials').digest());
    }

    encrypt(plain: string) {
        const iv = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', this.key, iv);
        const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
        return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join(':');
    }

    decrypt(payload: string) {
        const [version, iv, tag, data] = payload.split(':');
        if (version !== 'v1' || !iv || !tag || !data) throw new Error('Credencial cifrada con un formato desconocido.');
        const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64'));
        decipher.setAuthTag(Buffer.from(tag, 'base64'));
        return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
    }
}
