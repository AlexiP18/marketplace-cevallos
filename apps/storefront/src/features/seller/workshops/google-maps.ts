/**
 * Enlace de Google Maps de un taller, sin dependencias: lo usan la página del taller y el registro (ECOMM-195), que
 * lo valida igual que el servidor (`isGoogleMapsUrl`).
 */
const MAPS_HOSTS = new Set(['maps.google.com', 'maps.google.com.ec', 'maps.app.goo.gl']);
const GOOGLE_HOSTS = new Set(['google.com', 'www.google.com', 'google.com.ec', 'www.google.com.ec']);

/** Enlace de Google Maps del taller (ECOMM-76): solo https y dominios de Google Maps, igual que valida el servidor. */
export function safeGoogleMapsUrl(value: string | null | undefined): string | null {
    const raw = (value ?? '').trim();
    if (!raw || raw.length > 500) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        const host = url.hostname.toLowerCase();
        const ok = MAPS_HOSTS.has(host)
            || (GOOGLE_HOSTS.has(host) && (url.pathname === '/maps' || url.pathname.startsWith('/maps/')))
            || (host === 'goo.gl' && url.pathname.startsWith('/maps'));
        return ok ? url.toString() : null;
    } catch {
        return null;
    }
}
