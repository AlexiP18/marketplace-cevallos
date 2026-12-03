import { Minus, Plus } from 'lucide-react';
import { type FocusEvent, type KeyboardEvent, useEffect, useRef } from 'react';

export type NumberStepperProps = {
    /** Texto del campo, tal como se escribe (acepta coma o punto decimal). */
    value: string;
    onChange: (text: string) => void;
    /** Lo que suman o restan los botones y las flechas; con Mayús, diez veces más. */
    step: number;
    min?: number;
    max?: number;
    /** Decimales con que se escribe el valor al usar los botones o al salir del campo. */
    decimals?: number;
    /** Unidad que se muestra dentro del campo («lb», «%», «USD»). */
    unit?: string;
    id?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    invalid?: boolean;
    required?: boolean;
    disabled?: boolean;
    /** Clases del contenedor (ancho, margen). */
    className?: string;
    onBlur?: () => void;
};

export const parseDecimal = (text: string) => {
    const value = text.trim().replace(',', '.');
    return /^-?\d*(\.\d*)?$/.test(value) && /\d/.test(value) ? Number(value) : NaN;
};

const format = (value: number, decimals: number) => value.toFixed(decimals);

/**
 * ECOMM-187: contador numérico fácil de usar con el mouse, el teclado o el dedo. Botones − y + (de 32 px de ancho),
 * flechas arriba y abajo (con Mayús, diez pasos), el valor se selecciona al entrar al campo para reemplazarlo de una
 * vez, y la rueda del mouse no lo cambia por accidente. Acepta coma decimal.
 */
export function NumberStepper({
    value, onChange, step, min, max, decimals = 0, unit, id, ariaLabel, ariaLabelledBy, ariaDescribedBy, invalid, required, disabled, className = '', onBlur,
}: NumberStepperProps) {
    const input = useRef<HTMLInputElement>(null);
    const clamp = (next: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
    const current = parseDecimal(value);
    const adjust = (delta: number) => {
        const base = Number.isFinite(current) ? current : (min ?? 0);
        const factor = 10 ** decimals;
        onChange(format(clamp(Math.round((base + delta) * factor) / factor), decimals));
    };
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        adjust((event.key === 'ArrowUp' ? 1 : -1) * step * (event.shiftKey ? 10 : 1));
    };
    const normalize = (event: FocusEvent<HTMLInputElement>) => {
        const parsed = parseDecimal(event.target.value);
        if (Number.isFinite(parsed)) {
            const next = format(clamp(parsed), decimals);
            if (next !== value) onChange(next);
        }
        onBlur?.();
    };
    // La rueda del mouse no cambia el valor: con un campo de texto el navegador ya no lo hace, y se evita que
    // un desplazamiento de la página altere un precio.
    useEffect(() => {
        const element = input.current;
        if (!element) return;
        const stop = () => { if (document.activeElement === element) element.blur(); };
        element.addEventListener('wheel', stop, { passive: true });
        return () => element.removeEventListener('wheel', stop);
    }, []);
    const atMin = min != null && Number.isFinite(current) && current <= min;
    const atMax = max != null && Number.isFinite(current) && current >= max;
    const stepText = `${format(step, decimals).replace('.', ',')}${unit ? ` ${unit}` : ''}`;
    const buttonClass = 'flex w-8 shrink-0 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50';
    return <div data-number-stepper className={`flex h-9 min-w-0 items-stretch overflow-hidden rounded-md border bg-background ${invalid ? 'border-destructive' : ''} ${className}`}>
        <button type="button" tabIndex={-1} className={buttonClass} onClick={() => adjust(-step)} disabled={disabled || atMin} aria-label={`Restar ${stepText}`}>
            <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
            ref={input}
            id={id}
            type="text"
            inputMode={decimals > 0 ? 'decimal' : 'numeric'}
            autoComplete="off"
            value={value}
            disabled={disabled}
            // Sin required nativo: el navegador detendría el envío antes del aviso de datos obligatorios (ECOMM-187).
            aria-required={required || undefined}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            aria-invalid={invalid || undefined}
            onFocus={event => event.target.select()}
            onKeyDown={onKeyDown}
            onChange={event => onChange(event.target.value)}
            onBlur={normalize}
            className="w-full min-w-0 border-x bg-transparent px-2 text-right text-sm tabular-nums outline-none focus-visible:bg-muted/40"
        />
        {unit && <span className="flex items-center border-r px-2 text-xs text-muted-foreground" aria-hidden="true">{unit}</span>}
        <button type="button" tabIndex={-1} className={buttonClass} onClick={() => adjust(step)} disabled={disabled || atMax} aria-label={`Sumar ${stepText}`}>
            <Plus className="size-4" aria-hidden="true" />
        </button>
    </div>;
}
