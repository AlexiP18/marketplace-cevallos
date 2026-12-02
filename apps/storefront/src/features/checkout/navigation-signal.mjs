/**
 * ECOMM-177: una acción del servidor que termina con `redirect()` rechaza su promesa en el cliente con un error
 * «NEXT_REDIRECT» (o «NEXT_HTTP_ERROR_FALLBACK» con `notFound()`) mientras el router de Next.js ya navega. No es un
 * fallo y no debe mostrarse en el panel como mensaje de error.
 * @param {unknown} error
 * @returns {boolean}
 */
export function isNavigationSignal(error) {
    if (!error || typeof error !== 'object') return false;
    const digest = /** @type {{digest?: unknown}} */ (error).digest;
    if (typeof digest === 'string' && /^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)/.test(digest)) return true;
    const message = /** @type {{message?: unknown}} */ (error).message;
    return typeof message === 'string' && /^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)\b/.test(message);
}
