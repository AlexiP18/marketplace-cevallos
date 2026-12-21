/**
 * ECOMM-245: códigos de error que cada página de acceso acepta en su dirección cuando vuelve de un formulario enviado
 * antes de que cargue React (ver `early-submit.ts`). Son claves de `Errors`, salvo `phoneNumberValidation`, que es de
 * `Auth`. La página muestra su propio mensaje para el código; cualquier otro valor de la dirección se ignora, así que
 * un enlace no puede escribir en la página.
 */
export const EARLY_ERRORS = {
    signIn: ['invalidCredentials', 'verifyEmailFirst', 'accountBlocked', 'accountSuspended', 'unexpectedError'],
    forgotPassword: ['emailRequired', 'failedPasswordReset', 'unexpectedError'],
    resetPassword: ['fieldsRequired', 'passwordsMismatch', 'currentPasswordInvalid', 'passwordInvalid', 'resetTokenInvalid', 'resetTokenExpired', 'emailConflict', 'unexpectedError'],
    register: ['emailPasswordRequired', 'passwordsMismatch', 'phoneRequired', 'phoneNumberValidation', 'ecuadorId.format', 'ecuadorId.province', 'ecuadorId.thirdDigit', 'ecuadorId.verifier', 'ecuadorId.establishment', 'passwordInvalid', 'emailConflict', 'unexpectedError'],
} as const;

export type EarlyErrorPage = keyof typeof EARLY_ERRORS;
export type EarlyError<P extends EarlyErrorPage> = (typeof EARLY_ERRORS)[P][number];

/** El código si la página lo acepta; si no, `undefined`. */
export function earlyError<P extends EarlyErrorPage>(page: P, value: unknown): EarlyError<P> | undefined {
    const codes: readonly string[] = EARLY_ERRORS[page];
    return typeof value === 'string' && codes.includes(value) ? value as EarlyError<P> : undefined;
}
