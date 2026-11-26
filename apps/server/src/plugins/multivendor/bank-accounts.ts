/**
 * ECOMM-134: clave para comparar cuentas bancarias de talleres. La institución sin mayúsculas, tildes ni espacios de
 * más, y el número sin separadores ni ceros a la izquierda: «0012-345» y «12345» son la misma cuenta.
 */
export function bankAccountKey(account: { bankName: string; accountNumber: string }) {
    const bank = account.bankName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const number = account.accountNumber.replace(/[^0-9a-z]/gi, '').toUpperCase().replace(/^0+(?=.)/, '');
    return `${bank}|${number}`;
}

/**
 * ECOMM-136: clave para comparar el N.° de calificación artesanal JNDA. Sin mayúsculas, espacios ni separadores:
 * «JNDA-0123 45» y «jnda012345» son la misma calificación. Vacío si no hay número.
 */
export function jndaKey(value: string | null | undefined) {
    return (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^0-9a-z]/gi, '').toUpperCase();
}
