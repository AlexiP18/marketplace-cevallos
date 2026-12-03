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
    // ECOMM-174: el horario se arma con días y horas de una lista; no se aceptan textos libres.
    if (hours && !parseSupportHours(hours)) return { error: 'Elige el horario con los días y las horas de la lista, por ejemplo «Lunes a viernes, 08:00 a 17:00».' };
    return { value: { email: email || null, phone, whatsapp, hours: hours || null } };
}

/** Hay algo que mostrar en la sección de contactos. */
export function hasSupportContact(contact: Partial<SupportContactInput> | null | undefined): boolean {
    return Boolean(contact && (contact.email || contact.phone || contact.whatsapp));
}

/** ECOMM-174: días del horario de atención, en orden. */
export const SUPPORT_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
export type SupportDay = (typeof SUPPORT_DAYS)[number];
export type SupportHours = { fromDay: SupportDay; toDay: SupportDay; opens: string; closes: string };

/** Horas que se pueden elegir: de 05:00 a 23:30, cada media hora. */
export const SUPPORT_TIMES: readonly string[] = Array.from({ length: 38 }, (_, index) => {
    const minutes = 5 * 60 + index * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

/** «Lunes a viernes, 08:00 a 17:00», o «Sábado, 09:00 a 13:00» si es un solo día. `null` si no es válido. */
export function formatSupportHours(hours: SupportHours): string | null {
    const from = SUPPORT_DAYS.indexOf(hours.fromDay), to = SUPPORT_DAYS.indexOf(hours.toDay);
    if (from < 0 || to < from || !SUPPORT_TIMES.includes(hours.opens) || !SUPPORT_TIMES.includes(hours.closes) || hours.closes <= hours.opens) return null;
    const days = from === to ? hours.fromDay : `${hours.fromDay} a ${hours.toDay.toLowerCase()}`;
    return `${days}, ${hours.opens} a ${hours.closes}`;
}

/** Lee un horario guardado con `formatSupportHours`; `null` si es otro texto. */
export function parseSupportHours(value: string | null | undefined): SupportHours | null {
    const match = /^(\p{L}+)(?: a (\p{L}+))?, (\d{2}:\d{2}) a (\d{2}:\d{2})$/u.exec((value ?? '').trim());
    if (!match) return null;
    const day = (text: string | undefined) => SUPPORT_DAYS.find(item => item.toLowerCase() === (text ?? '').toLowerCase());
    const fromDay = day(match[1]), toDay = match[2] ? day(match[2]) : fromDay;
    if (!fromDay || !toDay) return null;
    const hours = { fromDay, toDay, opens: match[3], closes: match[4] };
    return formatSupportHours(hours) ? hours : null;
}

/**
 * ECOMM-174: máscara del teléfono mientras se escribe. Un celular (empieza con 09) admite 10 dígitos y se agrupa
 * `09X XXX XXXX`; un fijo admite 9 y se agrupa `0X XXX XXXX`. Lo que sobra se descarta.
 */
export function maskSupportPhone(value: string, mobileOnly = false): string {
    const digits = value.replace(/\D/g, '');
    const mobile = mobileOnly || digits.startsWith('09') || digits.length < 2;
    const kept = digits.slice(0, mobile ? 10 : 9);
    const groups = mobile ? [3, 3, 4] : [2, 3, 4];
    const parts: string[] = [];
    let index = 0;
    for (const size of groups) {
        if (index >= kept.length) break;
        parts.push(kept.slice(index, index + size));
        index += size;
    }
    return parts.join(' ');
}
