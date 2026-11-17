/**
 * Vista previa de las redes sociales del registro (ECOMM-95). El servidor repite la regla, guarda el enlace completo
 * y decide (multivendor/social-links.ts): acepta «@tutienda», «tutienda» o el enlace con o sin https.
 * Sin dependencias (probado en tests/seller).
 */
export type SocialNetwork = 'instagram' | 'facebook' | 'tiktok' | 'website';
export type SocialLinkError = 'handle' | 'host' | 'website';
export type SocialLinkResult = {valid: true; value: string} | {valid: false; error: SocialLinkError};

const NETWORKS = {
    instagram: {hosts: ['instagram.com'], handle: /^[a-z0-9._]{1,30}$/i, url: (handle: string) => `https://www.instagram.com/${handle}`},
    facebook: {hosts: ['facebook.com', 'fb.com', 'fb.me'], handle: /^[a-z0-9.\-]{2,50}$/i, url: (handle: string) => `https://www.facebook.com/${handle}`},
    tiktok: {hosts: ['tiktok.com'], handle: /^[a-z0-9._]{2,24}$/i, url: (handle: string) => `https://www.tiktok.com/@${handle}`},
} as const;

const matchesHost = (hostname: string, hosts: readonly string[]) => hosts.some(host => hostname === host || hostname.endsWith(`.${host}`));

export function normalizeSocialLink(network: SocialNetwork, raw: string | null | undefined): SocialLinkResult {
    const value = (raw ?? '').trim();
    if (!value) return {valid: true, value: ''};
    const config = network === 'website' ? null : NETWORKS[network];
    const invalid: SocialLinkResult = {valid: false, error: config ? 'handle' : 'website'};
    if (value.length > 500 || /\s/.test(value)) return invalid;
    if (config && (value.startsWith('@') || (!value.includes('/') && !matchesHost(value.toLowerCase(), config.hosts)))) {
        const handle = value.replace(/^@/, '');
        return config.handle.test(handle) ? {valid: true, value: config.url(handle)} : invalid;
    }
    let url: URL;
    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
        return invalid;
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname.includes('.')) return invalid;
    if (config && !matchesHost(url.hostname.toLowerCase(), config.hosts)) return {valid: false, error: 'host'};
    return {valid: true, value: url.toString()};
}
