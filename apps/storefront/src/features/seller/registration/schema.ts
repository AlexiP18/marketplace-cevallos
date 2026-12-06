import * as z from 'zod';
import { validateEcuadorId } from '@/lib/ecuador-id';
import { validateEcuadorianRuc } from './ruc';
import { normalizeSocialLink, type SocialNetwork } from './social-links';
import { safeGoogleMapsUrl } from '../workshops/google-maps';

/** Traductor de next-intl ya enlazado al espacio de nombres `SellerRegistration`. */
export type Translate = (key: string, values?: Record<string, string>) => string;

/** Billeteras digitales que el taller puede declarar (ECOMM-95); el servidor tiene la lista autoritativa. */
export const DECLARABLE_WALLETS = [
    { code: 'DEUNA', name: 'DeUna' },
    { code: 'PEIGO', name: 'Peigo' },
] as const;

const SOCIAL_EXAMPLES: Record<Exclude<SocialNetwork, 'website'>, { network: string; example: string; hosts: string }> = {
    instagram: { network: 'Instagram', example: 'instagram.com/tutienda', hosts: 'instagram.com' },
    facebook: { network: 'Facebook', example: 'facebook.com/tutienda', hosts: 'facebook.com, fb.com, fb.me' },
    tiktok: { network: 'TikTok', example: 'tiktok.com/@tutienda', hosts: 'tiktok.com' },
};

/** Usuario («@tutienda») o enlace con o sin https (ECOMM-95); vacío es válido. */
function socialLink(t: Translate, network: SocialNetwork) {
    return z.string().optional().superRefine((value, context) => {
        const result = normalizeSocialLink(network, value);
        if (result.valid) return;
        const message = network === 'website'
            ? t('vWebsite')
            : t(result.error === 'host' ? 'vSocialHost' : 'vSocialHandle', SOCIAL_EXAMPLES[network]);
        context.addIssue({ code: 'custom', message });
    });
}

const validHolderId = (value: string | undefined) => validateEcuadorId(value ?? '').valid;

const MOBILE = /^09\d\s\d{3}\s\d{4}$/;

/** Los mensajes se resuelven al crear el esquema para que sigan el idioma activo. */
export function createSellerSchema(t: Translate) {
    return z
        .object({
            // 1. Datos del negocio
            businessName: z.string().min(3, t('vBusinessName')),
            slug: z
                .string()
                .min(3, t('vSlugMin'))
                .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, t('vSlugFormat')),
            // ECOMM-134: calle principal, número y calle secundaria; se guardan unidos en `address`.
            addressMain: z.string().trim().min(3, t('vAddressMain')).max(100),
            addressNumber: z.string().trim().max(20).optional(),
            addressCross: z.string().trim().max(100).optional(),
            // ECOMM-195: enlace de Google Maps del local, opcional; mismas reglas que valida el servidor (`isGoogleMapsUrl`).
            addressMaps: z
                .string()
                .trim()
                .max(500)
                .optional()
                .refine((value) => !value || safeGoogleMapsUrl(value) !== null, { message: t('vAddressMaps') }),
            businessContactPhone: z.string().regex(MOBILE, t('vBusinessPhone')),
            socialFacebook: socialLink(t, 'facebook'),
            socialInstagram: socialLink(t, 'instagram'),
            socialTiktok: socialLink(t, 'tiktok'),
            socialWhatsapp: z
                .string()
                .optional()
                .refine((value) => !value || MOBILE.test(value), { message: t('vWhatsapp') }),
            socialWebsite: socialLink(t, 'website'),

            // 2. Datos tributarios SRI
            obligadoContabilidad: z.boolean(),
            ruc: z
                .string()
                .min(13, t('vRucLength'))
                .max(13, t('vRucLength'))
                .refine((value) => validateEcuadorianRuc(value).valid, { message: t('vRucInvalid') }),
            taxContactPhone: z.string().regex(MOBILE, t('vTaxPhone')),
            regimenSri: z.enum(['GENERAL', 'RIMPE_EMPRENDEDOR', 'RIMPE_NEGOCIO_POPULAR', 'OTRO']),
            calificacionArtesanalJnda: z.string().optional(),

            // 3. Propietario / administrador
            firstName: z.string().min(2, t('vFirstName')),
            lastName: z.string().min(2, t('vLastName')),
            emailAddress: z.string().email(t('vEmail')),
            password: z.string().min(8, t('vPassword')),
            confirmPassword: z.string().min(8, t('vConfirmPassword')),
            adminContactPhone: z.string().regex(MOBILE, t('vAdminPhone')),

            // 4. Modalidades de pago
            paypal: z.boolean(),
            transferenciaBancaria: z.boolean(),
            pagoEnLocal: z.boolean(),
            billeterasDigitales: z.array(z.enum(['DEUNA', 'PEIGO'])),

            // 5. Cuentas bancarias
            primaryBankName: z.string().min(1, t('vBankName')),
            primaryAccountType: z.enum(['AHORROS', 'CORRIENTE']),
            primaryAccountNumber: z.string().min(4, t('vAccountNumber')),
            primaryAccountHolderName: z.string().min(3, t('vHolderName')),
            primaryAccountHolderId: z.string().refine(validHolderId, { message: t('vHolderId') }),

            hasSecondaryAccount: z.boolean(),
            secondaryBankName: z.string().optional(),
            secondaryAccountType: z.enum(['AHORROS', 'CORRIENTE']).optional(),
            secondaryAccountNumber: z.string().optional(),
            secondaryAccountHolderName: z.string().optional(),
            secondaryAccountHolderId: z.string().optional(),
        })
        .refine((data) => data.password === data.confirmPassword, {
            message: t('vPasswordsMismatch'),
            path: ['confirmPassword'],
        })
        .refine((data) => data.paypal || data.transferenciaBancaria || data.pagoEnLocal || data.billeterasDigitales.length > 0, {
            message: t('vPaymentRequired'),
            path: ['transferenciaBancaria'],
        })
        .superRefine((data, context) => {
            // ECOMM-95: la cuenta secundaria marcada se completa entera; ya no se descarta en silencio.
            if (!data.hasSecondaryAccount) return;
            const require = (ok: boolean, path: keyof typeof data, key: string) => {
                if (!ok) context.addIssue({ code: 'custom', message: t(key), path: [path] });
            };
            require(Boolean(data.secondaryBankName), 'secondaryBankName', 'vBankName');
            require((data.secondaryAccountNumber?.trim().length ?? 0) >= 4, 'secondaryAccountNumber', 'vAccountNumber');
            require((data.secondaryAccountHolderName?.trim().length ?? 0) >= 3, 'secondaryAccountHolderName', 'vHolderName');
            require(validHolderId(data.secondaryAccountHolderId), 'secondaryAccountHolderId', 'vHolderId');
        });
}

export type SellerFormData = z.infer<ReturnType<typeof createSellerSchema>>;
