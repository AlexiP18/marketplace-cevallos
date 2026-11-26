/**
 * ECOMM-133: campos del comprobante que faltan o no cumplen, en el orden del formulario. Son las mismas reglas que
 * valida el servidor (`validatePaymentProof`): archivo, referencia de 3 a 100 caracteres y entidad de 3 a 150.
 */
export function proofProblems(proof) {
    const problems = [];
    if (!proof?.file) problems.push('file');
    const reference = String(proof?.reference ?? '').trim();
    if (reference.length < 3 || reference.length > 100) problems.push('reference');
    const institution = String(proof?.institution ?? '').trim();
    if (institution.length < 3 || institution.length > 150) problems.push('institution');
    return problems;
}
