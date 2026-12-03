import { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { NumberStepper, parseDecimal } from '../../shared/dashboard/number-stepper';
import { MissingHint, RequiredMark, useMissingFields } from '../../shared/dashboard/required-fields';
import { kgToLb, lbToKg, PAIR_WEIGHT_LIMITS_LB } from '../shipping-rules';

const PATH = 'customFields.pesoParKg';
const UNIT_KEY = 'calzarte:unidad-peso-par';
type Unit = 'lb' | 'kg';
/** Límites del peso por par en cada unidad: en kg, los mismos del campo (hasta 20 kg). */
const LIMITS: Record<Unit, { min: number; max: number; step: number }> = {
    lb: PAIR_WEIGHT_LIMITS_LB,
    kg: { min: 0.05, max: 20, step: 0.05 },
};
const round2 = (value: number) => Math.round(value * 100) / 100;
const fromKg = (kg: number, unit: Unit) => (unit === 'lb' ? kgToLb(kg) : round2(kg));
const toKg = (value: number, unit: Unit) => (unit === 'lb' ? lbToKg(value) : round2(value));
const shown = (value: number) => value.toFixed(2).replace('.', ',');

function savedUnit(): Unit {
    try { return localStorage.getItem(UNIT_KEY) === 'kg' ? 'kg' : 'lb'; } catch { return 'lb'; }
}

/**
 * ECOMM-187: «Peso por par con caja» en un bloque propio de la columna derecha de la ficha, encima de «Clasificación».
 * Se escribe en libras o en kilos (la elección se recuerda en este navegador) y muestra su equivalencia en la otra
 * unidad. Se guarda siempre en kg (`pesoParKg`, lo usan las tarifas de envío). Es obligatorio.
 */
export function ProductPairWeightBlock() {
    const form = useFormContext();
    const kg = form.watch(PATH) as number | null | undefined;
    const [unit, setUnit] = useState<Unit>(savedUnit);
    const [text, setText] = useState(() => (typeof kg === 'number' && kg > 0 ? fromKg(kg, unit).toFixed(2) : ''));
    const { missing } = useMissingFields();
    const limits = LIMITS[unit];
    const typed = parseDecimal(text);
    const valid = Number.isFinite(typed) && typed >= limits.min && typed <= limits.max && /^\d+([.,]\d{1,2})?$/.test(text.trim());
    const invalid = text.trim() !== '' && !valid;

    // Solo se sincroniza si el valor guardado cambia por fuera (al descartar cambios o al cargar el producto).
    useEffect(() => {
        const current = valid ? toKg(typed, unit) : null;
        if (typeof kg !== 'number' || kg <= 0) { if (text !== '' && valid) setText(''); return; }
        if (current == null || Math.abs(current - kg) > 0.006) setText(fromKg(kg, unit).toFixed(2));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kg]);

    const update = (next: string) => {
        setText(next);
        const value = parseDecimal(next);
        if (!next.trim()) { form.setValue(PATH, null, { shouldDirty: true, shouldValidate: true }); return; }
        if (Number.isFinite(value) && value >= limits.min && value <= limits.max) form.setValue(PATH, toKg(value, unit), { shouldDirty: true, shouldValidate: true });
    };
    const changeUnit = (next: Unit) => {
        if (next === unit) return;
        setUnit(next);
        try { localStorage.setItem(UNIT_KEY, next); } catch { /* sin almacenamiento */ }
        if (typeof kg === 'number' && kg > 0) setText(fromKg(kg, next).toFixed(2));
    };
    const other: Unit = unit === 'lb' ? 'kg' : 'lb';
    const empty = missing.has('peso');

    return <div className="space-y-2" data-product-pair-weight>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="product-pair-weight" className="text-sm font-medium">Peso<RequiredMark /></label>
            <div role="radiogroup" aria-label="Unidad del peso" className="inline-flex rounded-md border p-0.5 text-xs">
                {(['lb', 'kg'] as Unit[]).map(option => <button key={option} type="button" role="radio" aria-checked={unit === option} onClick={() => changeUnit(option)}
                    className={`min-h-7 min-w-10 rounded px-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${unit === option ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                    {option}
                </button>)}
            </div>
        </div>
        <NumberStepper id="product-pair-weight" value={text} onChange={update} step={limits.step} min={limits.min} max={limits.max} decimals={2} unit={unit}
            invalid={invalid || empty} required ariaDescribedBy="product-pair-weight-help" />
        <p id="product-pair-weight-help" className="text-xs text-muted-foreground" aria-live="polite">
            {invalid
                ? <span className="text-destructive">Escribe entre {shown(limits.min)} y {shown(limits.max)} {unit}, con hasta dos decimales.</span>
                : valid
                    ? <>Equivale a <strong className="font-medium text-foreground">{shown(fromKg(toKg(typed, unit), other))} {other}</strong>. Se guarda en kg para calcular el envío.</>
                    : <>Con la caja puesta. 1 lb = 0,4536 kg.</>}
        </p>
        <MissingHint show={empty && !text.trim()}>Escribe el peso de un par con su caja.</MissingHint>
    </div>;
}
