/**
 * ¿La identificación registrada es un RUC válido? Una cédula (10 dígitos) no basta para Mayorista B2B (ECOMM-117).
 * @param {string} identification
 * @param {(value: string) => {valid: boolean, kind?: string}} validate `validateEcuadorId`
 */
export function hasRegisteredRuc(identification, validate) {
    if (!identification) return false;
    const result = validate(identification);
    return result.valid === true && result.kind === 'ruc';
}
