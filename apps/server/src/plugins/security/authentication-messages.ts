/**
 * ECOMM-148: mensajes en español de los errores de autenticación que Vendure solo trae en inglés. El dashboard y la
 * tienda piden la API con `languageCode=es`; sin estas claves, el login mostraba «The provided credentials are invalid».
 * Las claves son los códigos de `ErrorResult` (`errorResult.<CÓDIGO>` en el I18nService de Vendure).
 */
export const AUTHENTICATION_MESSAGES_ES: Record<string, string> = {
    INVALID_CREDENTIALS_ERROR: 'El correo o la contraseña no son correctos.',
    NOT_VERIFIED_ERROR: 'Verifica tu correo electrónico antes de iniciar sesión.',
    MISSING_PASSWORD_ERROR: 'Ingresa una contraseña.',
    PASSWORD_VALIDATION_ERROR: 'La contraseña no cumple los requisitos.',
    PASSWORD_ALREADY_SET_ERROR: 'La contraseña ya se definió durante el registro.',
    PASSWORD_RESET_TOKEN_EXPIRED_ERROR: 'El enlace para restablecer la contraseña venció. Solicita uno nuevo.',
    PASSWORD_RESET_TOKEN_INVALID_ERROR: 'El enlace para restablecer la contraseña no es válido. Solicita uno nuevo.',
    VERIFICATION_TOKEN_EXPIRED_ERROR: 'El enlace de verificación venció. Solicita uno nuevo.',
    VERIFICATION_TOKEN_INVALID_ERROR: 'El enlace de verificación no es válido. Solicita uno nuevo.',
};
