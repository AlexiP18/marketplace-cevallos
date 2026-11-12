import * as z from 'zod';
import { validateEcuadorianRuc } from './ruc';

/** Traductor de next-intl ya enlazado al espacio de nombres `SellerRegistration`. */
export type Translate = (key: string) => string;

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
            address: z.string().min(5, t('vAddress')),
            businessContactPhone: z.string().regex(MOBILE, t('vBusinessPhone')),
            socialFacebook: z.string().optional(),
            socialInstagram: z.string().optional(),
            socialTiktok: z.string().optional(),
            socialWhatsapp: z
                .string()
                .optional()
                .refine((value) => !value || MOBILE.test(value), { message: t('vWhatsapp') }),
            socialWebsite: z.string().optional(),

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
            payphone: z.boolean(),
            deuna: z.boolean(),
            paypal: z.boolean(),
            transferenciaBancaria: z.boolean(),
            pagoEnLocal: z.boolean(),

            // 5. Cuentas bancarias
            primaryBankName: z.string().min(3, t('vBankName')),
            primaryAccountType: z.enum(['AHORROS', 'CORRIENTE']),
            primaryAccountNumber: z.string().min(4, t('vAccountNumber')),
            primaryAccountHolderName: z.string().min(3, t('vHolderName')),
            primaryAccountHolderId: z.string().min(9, t('vHolderId')),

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
        .refine((data) => data.payphone || data.deuna || data.paypal || data.transferenciaBancaria || data.pagoEnLocal, {
            message: t('vPaymentRequired'),
            path: ['transferenciaBancaria'],
        });
}

export type SellerFormData = z.infer<ReturnType<typeof createSellerSchema>>;
