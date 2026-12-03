import { Field, FieldLabel, Input, type DashboardFormComponent, type DashboardFormComponentProps } from '@vendure/dashboard';
import { createPortal } from 'react-dom';
import { hideFieldCell } from '../../../shared/dashboard/hidden-field';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';
import { useEffect, useRef, useState } from 'react';

export const ProductCodeInput: DashboardFormComponent = ({ value, onChange, disabled }: DashboardFormComponentProps) => {
    const [target, setTarget] = useState<HTMLElement | null>(null);
    const placeholder = useRef<HTMLSpanElement>(null);
    const { missing } = useMissingProductData();
    const empty = missing.has('codigo');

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
        <FieldLabel htmlFor="product-code">Código<RequiredMark /></FieldLabel>
        <Input id="product-code" value={value ?? ''} onChange={event => onChange(event.target.value)} disabled={disabled} aria-required="true"
            aria-invalid={empty || undefined} aria-describedby={empty ? 'product-code-missing' : undefined} />
        <MissingHint id="product-code-missing" show={empty}>Escribe el código del modelo.</MissingHint>
    </Field>;

    return target
        ? <><span ref={placeholder} className="product-code-portal-placeholder" />{createPortal(input, target)}</>
        : input;
};
