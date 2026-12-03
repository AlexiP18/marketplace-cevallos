import { Checkbox } from '@vendure/dashboard';
import type { DashboardFormComponentProps } from '@vendure/dashboard';
import { useEffect, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { NumberStepper, parseDecimal } from '../../../shared/dashboard/number-stepper';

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
                        unit="USD"
                        className="w-44"
                    />
                </label>}
            </div>;
        })}
        <p className="text-xs text-muted-foreground">Usa un importe negativo para descontar del precio base.</p>
    </div>;
}

export { hideFieldCell, HiddenDashboardField } from '../../../shared/dashboard/hidden-field';

type DecimalCentsInputProps = {
    value: unknown;
    onChange: (cents: number) => void;
    disabled?: boolean;
    min?: string;
    allowNegative?: boolean;
    ariaLabel?: string;
    id?: string;
    className?: string;
    /** Paso de los botones y las flechas, en la unidad que se escribe (USD o %). */
    step?: number;
    unit?: string;
    invalid?: boolean;
    required?: boolean;
};

/**
 * Importe guardado en centavos (o un porcentaje guardado en centésimas) que se escribe con dos decimales. ECOMM-187:
 * usa el contador con botones − y + y flechas del teclado.
 */
export function DecimalCentsInput({
    value, onChange, disabled, min, allowNegative = false, ariaLabel, id, className = 'w-full', step = 0.5, unit, invalid, required,
}: DecimalCentsInputProps) {
    const focused = useRef(false);
    const [draft, setDraft] = useState('');
    const formatted = typeof value === 'number' && Number.isFinite(value) ? (value / 100).toFixed(2) : '';

    useEffect(() => {
        if (!focused.current) setDraft(formatted);
    }, [formatted]);

    const minimum = min != null ? Number(min) : allowNegative ? undefined : 0;
    return <div className={className} onFocus={() => { focused.current = true; }} onBlur={() => { focused.current = false; setDraft(formatted); }}>
        <NumberStepper
            id={id}
            value={draft}
            step={step}
            min={minimum}
            decimals={2}
            unit={unit}
            disabled={disabled}
            invalid={invalid}
            required={required}
            ariaLabel={ariaLabel}
            onChange={text => {
                setDraft(text);
                const amount = parseDecimal(text);
                if (Number.isFinite(amount) && (allowNegative || amount >= 0)) onChange(Math.round(amount * 100));
            }}
        />
    </div>;
}

export function ProductBasePriceInput({ value, onChange, disabled, id, invalid }: PriceFieldProps & { id?: string; invalid?: boolean }) {
    return <DecimalCentsInput id={id} value={value} onChange={onChange} disabled={disabled} min="0" step={1} unit="USD" ariaLabel="Precio base" invalid={invalid} required />;
}
