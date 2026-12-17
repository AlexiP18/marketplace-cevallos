/**
 * ECOMM-235: campañas de temporada del superadministrador. Módulo puro: lo usan el servicio (autoridad), las acciones
 * de promoción y el dashboard.
 *
 * - Una campaña tiene un descuento porcentual automático, un envío gratis desde un monto mínimo del carrito, o ambos,
 *   entre una fecha de inicio y una de fin.
 * - Solo aplica a los talleres que se suman: el comprador paga directo a cada taller, así que cada uno absorbe el
 *   descuento de sus productos y su parte del envío.
 */
export const CAMPAIGN_LIMITS = { nameMin: 3, nameMax: 60, percentMin: 1, percentMax: 90, minimumMax: 1_000_000_00, daysMax: 120 } as const;
export const CAMPAIGN_DISCOUNT_ACTION = 'campaign_workshop_percentage_discount';
export const CAMPAIGN_SHIPPING_ACTION = 'campaign_workshop_free_shipping';
/** Ecuador continental no cambia de horario: las fechas de la campaña empiezan y terminan a la hora de Ecuador. */
export const CAMPAIGN_UTC_OFFSET = '-05:00';

export type CampaignInput = {
    name: string;
    percent?: number | null;
    /** Monto mínimo del carrito para el envío gratis, en centavos; vacío, sin envío gratis. */
    freeShippingMinimum?: number | null;
    /** Día de inicio y de fin, `AAAA-MM-DD`, ambos incluidos. */
    startsOn: string;
    endsOn: string;
};

export type CampaignValue = { name: string; percent: number | null; freeShippingMinimum: number | null; startsAt: Date; endsAt: Date };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Inicio del día `AAAA-MM-DD` en Ecuador, o `null` si no es una fecha real. */
export function ecuadorDayStart(day: string): Date | null {
    const match = DAY.exec((day ?? '').trim());
    if (!match) return null;
    const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00${CAMPAIGN_UTC_OFFSET}`);
    // `2026-02-30` se convierte en marzo: no es la fecha que se escribió.
    return Number.isNaN(date.getTime()) || ecuadorDay(date) !== `${match[1]}-${match[2]}-${match[3]}` ? null : date;
}

/** Día `AAAA-MM-DD` de una fecha, en Ecuador. */
export function ecuadorDay(date: Date): string {
    return new Date(date.getTime() - 5 * 3600_000).toISOString().slice(0, 10);
}

/** Datos de la campaña normalizados, o el primer error en español. `now` solo se usa al crear. */
export function validateCampaign(input: CampaignInput, now?: Date): { value: CampaignValue } | { error: string } {
    const name = (input.name ?? '').trim().replace(/\s+/g, ' ');
    if (name.length < CAMPAIGN_LIMITS.nameMin || name.length > CAMPAIGN_LIMITS.nameMax) {
        return { error: `El nombre lleva de ${CAMPAIGN_LIMITS.nameMin} a ${CAMPAIGN_LIMITS.nameMax} caracteres (por ejemplo, Navidad 2026).` };
    }
    let percent: number | null = null;
    if (input.percent != null && String(input.percent) !== '') {
        percent = Number(input.percent);
        if (!Number.isInteger(percent) || percent < CAMPAIGN_LIMITS.percentMin || percent > CAMPAIGN_LIMITS.percentMax) {
            return { error: `El descuento va de ${CAMPAIGN_LIMITS.percentMin} % a ${CAMPAIGN_LIMITS.percentMax} %, en números enteros.` };
        }
    }
    let freeShippingMinimum: number | null = null;
    if (input.freeShippingMinimum != null && String(input.freeShippingMinimum) !== '') {
        freeShippingMinimum = Number(input.freeShippingMinimum);
        if (!Number.isInteger(freeShippingMinimum) || freeShippingMinimum < 0 || freeShippingMinimum > CAMPAIGN_LIMITS.minimumMax) {
            return { error: 'El monto mínimo del envío gratis debe ser un valor en dólares, de 0 en adelante.' };
        }
    }
    if (percent == null && freeShippingMinimum == null) return { error: 'Elige un descuento, un envío gratis o ambos.' };
    const startsAt = ecuadorDayStart(input.startsOn);
    const endStart = ecuadorDayStart(input.endsOn);
    if (!startsAt || !endStart) return { error: 'Escribe las fechas de inicio y de fin.' };
    // El día de fin cuenta completo: la campaña termina al empezar el día siguiente.
    const endsAt = new Date(endStart.getTime() + 24 * 3600_000);
    if (endsAt <= startsAt) return { error: 'La fecha de fin no puede ser anterior a la de inicio.' };
    if (endsAt.getTime() - startsAt.getTime() > CAMPAIGN_LIMITS.daysMax * 24 * 3600_000) {
        return { error: `Una campaña dura hasta ${CAMPAIGN_LIMITS.daysMax} días.` };
    }
    if (now && endsAt <= now) return { error: 'La fecha de fin ya pasó.' };
    return { value: { name, percent, freeShippingMinimum, startsAt, endsAt } };
}

export type CampaignStatus = 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'ENDED';

export function campaignStatus(campaign: { enabled: boolean; startsAt: Date; endsAt: Date }, now = new Date()): CampaignStatus {
    if (campaign.endsAt <= now) return 'ENDED';
    if (!campaign.enabled) return 'PAUSED';
    return campaign.startsAt > now ? 'SCHEDULED' : 'ACTIVE';
}

/** Talleres (ids de canal) guardados en el argumento `channelIds` de una acción de campaña. */
export function parseChannelIds(value: unknown): Set<string> {
    try {
        const list = typeof value === 'string' ? JSON.parse(value) : value;
        return new Set((Array.isArray(list) ? list : []).map(String).filter(id => /^\d+$/.test(id)));
    } catch {
        return new Set();
    }
}

/**
 * Descuento del envío gratis de la campaña, en centavos, positivo.
 *
 * - Si todos los talleres con parte del envío se sumaron, es el envío completo.
 * - Si no, la parte de los que se sumaron. En el envío comunitario cuenta la parte igual (`floor(total / n)`), que no
 *   cambia al asignar el almacén de turno al reservar; los centavos sobrantes del reparto los paga el comprador con la
 *   parte de los talleres que no se sumaron.
 */
export function freeShippingDiscount(input: {
    price: number;
    joined: ReadonlySet<string>;
    separate: ReadonlyMap<string, number>;
    community: { total: number; channelIds: readonly string[] } | null;
}): number {
    const members = input.community?.channelIds ?? [];
    const all = [...input.separate.keys(), ...members];
    if (!all.length) return 0;
    if (all.every(id => input.joined.has(id))) return input.price;
    let discount = 0;
    for (const [channelId, amount] of input.separate) if (input.joined.has(channelId)) discount += amount;
    if (input.community && members.length) {
        const equal = Math.floor(input.community.total / members.length);
        discount += equal * members.filter(id => input.joined.has(id)).length;
    }
    return Math.min(discount, input.price);
}
