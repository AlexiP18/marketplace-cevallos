/**
 * Enlaces de WhatsApp de la tienda (ECOMM-194). En producción abren `wa.me`: la app en el celular o WhatsApp Web.
 *
 * En desarrollo, los talleres y clientes de prueba tienen celulares inventados. Con
 * `NEXT_PUBLIC_WHATSAPP_URL=http://localhost:8026`, los enlaces abren la bandeja local (`npm run dev:whatsapp`), que
 * guarda y muestra el mensaje que recibiría ese número. Solo se acepta una dirección de la propia computadora: un
 * valor que apunte a otro equipo se ignora y el enlace sigue yendo a `wa.me`.
 */
export const WHATSAPP_URL = 'https://wa.me';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Base de los enlaces: la bandeja local si `override` apunta a esta computadora; si no, `wa.me`. */
export function whatsappBase(override) {
    const raw = String(override ?? '').trim();
    if (!raw) return WHATSAPP_URL;
    try {
        const url = new URL(raw);
        if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !LOCAL_HOSTS.has(url.hostname)) return WHATSAPP_URL;
        return url.origin;
    } catch {
        return WHATSAPP_URL;
    }
}

/**
 * Enlace al chat de `number` (internacional, sin «+»), con `message` ya escrito si se indica. El número lo valida
 * quien llama.
 */
export function whatsappHref(number, message, override = process.env.NEXT_PUBLIC_WHATSAPP_URL) {
    const base = `${whatsappBase(override)}/${number}`;
    return message === undefined ? base : `${base}?text=${encodeURIComponent(message)}`;
}
