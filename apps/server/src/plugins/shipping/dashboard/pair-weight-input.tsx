import type { DashboardFormComponent, DashboardFormComponentProps } from '@vendure/dashboard';
import { useEffect, useState } from 'react';
import { kgToLb } from '../shipping-rules';
import { parsePairWeightLb, WeightCounter } from './shipping-page';

/**
 * ECOMM-138: «Peso por par con caja» del producto. Se guarda en kg (`pesoParKg`, lo usan las tarifas), pero el
 * almacenista lo ve y lo escribe en libras con dos decimales, como en Envíos. Vacío: se usa el peso por par del almacén.
 */
export const PairWeightLbInput: DashboardFormComponent = ({ value, onChange, disabled }: DashboardFormComponentProps) => {
    const fromValue = (kg: unknown) => (typeof kg === 'number' && kg > 0 ? kgToLb(kg).toFixed(2) : '');
    const [text, setText] = useState(() => fromValue(value));
    const [invalid, setInvalid] = useState(false);
    useEffect(() => {
        // Solo se sincroniza si el valor guardado cambia por fuera (por ejemplo, al descartar cambios).
        const current = parsePairWeightLb(text);
        if (typeof value !== 'number' ? text !== '' : current == null || Math.abs(current - value) > 0.00001) setText(fromValue(value));
    }, [value]);
    const update = (next: string) => {
        setText(next);
        if (!next.trim()) { setInvalid(false); onChange(null); return; }
        const kg = parsePairWeightLb(next);
        setInvalid(kg == null);
        if (kg != null) onChange(kg);
    };
    return <div data-pair-weight-lb>
        <WeightCounter id="product-pair-weight" valueLb={text} onChange={update} disabled={disabled} />
        {invalid && <p role="alert" className="mt-1 text-xs text-destructive">Escribe entre 0,10 y 44 lb, con hasta dos decimales.</p>}
        {!invalid && text && <p className="mt-1 text-xs text-muted-foreground">Equivale a {(parsePairWeightLb(text) ?? 0).toFixed(2)} kg.</p>}
    </div>;
};
