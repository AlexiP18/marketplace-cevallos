/**
 * Billeteras digitales de Ecuador con las que un taller cobra: QR estático, enlace de pago que abre la app, o ambos
 * (ECOMM-84). Lista cerrada: añadir una billetera es añadir una entrada aquí (y sus textos, si la tienda los traduce).
 * Módulo puro: lo usan el servicio (autoridad) y el dashboard (validación previa).
 */
export const DIGITAL_WALLETS = [
    { code: 'DEUNA', name: 'DeUna' },
    { code: 'PEIGO', name: 'Peigo' },
] as const;

export type DigitalWalletCode = (typeof DIGITAL_WALLETS)[number]['code'];

/**
 * Dominios aceptados para el enlace de cobro de cada billetera (auditoría S11): un taller no puede mandar al comprador a
 * otro sitio desde el paso de pago. Incluye los subdominios. Revisar con enlaces reales si DeUna o Peigo cambian de dominio.
 */
export const WALLET_LINK_DOMAINS: Record<DigitalWalletCode, string[]> = {
    DEUNA: ['deuna.app', 'deuna.com.ec', 'deuna.ec', 'pichincha.com'],
    PEIGO: ['peigo.com.ec', 'peigo.app', 'peigo.com'],
};

/** Si el enlace (ya validado con `safePaymentUrl`) es de un dominio de esa billetera. */
export function isWalletLinkHost(wallet: DigitalWalletCode, url: string): boolean {
    const host = new URL(url).hostname.toLowerCase();
    return WALLET_LINK_DOMAINS[wallet].some(domain => host === domain || host.endsWith(`.${domain}`));
}
/** Cada entrada tiene QR, enlace de pago o los dos. Las entradas anteriores a ECOMM-84 solo tienen QR. */
export interface DigitalWalletEntry { wallet: DigitalWalletCode; qrAssetId?: string | null; paymentUrl?: string | null }

export function isDigitalWalletCode(value: unknown): value is DigitalWalletCode {
    return DIGITAL_WALLETS.some(wallet => wallet.code === value);
}

/**
 * Billeteras que el taller declara aceptar como modalidad de pago (ECOMM-95), en el orden de `DIGITAL_WALLETS` y sin
 * repetidas. Los perfiles anteriores no tienen la clave y se leen como lista vacía. El QR o el enlace de pago se
 * cargan aparte, en «Cobros» (`digitalWallets`); declarar una billetera no habilita el cobro por sí solo.
 */
export function declaredWallets(value: unknown): DigitalWalletCode[] {
    const codes = Array.isArray(value) ? value : [];
    return DIGITAL_WALLETS.map(wallet => wallet.code).filter(code => codes.includes(code));
}

export const PAYMENT_URL_MAX_LENGTH = 500;

export function digitalWalletName(code: string) {
    return DIGITAL_WALLETS.find(wallet => wallet.code === code)?.name ?? null;
}

/**
 * Enlace de pago seguro para mostrar al comprador: `https`, con dominio, sin usuario ni contraseña y de hasta 500
 * caracteres. Devuelve la URL normalizada, o null si no cumple. Los enlaces de DeUna y Peigo abren su app desde https.
 */
export function safePaymentUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw || raw.length > PAYMENT_URL_MAX_LENGTH) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) return null;
        return url.toString();
    } catch {
        return null;
    }
}
