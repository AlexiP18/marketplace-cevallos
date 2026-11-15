/**
 * Enlace de Google Maps de un local (ECOMM-76). Solo `https` y dominios de Google Maps, para no publicar enlaces a
 * otros sitios. Módulo puro (sin dependencias del backend).
 */
const MAPS_HOSTS = new Set(['maps.google.com', 'maps.google.com.ec', 'maps.app.goo.gl']);
const GOOGLE_HOSTS = new Set(['google.com', 'www.google.com', 'google.com.ec', 'www.google.com.ec']);

export function isGoogleMapsUrl(value: string): boolean {
    const raw = value.trim();
    if (!raw || raw.length > 500) return false;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
        const host = url.hostname.toLowerCase();
        if (MAPS_HOSTS.has(host)) return true;
        if (GOOGLE_HOSTS.has(host)) return url.pathname === '/maps' || url.pathname.startsWith('/maps/');
        return host === 'goo.gl' && url.pathname.startsWith('/maps');
    } catch {
        return false;
    }
}
