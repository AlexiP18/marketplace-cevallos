import { Field, FieldLabel, Input, type DashboardFormComponent, type DashboardFormComponentProps } from '@vendure/dashboard';
import { createPortal } from 'react-dom';
import { hideFieldCell } from './price-adjusted-multi-input';
import { useEffect, useRef, useState } from 'react';

export const ProductCodeInput: DashboardFormComponent = ({ value, onChange, disabled }: DashboardFormComponentProps) => {
    const [target, setTarget] = useState<HTMLElement | null>(null);
    const placeholder = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        // shortcut: Dashboard has no slot for a custom product field in DetailFormGrid; replace when it adds one.
        setTarget(document.getElementById('field-name')?.closest('.grid') as HTMLElement | null);
    }, []);

    useEffect(() => {
        if (!target) return;
        return hideFieldCell(placeholder.current);
    }, [target]);

    // ECOMM-185: mismo marcado que Nombre y Slug (Field + FieldLabel + Input) para que los tres midan y se alineen igual.
    const input = <Field className="product-code-field">
        <FieldLabel htmlFor="product-code">Código</FieldLabel>
        <Input id="product-code" value={value ?? ''} onChange={event => onChange(event.target.value)} disabled={disabled} />
    </Field>;

    return target
        ? <><span ref={placeholder} className="product-code-portal-placeholder" />{createPortal(input, target)}</>
        : input;
};
