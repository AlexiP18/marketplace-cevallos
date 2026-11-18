import type { CredentialsCipher } from '../payments/credentials-cipher';

export const MEDIA_OPTIONS = Symbol('MEDIA_OPTIONS');

export type MediaOptions = {
    /** Carpeta raíz en Cloudinary, también en las cuentas de los talleres (`calzarte` o `calzarte-dev`). */
    folder: string;
    /** Cloud name de la cuenta del sistema (CLOUDINARY_URL): un taller no puede conectar esa misma cuenta. */
    systemCloudName?: string;
    /** Cifrado de credenciales (PAYMENT_CREDENTIALS_KEY); sin él no se pueden conectar cuentas de talleres. */
    credentials?: CredentialsCipher;
    /** Para pruebas. */
    fetch?: typeof fetch;
};
