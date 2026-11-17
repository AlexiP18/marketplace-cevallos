/**
 * Redes sociales del taller (ECOMM-95). Módulo puro: lo usan el registro y la edición del perfil.
 *
 * El formulario sugiere «@tutienda» o «facebook.com/tutienda», así que se acepta el usuario o el enlace con o sin
 * https y se guarda siempre el enlace completo, que la tienda usa como `href`. Un enlace de Instagram, Facebook o
 * TikTok debe ser de su red; el sitio web admite cualquier dominio. WhatsApp y Google Maps se validan aparte.
 */

export type SocialNetwork = 'instagram' | 'facebook' | 'tiktok' | 'website';

const NETWORKS: Record<Exclude<SocialNetwork, 'website'>, { label: string; hosts: string[]; handle: RegExp; url: (handle: string) => string }> = {
    instagram: { label: 'Instagram', hosts: ['instagram.com'], handle: /^[a-z0-9._]{1,30}$/i, url: handle => `https://www.instagram.com/${handle}` },
    facebook: { label: 'Facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'], handle: /^[a-z0-9.\-]{2,50}$/i, url: handle => `https://www.facebook.com/${handle}` },
    tiktok: { label: 'TikTok', hosts: ['tiktok.com'], handle: /^[a-z0-9._]{2,24}$/i, url: handle => `https://www.tiktok.com/@${handle}` },
};

export const SOCIAL_LINK_MAX_LENGTH = 500;

export type SocialLinkResult = { valid: true; value: string } | { valid: false; error: string };

const matchesHost = (hostname: string, hosts: string[]) => hosts.some(host => hostname === host || hostname.endsWith(`.${host}`));

/** Enlace completo a partir de un usuario («@tutienda»), un enlace sin https o un enlace completo. Vacío → ''. */
export function normalizeSocialLink(network: SocialNetwork, raw: string | null | undefined): SocialLinkResult {
    const value = (raw ?? '').trim();
    if (!value) return { valid: true, value: '' };
    const config = network === 'website' ? null : NETWORKS[network];
    const label = config?.label ?? 'sitio web';
    const invalid = (): SocialLinkResult => ({
        valid: false,
        error: config
            ? `Escribe tu usuario de ${label} (@tutienda) o el enlace de tu perfil (${config.hosts[0]}/tutienda).`
            : 'Escribe la dirección de tu sitio web, por ejemplo tutienda.com.',
    });
    if (value.length > SOCIAL_LINK_MAX_LENGTH || /\s/.test(value)) return invalid();

    // En una red, «@tutienda» o «tutienda» (sin «/» y sin ser el dominio de la red) es el usuario.
    if (config && (value.startsWith('@') || (!value.includes('/') && !matchesHost(value.toLowerCase(), config.hosts)))) {
        const handle = value.replace(/^@/, '');
        return config.handle.test(handle) ? { valid: true, value: config.url(handle) } : invalid();
    }

    let url: URL;
    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
        return invalid();
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname.includes('.')) return invalid();
    if (config && !matchesHost(url.hostname.toLowerCase(), config.hosts)) {
        return { valid: false, error: `El enlace de ${label} debe ser de ${config.hosts.join(', ')}.` };
    }
    return { valid: true, value: url.toString() };
}
