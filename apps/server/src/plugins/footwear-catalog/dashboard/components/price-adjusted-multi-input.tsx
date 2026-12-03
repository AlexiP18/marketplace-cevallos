import { Checkbox } from '@vendure/dashboard';
import type { DashboardFormComponentProps } from '@vendure/dashboard';
import { useEffect, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';

type PriceAdjustment = { ajuste: number } & Record<string, string | number>;
// Solo se usan estos datos del campo; el formulario padre no necesita pasar `onBlur` ni `ref`.
type PriceFieldProps = Pick<DashboardFormComponentProps, 'value' | 'onChange' | 'disabled'> & { name?: string };

export function PriceAdjustedMultiInput({ value, onChange, disabled, name, options, adjustmentsField, optionField }: PriceFieldProps & {
    options: Array<{ value: string; label: string }>;
    adjustmentsField: string;
    optionField: string;
}) {
    const form = useFormContext();
    const selected: string[] = Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : [];
    const path = name?.replace(/\.[^.]+$/, `.${adjustmentsField}`) ?? `customFields.${adjustmentsField}`;
    const adjustments: PriceAdjustment[] = form.watch(path) ?? [];

    function changeSelection(option: string, checked: boolean) {
        onChange(checked ? [...selected, option] : selected.filter(item => item !== option));
        if (!checked) form.setValue(path, adjustments.filter(item => item[optionField] !== option), { shouldDirty: true });
    }

    function changeAdjustmentCents(option: string, cents: number) {
        const next = adjustments.filter(item => item[optionField] !== option);
        next.push({ [optionField]: option, ajuste: cents } as PriceAdjustment);
        form.setValue(path, next, { shouldDirty: true, shouldValidate: true });
    }

    return <div className="space-y-2 py-1">
        {options.map(option => {
            const checked = selected.includes(option.value);
            const adjustment = adjustments.find(item => item[optionField] === option.value)?.ajuste ?? 0;
            return <div key={option.value} className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2">
                <label className="inline-flex min-w-40 cursor-pointer items-center gap-2 text-sm font-medium">
                    <Checkbox checked={checked} disabled={disabled} onCheckedChange={state => changeSelection(option.value, !!state)} />
                    {option.label}
                </label>
                {checked && <label className="flex items-center gap-2 text-sm">
                    Ajuste de precio
                    <DecimalCentsInput
                        value={adjustment}
                        allowNegative
                        disabled={disabled}
                        onChange={cents => changeAdjustmentCents(option.value, cents)}
                        ariaLabel={`Ajuste de precio de ${option.label}`}
                        className="h-9 w-28 rounded-md border bg-background px-2 text-right"
                    />
                </label>}
            </div>;
        })}
        <p className="text-xs text-muted-foreground">Usa un importe negativo para descontar del precio base.</p>
    </div>;
}

/**
 * Oculta la celda de un campo personalizado. ECOMM-185: si el campo va envuelto en su propia celda de la grilla, se
 * oculta la celda entera; ocultar solo el campo dejaba filas vacías con su separación (un hueco grande en el bloque).
 */
export function hideFieldCell(element: HTMLElement | null | undefined): () => void {
    const field = element?.closest('[data-slot="field"]') as HTMLElement | null;
    if (!field) return () => undefined;
    const wrapper = field.parentElement;
    const target = wrapper && wrapper.children.length === 1 && getComputedStyle(wrapper).display !== 'grid' ? wrapper : field;
    const display = target.style.display;
    target.style.display = 'none';
    return () => { target.style.display = display; };
}

export function HiddenDashboardField() {
    const field = useRef<HTMLSpanElement>(null);
    useEffect(() => hideFieldCell(field.current), []);
    return <span ref={field} className="hidden-dashboard-field" />;
}

type DecimalCentsInputProps = {
    value: unknown;
    onChange: (cents: number) => void;
    disabled?: boolean;
    min?: string;
    allowNegative?: boolean;
    ariaLabel?: string;
    className?: string;
};

export function DecimalCentsInput({
    value,
    onChange,
    disabled,
    min,
    allowNegative = false,
    ariaLabel,
    className = 'h-9 w-full rounded-md border bg-background px-3',
}: DecimalCentsInputProps) {
    const input = useRef<HTMLInputElement>(null);
    const [draft, setDraft] = useState('');
    const formatted = typeof value === 'number' && Number.isFinite(value) ? (value / 100).toFixed(2) : '';

    useEffect(() => {
        if (document.activeElement !== input.current) setDraft(formatted);
    }, [formatted]);

    return (
        <input
            ref={input}
            type="number"
            min={min}
            step="0.01"
            disabled={disabled}
            value={draft}
            onBlur={() => setDraft(formatted)}
            onChange={event => {
                setDraft(event.target.value);
                const amount = Number(event.target.value.replace(',', '.'));
                if (Number.isFinite(amount) && (allowNegative || amount >= 0)) onChange(Math.round(amount * 100));
            }}
            className={className}
            aria-label={ariaLabel}
        />
    );
}

export function ProductBasePriceInput({ value, onChange, disabled }: PriceFieldProps) {
    return <DecimalCentsInput value={value} onChange={onChange} disabled={disabled} min="0" ariaLabel="Precio base" />;
}
