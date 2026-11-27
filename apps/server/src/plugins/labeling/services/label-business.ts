import type { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { validLabelLink, type LabelBusiness } from '../shared/label-fields';

/**
 * ECOMM-142: datos del negocio para las variables «Mi negocio»: nombre, celular, correo visible (el de administración
 * del perfil, ECOMM-121), sitio web, redes y la página del taller en la tienda. Los enlaces de redes solo si son https.
 */
export function labelBusiness(profile: Pick<SellerProfile, 'businessName' | 'contactPhone' | 'adminEmail' | 'slug' | 'socialLinks'>, storefrontUrl?: string): LabelBusiness {
    const social = (profile.socialLinks ?? {}) as Partial<Record<'website' | 'instagram' | 'facebook' | 'tiktok' | 'whatsapp', string | null>>;
    const https = (value?: string | null) => validLabelLink(value) ?? '';
    const origin = (storefrontUrl ?? '').replace(/\/+$/, '');
    return {
        name: profile.businessName ?? '',
        phone: profile.contactPhone || social.whatsapp || '',
        email: profile.adminEmail ?? '',
        website: https(social.website),
        storefrontUrl: origin && profile.slug ? `${origin}/es/workshops/${encodeURIComponent(profile.slug)}` : '',
        instagram: https(social.instagram),
        facebook: https(social.facebook),
        tiktok: https(social.tiktok),
    };
}
