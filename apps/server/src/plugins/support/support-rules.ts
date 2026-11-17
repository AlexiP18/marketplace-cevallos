import { formatEcuadorMobile } from '../shared/ecuador-mobile';

/**
 * Ayuda y soporte (ECOMM-85): preguntas frecuentes para compradores y para talleres, y contactos de soporte técnico.
 * Módulo puro: lo usan el servicio (autoridad) y el dashboard (validación previa).
 */
export const SUPPORT_AUDIENCES = ['BUYER', 'SELLER'] as const;
export type SupportAudience = (typeof SUPPORT_AUDIENCES)[number];

export const SUPPORT_LIMITS = { questionMin: 5, questionMax: 200, answerMin: 10, answerMax: 3000, categoryMax: 60, hoursMax: 200, emailMax: 120, faqsMax: 200 } as const;

export interface SupportFaqInput { audience: SupportAudience; category: string; question: string; answer: string; published: boolean }
export interface SupportContactInput { email: string | null; phone: string | null; whatsapp: string | null; hours: string | null }

/** Quita caracteres de control y espacios repetidos; conserva los saltos de párrafo en las respuestas. */
export function cleanSupportText(value: unknown, multiline: boolean): string {
    if (typeof value !== 'string') return '';
    const text = value.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
    if (!multiline) return text.replace(/\s+/g, ' ').trim();
    return text.replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function validateFaqInput(input: Partial<Record<keyof SupportFaqInput, unknown>>): { value?: SupportFaqInput; error?: string } {
    const audience = input.audience;
    if (!SUPPORT_AUDIENCES.includes(audience as SupportAudience)) return { error: 'Elige si la pregunta es para compradores o para talleres.' };
    const category = cleanSupportText(input.category, false) || 'General';
    const question = cleanSupportText(input.question, false);
    const answer = cleanSupportText(input.answer, true);
    if (category.length > SUPPORT_LIMITS.categoryMax) return { error: `El tema admite hasta ${SUPPORT_LIMITS.categoryMax} caracteres.` };
    if (question.length < SUPPORT_LIMITS.questionMin || question.length > SUPPORT_LIMITS.questionMax) return { error: `La pregunta debe tener entre ${SUPPORT_LIMITS.questionMin} y ${SUPPORT_LIMITS.questionMax} caracteres.` };
    if (answer.length < SUPPORT_LIMITS.answerMin || answer.length > SUPPORT_LIMITS.answerMax) return { error: `La respuesta debe tener entre ${SUPPORT_LIMITS.answerMin} y ${SUPPORT_LIMITS.answerMax} caracteres.` };
    return { value: { audience: audience as SupportAudience, category, question, answer, published: input.published !== false } };
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

/** Celular (`09X XXX XXXX`) o fijo de Ecuador (`0X XXX XXXX`, provincias 02 a 07). */
export function formatEcuadorPhone(value: string): string | null {
    const mobile = formatEcuadorMobile(value);
    if (mobile) return mobile;
    const raw = value.trim();
    if (!/^[\d\s().-]+$/.test(raw)) return null;
    const digits = raw.replace(/\D/g, '');
    return /^0[2-7]\d{7}$/.test(digits) ? `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}` : null;
}

export function validateContactInput(input: Partial<Record<keyof SupportContactInput, unknown>>): { value?: SupportContactInput; error?: string } {
    const text = (value: unknown) => cleanSupportText(value, false);
    const email = text(input.email).toLowerCase();
    if (email && (email.length > SUPPORT_LIMITS.emailMax || !EMAIL.test(email))) return { error: 'Escribe un correo de soporte válido, por ejemplo soporte@calzarte.ec.' };
    const phoneRaw = text(input.phone);
    const phone = phoneRaw ? formatEcuadorPhone(phoneRaw) : null;
    if (phoneRaw && !phone) return { error: 'El teléfono debe ser un celular (096 264 6958) o un fijo de Ecuador (03 274 1234).' };
    const whatsappRaw = text(input.whatsapp);
    const whatsapp = whatsappRaw ? formatEcuadorMobile(whatsappRaw) : null;
    if (whatsappRaw && !whatsapp) return { error: 'El WhatsApp debe ser un celular de Ecuador, por ejemplo 096 264 6958.' };
    const hours = text(input.hours);
    if (hours.length > SUPPORT_LIMITS.hoursMax) return { error: `El horario admite hasta ${SUPPORT_LIMITS.hoursMax} caracteres.` };
    return { value: { email: email || null, phone, whatsapp, hours: hours || null } };
}

/** Hay algo que mostrar en la sección de contactos. */
export function hasSupportContact(contact: Partial<SupportContactInput> | null | undefined): boolean {
    return Boolean(contact && (contact.email || contact.phone || contact.whatsapp));
}
