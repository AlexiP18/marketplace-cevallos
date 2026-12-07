/**
 * ECOMM-192: errores del registro de talleres en el orden del formulario, con el paso de cada campo. Sirven al aviso de
 * la esquina superior derecha y a llevar la pantalla al campo que falla. Sin dependencias: lo prueba Node directamente.
 */
export type FieldError = { field: string; step: number; message: string };

/** Clave del rótulo de cada campo en los mensajes `SellerRegistration`. Las redes sociales usan su nombre propio. */
export const FIELD_LABEL_KEYS: Record<string, string> = {
    businessName: 'businessNameLabel', slug: 'slugLabel', addressMain: 'addressMainLabel', addressNumber: 'addressNumberLabel',
    addressCross: 'addressCrossLabel', addressMaps: 'addressMapsLabel', businessContactPhone: 'businessPhoneLabel', socialWhatsapp: 'whatsappLabel',
    ruc: 'rucLabel', taxContactPhone: 'taxPhoneLabel', regimenSri: 'regimenLabel', calificacionArtesanalJnda: 'jndaLabel',
    obligadoContabilidad: 'accountingLabel', firstName: 'firstNameLabel', lastName: 'lastNameLabel', emailAddress: 'emailLabel',
    password: 'passwordLabel', confirmPassword: 'confirmPasswordLabel', adminContactPhone: 'adminPhoneLabel',
    transferenciaBancaria: 'paymentModalitiesLabel', primaryBankName: 'bankNameLabel', primaryAccountType: 'accountTypeLabel',
    primaryAccountNumber: 'accountNumberLabel', primaryAccountHolderName: 'holderNameLabel', primaryAccountHolderId: 'holderIdLabel',
    secondaryBankName: 'bankNameLabel', secondaryAccountType: 'accountTypeLabel', secondaryAccountNumber: 'accountNumberLabel',
    secondaryAccountHolderName: 'holderNameLabel', secondaryAccountHolderId: 'holderIdLabel',
};
export const SOCIAL_LABELS: Record<string, string> = { socialInstagram: 'Instagram', socialFacebook: 'Facebook', socialTiktok: 'TikTok', socialWebsite: 'Web' };

/** Orden de los campos en pantalla dentro del paso 4 (los pasos 1 a 3 siguen el orden de `stepFields`). */
const PAYMENT_ORDER = ['transferenciaBancaria', 'paypal', 'pagoEnLocal', 'billeterasDigitales', 'primaryBankName', 'primaryAccountType',
    'primaryAccountNumber', 'primaryAccountHolderName', 'primaryAccountHolderId', 'hasSecondaryAccount', 'secondaryBankName',
    'secondaryAccountType', 'secondaryAccountNumber', 'secondaryAccountHolderName', 'secondaryAccountHolderId'];

export function stepOfField(field: string, stepFields: Record<number, readonly string[]>): number {
    for (const step of [1, 2, 3]) if (stepFields[step]?.includes(field)) return step;
    return 4;
}

/** Los errores de react-hook-form (`{campo: {message}}`) como lista ordenada por paso y por posición en el paso. */
export function orderedErrors(errors: Record<string, { message?: unknown } | undefined>, stepFields: Record<number, readonly string[]>): FieldError[] {
    const position = (field: string, step: number) => {
        const list = step === 4 ? PAYMENT_ORDER : stepFields[step] ?? [];
        const index = list.indexOf(field);
        return index < 0 ? list.length : index;
    };
    return Object.entries(errors)
        .filter(([, error]) => error)
        .map(([field, error]) => ({ field, step: stepOfField(field, stepFields), message: typeof error?.message === 'string' ? error.message : '' }))
        .sort((a, b) => a.step - b.step || position(a.field, a.step) - position(b.field, b.step));
}

/** Rótulo sin el asterisco de obligatorio, para el aviso. */
export const plainLabel = (label: string) => label.replace(/\s*\*\s*$/, '').trim();

const digits = (value: unknown) => String(value ?? '').replace(/\D/g, '');

/**
 * Campo al que corresponde un error del servidor, para marcarlo y llevar la pantalla allí. Un celular repetido se
 * busca entre los tres celulares del formulario por sus dígitos. Devuelve `null` si el error no es de un campo.
 */
export function serverErrorField(message: string, values: Record<string, unknown>): string | null {
    if (/JNDA/.test(message)) return 'calificacionArtesanalJnda';
    if (/cuenta secundaria/i.test(message)) return 'secondaryAccountNumber';
    if (/cuenta bancaria/i.test(message)) return 'primaryAccountNumber';
    if (/slug|identificador URL|token de canal/i.test(message)) return 'slug';
    if (/Google Maps/i.test(message)) return 'addressMaps';
    // ECOMM-198: el servidor devuelve el número como se guardó, con espacios («097 465 4654»); antes solo se leía «097» y
    // el error caía siempre en el celular del negocio. El WhatsApp también se compara.
    const phone = /celular ([+\d][\d\s().-]*\d) ya está registrado/i.exec(message);
    if (phone) {
        const taken = digits(phone[1]).slice(-9);
        const match = ['businessContactPhone', 'socialWhatsapp', 'taxContactPhone', 'adminContactPhone'].find(field => taken && digits(values[field]).slice(-9) === taken);
        return match ?? 'businessContactPhone';
    }
    if (/titular/i.test(message)) return 'primaryAccountHolderId';
    if (/\bRUC\b/.test(message)) return 'ruc';
    if (/correo/i.test(message)) return 'emailAddress';
    if (/contraseña/i.test(message)) return /confirmación/i.test(message) ? 'confirmPassword' : 'password';
    if (/institución financiera/i.test(message)) return 'primaryBankName';
    if (/modalidad de pago/i.test(message)) return 'transferenciaBancaria';
    return null;
}

/** ECOMM-192: espera indicada por el límite de intentos, en segundos; `null` si el error no es de ese límite. */
export function rateLimitWait(message: string, retryAfterSeconds?: number | null): number | null {
    if (!/Demasiados intentos/i.test(message)) return null;
    if (retryAfterSeconds && retryAfterSeconds > 0) return Math.ceil(retryAfterSeconds);
    const minutes = /Espera (\d+) minuto/i.exec(message);
    return minutes ? Number(minutes[1]) * 60 : 0;
}

/** Tiempo restante como «12:05». */
export function clock(seconds: number): string {
    const safe = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * ECOMM-197: al salir de un campo que muestra un error se vuelve a validar, así el mensaje desaparece si ya se corrigió.
 * Un valor que el servidor rechazó (RUC, slug o cuenta ya registrados) mantiene su error hasta que se cambie.
 */
export function shouldRevalidateOnBlur(hasError: boolean, value: unknown, rejected?: {value: unknown}): boolean {
    return hasError && !(rejected && Object.is(rejected.value, value));
}
