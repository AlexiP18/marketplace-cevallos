/**
 * Cédula (10 dígitos) o RUC (13 dígitos) de Ecuador (ECOMM-82): provincia 01 a 24 o 30, tercer dígito según el tipo y
 * dígito verificador (módulo 10 u 11). Es una ayuda del formulario: el servidor repite la validación y decide.
 * Sin dependencias (probado en tests/account).
 */
export type EcuadorIdError = 'format' | 'province' | 'thirdDigit' | 'verifier' | 'establishment';
export type EcuadorIdResult = {valid: true; kind: 'cedula' | 'ruc'; value: string} | {valid: false; error: EcuadorIdError};

/** Solo dígitos, como máximo 13, mientras se escribe. */
export function formatEcuadorId(value: string): string {
    return value.replace(/\D/g, '').slice(0, 13);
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

export function validateEcuadorId(input: string): EcuadorIdResult {
    const value = input.replace(/[\s.-]/g, '');
    if (!/^\d{10}$|^\d{13}$/.test(value)) return {valid: false, error: 'format'};
    const province = Number(value.slice(0, 2));
    if ((province < 1 || province > 24) && province !== 30) return {valid: false, error: 'province'};
    const third = Number(value[2]);
    if (value.length === 10) {
        if (third > 5) return {valid: false, error: 'thirdDigit'};
        return moduloTen(value) === Number(value[9]) ? {valid: true, kind: 'cedula', value} : {valid: false, error: 'verifier'};
    }
    if (third <= 5) {
        if (value.slice(10) === '000') return {valid: false, error: 'establishment'};
        return moduloTen(value) === Number(value[9]) ? {valid: true, kind: 'ruc', value} : {valid: false, error: 'verifier'};
    }
    if (third === 6) {
        if (value.slice(9) === '0000') return {valid: false, error: 'establishment'};
        return moduloEleven(value, [3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[8]) ? {valid: true, kind: 'ruc', value} : {valid: false, error: 'verifier'};
    }
    if (third === 9) {
        if (value.slice(10) === '000') return {valid: false, error: 'establishment'};
        return moduloEleven(value, [4, 3, 2, 7, 6, 5, 4, 3, 2]) === Number(value[9]) ? {valid: true, kind: 'ruc', value} : {valid: false, error: 'verifier'};
    }
    return {valid: false, error: 'thirdDigit'};
}

/** Código de error para traducir, o null si está vacío (el campo es opcional) o es válido. */
export function ecuadorIdErrorCode(value: string): EcuadorIdError | null {
    if (!value.trim()) return null;
    const result = validateEcuadorId(value);
    return result.valid ? null : result.error;
}
