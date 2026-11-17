/**
 * Cédula (10 dígitos) o RUC (13 dígitos) de Ecuador, con las reglas del Registro Civil y del SRI (ECOMM-82):
 * provincia 01 a 24 o 30, tercer dígito según el tipo y dígito verificador (módulo 10 o 11).
 * Módulo puro: lo usan el campo del cliente, la compra mayorista y las pruebas.
 */
export type EcuadorIdError = 'format' | 'province' | 'thirdDigit' | 'verifier' | 'establishment';
export type EcuadorIdKind = 'cedula' | 'ruc';
export type EcuadorIdResult = { valid: true; kind: EcuadorIdKind; value: string } | { valid: false; error: EcuadorIdError };

export const ECUADOR_ID_MESSAGES: Readonly<Record<EcuadorIdError, string>> = {
    format: 'La cédula tiene 10 dígitos y el RUC 13.',
    province: 'Los dos primeros dígitos deben ser una provincia del Ecuador (01 a 24, o 30).',
    thirdDigit: 'El tercer dígito no corresponde a una cédula o un RUC válidos.',
    verifier: 'El dígito verificador no coincide: revisa el número.',
    establishment: 'El RUC debe terminar en el número de establecimiento (por ejemplo 001).',
};

/** Quita espacios, puntos y guiones que el cliente suele escribir. */
export function cleanEcuadorId(value: string): string {
    return value.replace(/[\s.-]/g, '');
}

function moduloTen(digits: string): number {
    const sum = [2, 1, 2, 1, 2, 1, 2, 1, 2].reduce((total, coefficient, index) => {
        const product = Number(digits[index]) * coefficient;
        return total + (product >= 10 ? product - 9 : product);
    }, 0);
    return (10 - (sum % 10)) % 10;
}

function moduloEleven(digits: string, coefficients: number[]): number {
    const remainder = coefficients.reduce((total, coefficient, index) => total + Number(digits[index]) * coefficient, 0) % 11;
    return remainder === 0 ? 0 : 11 - remainder;
}

export function validateEcuadorId(input: unknown): EcuadorIdResult {
    if (typeof input !== 'string') return { valid: false, error: 'format' };
    const value = cleanEcuadorId(input.trim());
    if (!/^\d{10}$|^\d{13}$/.test(value)) return { valid: false, error: 'format' };
    const province = Number(value.slice(0, 2));
    if ((province < 1 || province > 24) && province !== 30) return { valid: false, error: 'province' };
    const third = Number(value[2]);

    if (value.length === 10) {
        if (third > 5) return { valid: false, error: 'thirdDigit' };
        return moduloTen(value) === Number(value[9]) ? { valid: true, kind: 'cedula', value } : { valid: false, error: 'verifier' };
    }
    if (third <= 5) {
        if (value.slice(10) === '000') return { valid: false, error: 'establishment' };
        return moduloTen(value) === Number(value[9]) ? { valid: true, kind: 'ruc', value } : { valid: false, error: 'verifier' };
    }
    if (third === 6) {
        if (value.slice(9) === '0000') return { valid: false, error: 'establishment' };
        return moduloEleven(value, [3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[8]) ? { valid: true, kind: 'ruc', value } : { valid: false, error: 'verifier' };
    }
    if (third === 9) {
        if (value.slice(10) === '000') return { valid: false, error: 'establishment' };
        return moduloEleven(value, [4, 3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[9]) ? { valid: true, kind: 'ruc', value } : { valid: false, error: 'verifier' };
    }
    return { valid: false, error: 'thirdDigit' };
}

/** Mensaje de error para el cliente, o `undefined` si el valor es válido o está vacío (el campo es opcional). */
export function ecuadorIdError(value: unknown): string | undefined {
    if (value == null || (typeof value === 'string' && !value.trim())) return undefined;
    const result = validateEcuadorId(value);
    return result.valid ? undefined : `Cédula o RUC no válido. ${ECUADOR_ID_MESSAGES[result.error]}`;
}
