/**
 * Billeteras digitales de Ecuador que un taller puede ofrecer mediante su código QR estático.
 * Lista cerrada: añadir una billetera es añadir una entrada aquí (y sus textos, si la tienda los traduce).
 */
export const DIGITAL_WALLETS = [
    { code: 'DEUNA', name: 'DeUna' },
    { code: 'PEIGO', name: 'Peigo' },
] as const;

export type DigitalWalletCode = (typeof DIGITAL_WALLETS)[number]['code'];
export interface DigitalWalletEntry { wallet: DigitalWalletCode; qrAssetId: string }

export function digitalWalletName(code: string) {
    return DIGITAL_WALLETS.find(wallet => wallet.code === code)?.name ?? null;
}
