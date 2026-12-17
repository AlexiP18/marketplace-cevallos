import { Checkbox } from '@vendure/dashboard';
import type { DashboardFormComponentProps } from '@vendure/dashboard';
import { useEffect, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { NumberStepper, parseDecimal } from '../../../shared/dashboard/number-stepper';
import { MATERIAL_FULL, MATERIAL_LIMITS } from './variant-grid';

type PriceAdjustment = { ajuste: number } & Record<string, string | number>;
// Solo se usan estos datos del campo; el formulario padre no necesita pasar `onBlur` ni `ref`.
type PriceFieldProps = Pick<DashboardFormComponentProps, 'value' | 'onChange' | 'disabled'> & { name?: string };

/**
 * Opciones con su ajuste de precio. ECOMM-238: con `materialFactor` (rangos de talla) cada opción lleva además el
 * porcentaje de material que escala la capellada y la suela.
 */
export function PriceAdjustedMultiInput({ value, onChange, disabled, name, options, adjustmentsField, optionField, materialFactor = false }: PriceFieldProps & {
    options: Array<{ value: string; label: string }>;
    adjustmentsField: string;
    optionField: string;
    materialFactor?: boolean;
}) {
    const form = useFormContext();
    const selected: string[] = Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : [];
    const path = name?.replace(/\.[^.]+$/, `.${adjustmentsField}`) ?? `customFields.${adjustmentsField}`;
    const adjustments: PriceAdjustment[] = form.watch(path) ?? [];

    function changeSelection(option: string, checked: boolean) {
        onChange(checked ? [...selected, option] : selected.filter(item => item !== option));
        if (!checked) form.setValue(path, adjustments.filter(item => item[optionField] !== option), { shouldDirty: true });
    }

    // Cambia un dato de la opción y conserva los demás (ECOMM-238: el ajuste no borra el porcentaje de material).
    function changeAdjustment(option: string, change: Partial<PriceAdjustment>) {
        const current = adjustments.find(item => item[optionField] === option);
        const next = adjustments.filter(item => item[optionField] !== option);
        next.push({ ajuste: 0, ...current, ...change, [optionField]: option } as PriceAdjustment);
        form.setValue(path, next, { shouldDirty: true, shouldValidate: true });
    }

    return <div className="space-y-2 py-1">
        {options.map(option => {
            const checked = selected.includes(option.value);
            const saved = adjustments.find(item => item[optionField] === option.value);
            const adjustment = saved?.ajuste ?? 0;
            const factor = typeof saved?.factorMaterial === 'number' ? saved.factorMaterial : MATERIAL_FULL;
            return <div key={option.value} className="flex flex-wrap items-center gap-3 rounded-md border px-3 py-2">
                <label className="inline-flex min-w-40 cursor-pointer items-center gap-2 text-sm font-medium">
                    <Checkbox checked={checked} disabled={disabled} onCheckedChange={state => changeSelection(option.value, !!state)} />
                    {option.label}
                </label>
                {/* ECOMM-238: el ajuste fijo y el porcentaje bajan juntos de línea cuando no caben al lado del nombre. */}
                {checked && <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm">
                        {materialFactor ? 'Ajuste fijo' : 'Ajuste de precio'}
                        <DecimalCentsInput
                            value={adjustment}
                            allowNegative
                            disabled={disabled}
                            onChange={cents => changeAdjustment(option.value, { ajuste: cents })}
                            ariaLabel={`${materialFactor ? 'Ajuste fijo' : 'Ajuste de precio'} de ${option.label}`}
                            unit="USD"
                            className="w-44"
                        />
                    </label>
                    {materialFactor && <label className="flex items-center gap-2 text-sm" data-material-factor={option.value}>
                        Material
                        <DecimalCentsInput
                            value={factor}
                            min={String(MATERIAL_LIMITS.min / 100)}
                            max={MATERIAL_LIMITS.max / 100}
                            step={5}
                            disabled={disabled}
                            onChange={basis => changeAdjustment(option.value, { factorMaterial: basis })}
                            ariaLabel={`Porcentaje de material de ${option.label}`}
                            unit="%"
                            className="w-40"
                        />
                    </label>}
                </div>}
            </div>;
        })}
        {materialFactor
            ? <p className="text-xs text-muted-foreground" data-material-factor-hint>«Material» es la parte de capellada y suela que lleva el rango: 100 % es la talla de referencia y un rango pequeño lleva menos, por ejemplo 80 %. Multiplica los ajustes de capellada y suela; el costo base, el ajuste fijo y los extras no cambian. Va de 10 % a 300 %.</p>
            : <p className="text-xs text-muted-foreground">Usa un importe negativo para descontar del precio base.</p>}
    </div>;
}

export { hideFieldCell, HiddenDashboardField } from '../../../shared/dashboard/hidden-field';

type DecimalCentsInputProps = {
    value: unknown;
    onChange: (cents: number) => void;
    disabled?: boolean;
    min?: string;
    /** ECOMM-238: máximo, en la unidad que se escribe; un valor mayor no se guarda. */
    max?: number;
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
    value, onChange, disabled, min, max, allowNegative = false, ariaLabel, id, className = 'w-full', step = 0.5, unit, invalid, required,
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
            max={max}
            decimals={2}
            unit={unit}
            disabled={disabled}
            invalid={invalid}
            required={required}
            ariaLabel={ariaLabel}
            onChange={text => {
                setDraft(text);
                const amount = parseDecimal(text);
                if (Number.isFinite(amount) && (allowNegative || amount >= 0) && (minimum == null || amount >= minimum) && (max == null || amount <= max)) onChange(Math.round(amount * 100));
            }}
        />
    </div>;
}

export function ProductBasePriceInput({ value, onChange, disabled, id, invalid }: PriceFieldProps & { id?: string; invalid?: boolean }) {
    return <DecimalCentsInput id={id} value={value} onChange={onChange} disabled={disabled} min="0" step={1} unit="USD" ariaLabel="Precio base" invalid={invalid} required />;
}
