/**
 * Tema de la página pública de un taller (ECOMM-68): fondos predefinidos, validación y colores derivados.
 * Módulo puro, sin dependencias del backend: lo usan el servicio (fuente de verdad) y el dashboard (vista previa).
 * El CSS del fondo solo se arma con valores validados (códigos de la galería, colores hex y ángulos enteros).
 */
import { formatWorkshopSchedule, validateWorkshopSchedule, type WorkshopSchedule } from './workshop-schedule';

export type WorkshopBackgroundType = 'PRESET' | 'GRADIENT' | 'SOLID' | 'IMAGE';
export const WORKSHOP_BACKGROUND_TYPES: readonly WorkshopBackgroundType[] = ['PRESET', 'GRADIENT', 'SOLID', 'IMAGE'];

export interface WorkshopBackgroundPreset {
    code: string;
    name: string;
    css: string;
    /** Tono del fondo: decide si el texto encima es oscuro o claro. */
    tone: 'light' | 'dark';
}

const svg = (body: string, size: number) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>${body}</svg>`)}")`;

export const WORKSHOP_BACKGROUND_PRESETS: readonly WorkshopBackgroundPreset[] = [
    { code: 'arena', name: 'Arena', css: 'linear-gradient(135deg, #f7f0e6 0%, #e8d6bd 100%)', tone: 'light' },
    { code: 'cuero', name: 'Cuero', css: 'linear-gradient(135deg, #4a2c1d 0%, #8a5634 100%)', tone: 'dark' },
    { code: 'andes', name: 'Andes', css: 'linear-gradient(160deg, #0f3d3e 0%, #1f6f5c 55%, #a8781f 100%)', tone: 'dark' },
    { code: 'atardecer', name: 'Atardecer', css: 'linear-gradient(120deg, #c2410c 0%, #be185d 100%)', tone: 'dark' },
    { code: 'noche', name: 'Noche', css: 'radial-gradient(circle at 20% 20%, #1e3a5f 0%, #0b1220 70%)', tone: 'dark' },
    { code: 'cielo', name: 'Cielo', css: 'linear-gradient(135deg, #e0f2fe 0%, #c7d2fe 100%)', tone: 'light' },
    {
        code: 'lienzo', name: 'Lienzo', tone: 'light',
        css: `${svg("<circle cx='2' cy='2' r='1.4' fill='#c8b8a2'/>", 18)} repeat, #faf6f0`,
    },
    {
        code: 'costura', name: 'Costura', tone: 'dark',
        css: `${svg("<path d='M0 24 24 0' stroke='#ffffff' stroke-opacity='.12' stroke-width='2' stroke-dasharray='4 4'/>", 24)} repeat, #1f2a37`,
    },
];

export const WORKSHOP_TEXT_LIMITS = { tagline: 140, about: 1500, schedule: 200 } as const;

export interface WorkshopStorefrontSettings {
    backgroundType: WorkshopBackgroundType;
    backgroundPreset: string;
    gradientFrom: string;
    gradientTo: string;
    gradientAngle: number;
    solidColor: string;
    /** Id del asset de imagen, o null. La pertenencia al canal la verifica el servicio. */
    backgroundImageId: string | null;
    /** Oscurecimiento sobre la imagen, en porcentaje (20–80). */
    overlayOpacity: number;
    primaryColor: string;
    accentColor: string;
    tagline: string;
    about: string;
    /** Texto del horario para la tienda; con `scheduleRules`, se arma a partir de ellas. */
    schedule: string;
    /** ECOMM-139: horario por días, para editarlo; null en los talleres que aún tienen el texto libre. */
    scheduleRules: WorkshopSchedule | null;
    showAddress: boolean;
    showPhone: boolean;
    showEmail: boolean;
    showWhatsapp: boolean;
    showSocial: boolean;
    showWholesaleLink: boolean;
}

export const DEFAULT_WORKSHOP_STOREFRONT: WorkshopStorefrontSettings = {
    backgroundType: 'PRESET',
    backgroundPreset: 'arena',
    gradientFrom: '#1f6f5c',
    gradientTo: '#c99a3b',
    gradientAngle: 135,
    solidColor: '#f5f5f4',
    backgroundImageId: null,
    overlayOpacity: 45,
    primaryColor: '#9a3412',
    accentColor: '#0f766e',
    tagline: '',
    about: '',
    schedule: '',
    scheduleRules: null,
    showAddress: true,
    showPhone: true,
    showEmail: true,
    showWhatsapp: true,
    showSocial: true,
    showWholesaleLink: true,
};

const DARK_TEXT = '#111827';
const LIGHT_TEXT = '#ffffff';

export function isHexColor(value: unknown): value is string {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function channel(value: number) {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa WCAG de un color `#rrggbb`. */
export function relativeLuminance(hex: string) {
    const n = parseInt(hex.slice(1), 16);
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string) {
    const [x, y] = [relativeLuminance(a), relativeLuminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

/** Texto oscuro o blanco, el que tenga mejor contraste en el peor caso de los colores de fondo dados. */
export function readableTextColor(...backgrounds: string[]) {
    const worst = (text: string) => Math.min(...backgrounds.map(background => contrastRatio(text, background)));
    return worst(DARK_TEXT) >= worst(LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}

export function findBackgroundPreset(code: string) {
    return WORKSHOP_BACKGROUND_PRESETS.find(preset => preset.code === code);
}

export interface WorkshopTheme {
    /** CSS del fondo; nulo cuando el fondo es una imagen (se dibuja aparte, con su oscurecimiento). */
    backgroundCss: string | null;
    textColor: string;
    primaryForeground: string;
    accentForeground: string;
}

/** Colores y fondo listos para aplicar a partir de una configuración ya validada. */
export function resolveWorkshopTheme(settings: WorkshopStorefrontSettings): WorkshopTheme {
    const colors = { primaryForeground: readableTextColor(settings.primaryColor), accentForeground: readableTextColor(settings.accentColor) };
    switch (settings.backgroundType) {
        case 'GRADIENT':
            return { ...colors, backgroundCss: `linear-gradient(${settings.gradientAngle}deg, ${settings.gradientFrom} 0%, ${settings.gradientTo} 100%)`, textColor: readableTextColor(settings.gradientFrom, settings.gradientTo) };
        case 'SOLID':
            return { ...colors, backgroundCss: settings.solidColor, textColor: readableTextColor(settings.solidColor) };
        case 'IMAGE':
            return { ...colors, backgroundCss: null, textColor: LIGHT_TEXT };
        default: {
            const preset = findBackgroundPreset(settings.backgroundPreset) ?? WORKSHOP_BACKGROUND_PRESETS[0];
            return { ...colors, backgroundCss: preset.css, textColor: preset.tone === 'dark' ? LIGHT_TEXT : DARK_TEXT };
        }
    }
}

export type WorkshopStorefrontInput = Partial<Omit<WorkshopStorefrontSettings, 'backgroundImageId' | 'scheduleRules'>> & { backgroundImageId?: string | number | null; scheduleRules?: unknown };

/** Quita caracteres de control (conserva saltos de línea si se piden) y espacios sobrantes. */
function cleanText(value: string, multiline: boolean) {
    // Tabuladores y saltos se vuelven espacios (o se conservan como saltos de línea); el resto de controles se quita.
    const text = value.replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
    const withoutControl = (multiline ? text : text.replace(/\n/g, ' ')).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '');
    return multiline
        ? withoutControl.split('\n').map(line => line.replace(/ {2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
        : withoutControl.replace(/\s+/g, ' ').trim();
}

/**
 * Combina la configuración actual con los cambios y la valida. Devuelve el resultado normalizado
 * o el primer error, en español, para mostrarlo al usuario.
 */
export function mergeWorkshopStorefront(current: WorkshopStorefrontSettings, input: WorkshopStorefrontInput): { value: WorkshopStorefrontSettings } | { error: string } {
    const next: WorkshopStorefrontSettings = { ...current };
    if (input.backgroundType !== undefined) {
        if (!WORKSHOP_BACKGROUND_TYPES.includes(input.backgroundType)) return { error: 'Selecciona un tipo de fondo válido.' };
        next.backgroundType = input.backgroundType;
    }
    if (input.backgroundPreset !== undefined) {
        if (!findBackgroundPreset(input.backgroundPreset)) return { error: 'Selecciona un fondo de la galería.' };
        next.backgroundPreset = input.backgroundPreset;
    }
    for (const key of ['gradientFrom', 'gradientTo', 'solidColor', 'primaryColor', 'accentColor'] as const) {
        const value = input[key];
        if (value === undefined) continue;
        if (!isHexColor(value)) return { error: 'Los colores deben tener el formato #RRGGBB.' };
        next[key] = value.toLowerCase();
    }
    if (input.gradientAngle !== undefined) {
        if (!Number.isInteger(input.gradientAngle) || input.gradientAngle < 0 || input.gradientAngle > 360) return { error: 'El ángulo del degradado debe estar entre 0 y 360 grados.' };
        next.gradientAngle = input.gradientAngle;
    }
    if (input.overlayOpacity !== undefined) {
        if (!Number.isInteger(input.overlayOpacity) || input.overlayOpacity < 20 || input.overlayOpacity > 80) return { error: 'El oscurecimiento de la imagen debe estar entre 20 % y 80 %.' };
        next.overlayOpacity = input.overlayOpacity;
    }
    if (input.backgroundImageId !== undefined) next.backgroundImageId = input.backgroundImageId === null || input.backgroundImageId === '' ? null : String(input.backgroundImageId);
    for (const key of ['tagline', 'about', 'schedule'] as const) {
        const value = input[key];
        if (value === undefined) continue;
        if (typeof value !== 'string') return { error: 'Revisa los textos de la página.' };
        const text = cleanText(value, key === 'about');
        if (text.length > WORKSHOP_TEXT_LIMITS[key]) return { error: `${{ tagline: 'El lema', about: 'La descripción', schedule: 'El horario' }[key]} admite hasta ${WORKSHOP_TEXT_LIMITS[key]} caracteres.` };
        next[key] = text;
    }
    // ECOMM-139: el horario por días reemplaza el texto libre; la tienda recibe las líneas ya armadas.
    if (input.scheduleRules !== undefined) {
        if (input.scheduleRules === null) {
            next.scheduleRules = null;
            next.schedule = '';
        } else {
            const checked = validateWorkshopSchedule(input.scheduleRules);
            if ('error' in checked) return checked;
            next.scheduleRules = checked.value;
            next.schedule = formatWorkshopSchedule(checked.value);
        }
    }
    for (const key of ['showAddress', 'showPhone', 'showEmail', 'showWhatsapp', 'showSocial', 'showWholesaleLink'] as const) {
        const value = input[key];
        if (value === undefined) continue;
        if (typeof value !== 'boolean') return { error: 'Revisa qué información se muestra.' };
        next[key] = value;
    }
    if (next.backgroundType === 'IMAGE' && !next.backgroundImageId) return { error: 'Selecciona una imagen para el fondo.' };
    return { value: next };
}
