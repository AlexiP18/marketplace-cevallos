import { Clock } from 'lucide-react';
import {
    DEFAULT_WORKSHOP_SCHEDULE,
    rangeIncludes,
    WEEKDAY_LABELS,
    WEEKDAYS,
    workshopScheduleLines,
    type DayHours,
    type Weekday,
    type WorkshopSchedule,
} from '../workshop-schedule';

const select = 'mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm';
const time = 'mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm tabular-nums';

function DayRow({ label, value, onChange }: { label: string; value: DayHours; onChange: (value: DayHours) => void }) {
    return <div className="grid items-end gap-2 rounded-md border p-3 sm:grid-cols-[8rem_1fr_1fr]" data-schedule-day={label}>
        <label className="flex items-center gap-2 text-sm font-medium sm:self-center">
            <input type="checkbox" checked={!value.closed} onChange={event => onChange({ ...value, closed: !event.target.checked })} />
            {label}
        </label>
        {value.closed
            ? <p className="text-sm text-muted-foreground sm:col-span-2 sm:self-center">Cerrado</p>
            : <>
                <label className="block text-xs text-muted-foreground">Abre<input type="time" className={time} value={value.open} onChange={event => onChange({ ...value, open: event.target.value })} /></label>
                <label className="block text-xs text-muted-foreground">Cierra<input type="time" className={time} value={value.close} onChange={event => onChange({ ...value, close: event.target.value })} /></label>
            </>}
    </div>;
}

/**
 * ECOMM-139: horario de atención por días. Rango de días con su hora de apertura y cierre, y aparte el sábado y el
 * domingo cuando quedan fuera del rango, y los feriados. Un taller con el texto libre anterior lo sigue viendo hasta
 * que pasa al selector.
 */
export function ScheduleEditor({ value, legacyText, onChange }: { value: WorkshopSchedule | null; legacyText: string; onChange: (value: WorkshopSchedule | null) => void }) {
    if (!value) {
        return <div className="space-y-2 rounded-md border border-dashed p-3 text-sm" data-schedule-editor="off">
            {legacyText
                ? <p><span className="font-medium">Horario actual: </span><span className="whitespace-pre-line text-muted-foreground">{legacyText}</span></p>
                : <p className="text-muted-foreground">Tu página no muestra un horario de atención.</p>}
            <button type="button" className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium hover:border-primary" onClick={() => onChange({ ...DEFAULT_WORKSHOP_SCHEDULE })}>
                <Clock className="size-4" aria-hidden="true" />{legacyText ? 'Configurarlo por días' : 'Agregar horario de atención'}
            </button>
        </div>;
    }
    const patch = (next: Partial<WorkshopSchedule>) => {
        const merged = { ...value, ...next };
        // El día final no puede quedar antes del inicial.
        if (WEEKDAYS.indexOf(merged.to) < WEEKDAYS.indexOf(merged.from)) merged.to = merged.from;
        onChange(merged);
    };
    return <div className="space-y-3" data-schedule-editor="on">
        <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-4">
            <label className="block text-xs text-muted-foreground">Desde
                <select className={select} value={value.from} onChange={event => patch({ from: event.target.value as Weekday })}>
                    {WEEKDAYS.map(day => <option key={day} value={day}>{WEEKDAY_LABELS[day]}</option>)}
                </select>
            </label>
            <label className="block text-xs text-muted-foreground">Hasta
                <select className={select} value={value.to} onChange={event => patch({ to: event.target.value as Weekday })}>
                    {WEEKDAYS.filter(day => WEEKDAYS.indexOf(day) >= WEEKDAYS.indexOf(value.from)).map(day => <option key={day} value={day}>{WEEKDAY_LABELS[day]}</option>)}
                </select>
            </label>
            <label className="block text-xs text-muted-foreground">Abre<input type="time" className={time} value={value.open} onChange={event => patch({ open: event.target.value })} /></label>
            <label className="block text-xs text-muted-foreground">Cierra<input type="time" className={time} value={value.close} onChange={event => patch({ close: event.target.value })} /></label>
        </div>
        {!rangeIncludes(value, 'SAT') && <DayRow label="Sábado" value={value.saturday} onChange={saturday => patch({ saturday })} />}
        {!rangeIncludes(value, 'SUN') && <DayRow label="Domingo" value={value.sunday} onChange={sunday => patch({ sunday })} />}
        <DayRow label="Feriados" value={value.holidays} onChange={holidays => patch({ holidays })} />
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-md bg-muted/50 p-3 text-xs">
            <div><p className="font-semibold">Así se verá en tu página</p><ul className="mt-1 space-y-0.5">{workshopScheduleLines(value).map(line => <li key={line}>{line}</li>)}</ul></div>
            <button type="button" className="text-destructive underline" onClick={() => onChange(null)}>Quitar horario</button>
        </div>
    </div>;
}
