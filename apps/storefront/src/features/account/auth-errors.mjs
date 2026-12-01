/**
 * ECOMM-170: clave de `Errors` para un error de Vendure al cambiar la contraseña o el correo, o al restablecer la
 * contraseña. Vendure responde en inglés («The provided credentials are invalid»); la tienda muestra el texto en el
 * idioma del cliente. Un código desconocido usa el mensaje genérico.
 */
const KEYS = {
    INVALID_CREDENTIALS_ERROR: 'currentPasswordInvalid',
    PASSWORD_VALIDATION_ERROR: 'passwordInvalid',
    PASSWORD_RESET_TOKEN_INVALID_ERROR: 'resetTokenInvalid',
    PASSWORD_RESET_TOKEN_EXPIRED_ERROR: 'resetTokenExpired',
    EMAIL_ADDRESS_CONFLICT_ERROR: 'emailConflict',
};

/** @param {string | null | undefined} code */
export function authErrorKey(code) {
    return (code && KEYS[code]) || 'unexpectedError';
}

/** El servidor rechaza cambiar los datos personales con una compra en proceso (ECOMM-170). */
export function isProfileLockedError(message) {
    return typeof message === 'string' && message.includes('compra en proceso');
}
