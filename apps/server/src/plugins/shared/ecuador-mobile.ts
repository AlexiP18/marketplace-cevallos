/**
 * Celular de Ecuador: 10 dígitos que empiezan con 09, guardado como `096 264 6958`.
 * Módulo puro (sin dependencias del backend) para validar los teléfonos de clientes (ECOMM-70).
 */
export const ECUADOR_MOBILE_FORMAT = /^09\d \d{3} \d{4}$/;

/** Devuelve el celular con formato `09X XXX XXXX`, o null si no es un celular de Ecuador válido. */
export function formatEcuadorMobile(value: string): string | null {
    const raw = value.trim();
    if (!/^[\d\s().-]+$/.test(raw)) return null;
    const digits = raw.replace(/\D/g, '');
    if (digits.length !== 10 || !digits.startsWith('09')) return null;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}
