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

/**
 * Número para enlaces de WhatsApp (`593` + celular sin el 0), del primer celular válido de la lista; null si ninguno lo es.
 * Lo usan el pago al taller (ECOMM-123) y el contacto del taller de turno del envío comunitario (ECOMM-160).
 */
export function whatsappNumber(...values: Array<string | null | undefined>): string | null {
    const mobile = values.map(value => (value ? formatEcuadorMobile(value) : null)).find(Boolean);
    return mobile ? `593${mobile.replace(/\D/g, '').slice(1)}` : null;
}

/** ECOMM-203: teléfono fijo de Ecuador (9 dígitos, provincias 02 a 07), guardado como `03 274 1234`; null si no lo es. */
export function formatEcuadorLandline(value: string): string | null {
    const raw = value.trim();
    if (!/^[\d\s().-]+$/.test(raw)) return null;
    const digits = raw.replace(/\D/g, '');
    return /^0[2-7]\d{7}$/.test(digits) ? `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}` : null;
}

/**
 * ECOMM-203: máscara mientras se escribe. Un celular admite 10 dígitos y se agrupa `09X XXX XXXX`; un fijo admite 9 y
 * se agrupa `0X XXX XXXX`. Lo que sobra se descarta.
 */
export function maskEcuadorPhone(value: string, kind: 'mobile' | 'landline'): string {
    const digits = value.replace(/\D/g, '').slice(0, kind === 'mobile' ? 10 : 9);
    const groups = kind === 'mobile' ? [3, 3, 4] : [2, 3, 4];
    const parts: string[] = [];
    let index = 0;
    for (const size of groups) {
        if (index >= digits.length) break;
        parts.push(digits.slice(index, index + size));
        index += size;
    }
    return parts.join(' ');
}
