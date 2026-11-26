/**
 * ECOMM-139: horario de atención del taller por días. Un rango de días (por ejemplo, lunes a viernes) con su hora de
 * apertura y cierre, el sábado y el domingo cuando quedan fuera del rango, y los feriados. Módulo puro: lo usan el
 * servicio (autoridad) y el editor del dashboard. La tienda recibe el texto ya armado (`formatWorkshopSchedule`).
 */
export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export type Weekday = typeof WEEKDAYS[number];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
    MON: 'Lunes', TUE: 'Martes', WED: 'Miércoles', THU: 'Jueves', FRI: 'Viernes', SAT: 'Sábado', SUN: 'Domingo',
};

/** Un día o grupo de días: cerrado, o abierto entre dos horas (HH:MM, 24 horas). */
export interface DayHours {
    closed: boolean;
    open: string;
    close: string;
}

export interface WorkshopSchedule {
    from: Weekday;
    to: Weekday;
    open: string;
    close: string;
    saturday: DayHours;
    sunday: DayHours;
    holidays: DayHours;
}

export const DEFAULT_WORKSHOP_SCHEDULE: WorkshopSchedule = {
    from: 'MON', to: 'FRI', open: '08:00', close: '17:00',
    saturday: { closed: false, open: '09:00', close: '13:00' },
    sunday: { closed: true, open: '09:00', close: '13:00' },
    holidays: { closed: true, open: '09:00', close: '13:00' },
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** ¿El rango principal incluye el día? */
export function rangeIncludes(schedule: Pick<WorkshopSchedule, 'from' | 'to'>, day: Weekday) {
    const index = WEEKDAYS.indexOf(day);
    return index >= WEEKDAYS.indexOf(schedule.from) && index <= WEEKDAYS.indexOf(schedule.to);
}

function checkHours(label: string, open: unknown, close: unknown): string | null {
    if (typeof open !== 'string' || typeof close !== 'string' || !TIME.test(open) || !TIME.test(close)) return `Revisa las horas de ${label} (formato 24 horas, por ejemplo 08:00).`;
    if (open >= close) return `En ${label}, la hora de cierre debe ser posterior a la de apertura.`;
    return null;
}

function day(label: string, value: unknown): { value: DayHours } | { error: string } {
    const item = (value ?? {}) as Partial<DayHours>;
    if (typeof item.closed !== 'boolean') return { error: `Indica si atiendes ${label}.` };
    const open = item.open ?? DEFAULT_WORKSHOP_SCHEDULE.saturday.open;
    const close = item.close ?? DEFAULT_WORKSHOP_SCHEDULE.saturday.close;
    if (!item.closed) {
        const error = checkHours(label, open, close);
        if (error) return { error };
    }
    return { value: { closed: item.closed, open: TIME.test(open) ? open : '09:00', close: TIME.test(close) ? close : '13:00' } };
}

/** Horario normalizado o el primer error, en español. */
export function validateWorkshopSchedule(input: unknown): { value: WorkshopSchedule } | { error: string } {
    const value = (input ?? {}) as Partial<WorkshopSchedule>;
    if (!WEEKDAYS.includes(value.from as Weekday) || !WEEKDAYS.includes(value.to as Weekday)) return { error: 'Elige el día de inicio y el día final.' };
    if (WEEKDAYS.indexOf(value.from as Weekday) > WEEKDAYS.indexOf(value.to as Weekday)) return { error: 'El día de inicio debe ser anterior o igual al día final.' };
    const range = checkHours('los días de atención', value.open, value.close);
    if (range) return { error: range };
    const saturday = day('el sábado', value.saturday);
    if ('error' in saturday) return saturday;
    const sunday = day('el domingo', value.sunday);
    if ('error' in sunday) return sunday;
    const holidays = day('los feriados', value.holidays);
    if ('error' in holidays) return holidays;
    return { value: { from: value.from as Weekday, to: value.to as Weekday, open: value.open!, close: value.close!, saturday: saturday.value, sunday: sunday.value, holidays: holidays.value } };
}

const hours = (item: { open: string; close: string }) => `${item.open} a ${item.close}`;
const dayText = (item: DayHours) => (item.closed ? 'cerrado' : hours(item));

/** Líneas para la tienda: «Lunes a viernes: 08:00 a 17:00», «Sábado: 09:00 a 13:00», «Domingo: cerrado», «Feriados: cerrado». */
export function workshopScheduleLines(schedule: WorkshopSchedule): string[] {
    const range = schedule.from === schedule.to
        ? WEEKDAY_LABELS[schedule.from]
        : `${WEEKDAY_LABELS[schedule.from]} a ${WEEKDAY_LABELS[schedule.to].toLowerCase()}`;
    const lines = [`${range}: ${hours(schedule)}`];
    if (!rangeIncludes(schedule, 'SAT')) lines.push(`Sábado: ${dayText(schedule.saturday)}`);
    if (!rangeIncludes(schedule, 'SUN')) lines.push(`Domingo: ${dayText(schedule.sunday)}`);
    lines.push(`Feriados: ${dayText(schedule.holidays)}`);
    return lines;
}

/** Texto guardado en `schedule` y mostrado en la tienda, una línea por grupo de días (cabe en 200 caracteres). */
export function formatWorkshopSchedule(schedule: WorkshopSchedule) {
    return workshopScheduleLines(schedule).join('\n');
}
