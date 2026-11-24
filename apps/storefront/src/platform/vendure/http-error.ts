/** Respuesta HTTP fallida de la API de Vendure, con su código (ECOMM-115). El mensaje se mantiene como antes. */
export class VendureHttpError extends Error {
    constructor(public readonly status: number) {
        super(`HTTP error! status: ${status}`);
        this.name = 'VendureHttpError';
    }
}

/** La API rechazó el token (401 o 403): la sesión venció o se revocó. Otros errores no cuentan como «sin sesión». */
export function isRejectedSession(error: unknown) {
    return error instanceof VendureHttpError && (error.status === 401 || error.status === 403);
}
