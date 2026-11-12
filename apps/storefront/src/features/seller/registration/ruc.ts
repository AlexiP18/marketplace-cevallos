export type RucErrorCode =
    | 'required'
    | 'length'
    | 'province'
    | 'establishment'
    | 'establishmentPublic'
    | 'naturalVerifier'
    | 'publicVerifier'
    | 'privateVerifier'
    | 'thirdDigit';
export type RucType = 'natural' | 'public' | 'private';
export type RucValidation = { valid: true; type: RucType } | { valid: false; error: RucErrorCode };

const NATURAL_COEFFICIENTS = [2, 1, 2, 1, 2, 1, 2, 1, 2];
const PUBLIC_COEFFICIENTS = [3, 2, 7, 6, 5, 4, 3, 2];
const PRIVATE_COEFFICIENTS = [4, 3, 2, 7, 6, 5, 4, 3, 2];

function moduloEleven(digits: string, coefficients: number[]) {
    const sum = coefficients.reduce((total, coefficient, index) => total + Number(digits[index]) * coefficient, 0);
    const remainder = sum % 11;
    return remainder === 0 ? 0 : 11 - remainder;
}

/**
 * Valida un RUC ecuatoriano de 13 dígitos según las reglas del SRI. Es una ayuda de formulario:
 * el backend repite la validación y es quien decide. Devuelve códigos para traducir el mensaje.
 *  - Provincia válida (01 a 24 o 30).
 *  - Persona natural (tercer dígito 0 a 5, cédula módulo 10).
 *  - Sociedad pública (tercer dígito 6, módulo 11) y privada (tercer dígito 9, módulo 11).
 */
export function validateEcuadorianRuc(ruc: string): RucValidation {
    if (!ruc || typeof ruc !== 'string') return { valid: false, error: 'required' };
    const clean = ruc.trim();
    if (!/^\d{13}$/.test(clean)) return { valid: false, error: 'length' };

    const province = Number(clean.slice(0, 2));
    if ((province < 1 || province > 24) && province !== 30) return { valid: false, error: 'province' };

    const third = Number(clean[2]);
    const establishment = clean.slice(10, 13);

    if (third <= 5) {
        if (establishment === '000') return { valid: false, error: 'establishment' };
        const sum = NATURAL_COEFFICIENTS.reduce((total, coefficient, index) => {
            let product = Number(clean[index]) * coefficient;
            if (product >= 10) product -= 9;
            return total + product;
        }, 0);
        return (10 - (sum % 10)) % 10 === Number(clean[9]) ? { valid: true, type: 'natural' } : { valid: false, error: 'naturalVerifier' };
    }
    if (third === 6) {
        if (clean.slice(9, 13) === '0000') return { valid: false, error: 'establishmentPublic' };
        return moduloEleven(clean, PUBLIC_COEFFICIENTS) === Number(clean[8]) ? { valid: true, type: 'public' } : { valid: false, error: 'publicVerifier' };
    }
    if (third === 9) {
        if (establishment === '000') return { valid: false, error: 'establishment' };
        return moduloEleven(clean, PRIVATE_COEFFICIENTS) === Number(clean[9]) ? { valid: true, type: 'private' } : { valid: false, error: 'privateVerifier' };
    }
    return { valid: false, error: 'thirdDigit' };
}

/** Formatea un celular ecuatoriano como "096 264 6958" con un máximo de 10 dígitos. */
export function formatEcuadorianMobile(value: string): string {
    if (!value) return '';
    const digits = value.replace(/\D/g, '').slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

export function slugify(text: string) {
    return text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
}
